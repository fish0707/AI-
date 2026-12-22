/**
 * Cloudflare Worker for the travel site.
 *
 * Static pages (the Next.js export in /out) are served directly by Workers Static
 * Assets, which is free and unmetered. This Worker only handles:
 *   POST /api/inquiry       booking / inquiry form submissions → D1
 *   GET  /api/videos        newest YouTube videos, refreshed hourly by the cron trigger
 *   GET  /staff/inquiries   password-protected list of submissions (HTML)
 *   GET  /staff/inquiries.csv  the same list as a CSV download (Excel-friendly)
 */
import settings from '../content/settings.json'
import { inquirySchema, type InquiryInput, type InquiryState } from '../src/lib/inquirySchema'
import { notifyNewInquiry, type NotifyEnv } from '../src/lib/notify'
import { inquiryStatuses, inquiryTypes, labelOf } from '../src/lib/options'
import { getVideos, syncYouTube } from './youtube'

export interface Env extends NotifyEnv {
  ASSETS: Fetcher
  DB: D1Database
  TURNSTILE_SECRET_KEY?: string
  /** Password for /staff pages. Without it the staff pages stay disabled. */
  STAFF_PASSWORD?: string
}

const youtubeChannel = (settings as { youtubeUrl?: string }).youtubeUrl?.trim()

const RATE_LIMIT_WINDOW_MINUTES = 10
const RATE_LIMIT_MAX = 5
const MAX_BODY_BYTES = 20_000

const json = (data: InquiryState, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  })

async function verifyTurnstile(env: Env, token: string | undefined, ip: string | null): Promise<boolean> {
  if (!env.TURNSTILE_SECRET_KEY) return true // Not configured: rely on honeypot and rate limit.
  if (!token) return false
  const body = new FormData()
  body.append('secret', env.TURNSTILE_SECRET_KEY)
  body.append('response', token)
  if (ip) body.append('remoteip', ip)
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body })
  const data = (await res.json()) as { success?: boolean }
  return Boolean(data.success)
}

async function handleInquiry(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url)
  const origin = request.headers.get('Origin')
  if (origin && new URL(origin).host !== url.host) return json({ ok: false, message: '不允許的來源。' }, 403)

  const raw = await request.text()
  if (raw.length > MAX_BODY_BYTES) return json({ ok: false, message: '資料過長。' }, 413)
  let body: Record<string, unknown>
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ ok: false, message: '資料格式錯誤。' }, 400)
  }
  const fields = Object.fromEntries(Object.entries(body).filter(([, v]) => typeof v === 'string')) as Record<string, string>

  // Honeypot: people never see or fill this field. Pretend success so bots move on.
  if (fields.website) return json({ ok: true, message: '已收到您的需求，我們會盡快與您聯繫。' })

  const parsed = inquirySchema.safeParse(fields)
  if (!parsed.success) {
    const errors: NonNullable<InquiryState['errors']> = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof typeof errors
      if (key && !errors[key]) errors[key] = issue.message
    }
    return json({ ok: false, message: '請檢查標示的欄位。', errors }, 400)
  }
  const input: InquiryInput = parsed.data

  const ip = request.headers.get('CF-Connecting-IP')
  if (!(await verifyTurnstile(env, fields['cf-turnstile-response'], ip))) {
    return json({ ok: false, message: '驗證未通過，請重新整理頁面後再送出。' }, 400)
  }

  if (ip) {
    const recent = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM inquiries WHERE ip = ? AND created_at > datetime('now', ?)`,
    )
      .bind(ip, `-${RATE_LIMIT_WINDOW_MINUTES} minutes`)
      .first<{ n: number }>()
    if ((recent?.n ?? 0) >= RATE_LIMIT_MAX) {
      return json({ ok: false, message: '送出次數過多，請稍後再試或直接來電。' }, 429)
    }
  }

  await env.DB.prepare(
    `INSERT INTO inquiries (type, tour_slug, tour_title, departure_date, name, phone, email, line_id, contact_time,
       adults, children, destination, travel_period, days, budget, organization, message,
       consent_at, source_url, ip, user_agent)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, ?, ?)`,
  )
    .bind(
      input.type,
      input.tour ?? null,
      input.tourTitle ?? null,
      input.departureDate ?? null,
      input.name,
      input.phone,
      input.email ?? null,
      input.lineId ?? null,
      input.contactTime ?? null,
      input.adults ?? null,
      input.children ?? null,
      input.destination ?? null,
      input.travelPeriod ?? null,
      input.days ?? null,
      input.budget ?? null,
      input.organization ?? null,
      input.message ?? null,
      request.headers.get('Referer')?.slice(0, 500) ?? null,
      ip,
      request.headers.get('User-Agent')?.slice(0, 300) ?? null,
    )
    .run()

  ctx.waitUntil(notifyNewInquiry(input, env, (settings as { notifyEmails?: string }).notifyEmails, `${url.origin}/staff/inquiries`))

  return json({ ok: true, message: '已收到您的需求，專人會在一個工作天內與您聯繫。' })
}

async function handleVideos(env: Env): Promise<Response> {
  const videos = youtubeChannel ? await getVideos(env.DB, youtubeChannel) : []
  return Response.json({ videos }, { headers: { 'Cache-Control': videos.length ? 'public, max-age=300' : 'no-store' } })
}

// ---------- Staff pages ----------

/** Constant-time string comparison so the password cannot be guessed by timing. */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder()
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ])
  return crypto.subtle.timingSafeEqual(ha, hb)
}

async function isStaff(request: Request, env: Env): Promise<boolean> {
  if (!env.STAFF_PASSWORD) return false
  const header = request.headers.get('Authorization') ?? ''
  if (!header.startsWith('Basic ')) return false
  let decoded = ''
  try {
    decoded = new TextDecoder().decode(Uint8Array.from(atob(header.slice(6)), (c) => c.charCodeAt(0)))
  } catch {
    return false
  }
  const password = decoded.slice(decoded.indexOf(':') + 1)
  return safeEqual(password, env.STAFF_PASSWORD)
}

const escapeHtml = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

type Row = Record<string, string | number | null>

const columns: [string, string][] = [
  ['id', '編號'],
  ['created_tw', '送出時間'],
  ['type', '類型'],
  ['status', '狀態'],
  ['name', '姓名'],
  ['phone', '電話'],
  ['email', 'Email'],
  ['line_id', 'LINE'],
  ['contact_time', '聯絡時段'],
  ['tour_title', '行程'],
  ['departure_date', '出發日'],
  ['adults', '大人'],
  ['children', '兒童'],
  ['destination', '目的地'],
  ['travel_period', '出發時間'],
  ['days', '天數'],
  ['budget', '預算'],
  ['organization', '公司／團體'],
  ['message', '需求'],
]

const display = (key: string, value: Row[string]) =>
  key === 'type' ? labelOf(inquiryTypes, String(value)) : key === 'status' ? labelOf(inquiryStatuses, String(value)) : value

async function staffInquiries(request: Request, env: Env, asCsv: boolean): Promise<Response> {
  if (!env.STAFF_PASSWORD) return new Response('Staff pages are not enabled.', { status: 404 })
  if (!(await isStaff(request, env))) {
    return new Response('需要登入', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="staff", charset="UTF-8"' },
    })
  }
  const { results } = await env.DB.prepare(`SELECT *, datetime(created_at, '+8 hours') AS created_tw FROM inquiries ORDER BY id DESC LIMIT 1000`).all<Row>()
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }

  if (asCsv) {
    // A leading = + - @ would make Excel run the cell as a formula; prefix it with '.
    const cell = (v: unknown) => {
      const text = String(v ?? '')
      return `"${(/^[=+\-@\t\r]/.test(text) ? "'" + text : text).replace(/"/g, '""')}"`
    }
    const csv = [
      columns.map(([, label]) => cell(label)).join(','),
      ...results.map((r) => columns.map(([key]) => cell(display(key, r[key]))).join(',')),
    ].join('\r\n')
    // BOM so Excel opens the Chinese text as UTF-8.
    return new Response('\ufeff' + csv, {
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="inquiries-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    })
  }

  const rows = results
    .map((r) => `<tr>${columns.map(([key]) => `<td>${escapeHtml(display(key, r[key]))}</td>`).join('')}</tr>`)
    .join('')
  const html = `<!doctype html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>詢問單｜${escapeHtml(settings.brandName)}</title><meta name="robots" content="noindex">
<style>body{font-family:system-ui,'Noto Sans TC',sans-serif;margin:24px;color:#1d2a30}h1{font-size:1.4rem}
.bar{display:flex;gap:12px;align-items:center;margin-bottom:16px}a.btn{background:#0e5a6b;color:#fff;padding:8px 14px;border-radius:6px;text-decoration:none}
.wrap{overflow-x:auto}table{border-collapse:collapse;font-size:14px;min-width:100%}th,td{border:1px solid #dde3e6;padding:6px 8px;vertical-align:top;text-align:left}
th{background:#f4f7f6;position:sticky;top:0;white-space:nowrap}td{max-width:320px;white-space:pre-wrap}</style></head>
<body><h1>詢問單（最新 ${results.length} 筆）</h1>
<div class="bar"><a class="btn" href="/staff/inquiries.csv">下載 Excel（CSV）</a><span>時間為台灣時間，顯示最新 1000 筆。</span></div>
<div class="wrap"><table><thead><tr>${columns.map(([, l]) => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div></body></html>`
  return new Response(html, { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } })
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/inquiry') {
      if (request.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } })
      return handleInquiry(request, env, ctx)
    }
    if (pathname === '/api/videos') {
      if (request.method !== 'GET') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET' } })
      return handleVideos(env)
    }
    if (pathname === '/staff/inquiries' || pathname === '/staff/inquiries.csv') {
      return staffInquiries(request, env, pathname.endsWith('.csv'))
    }
    // Prefetch data of dynamic routes: files were renamed from `$` to `_` at build time
    // (scripts/rename-dollar-files.mjs) because `$` makes Cloudflare's asset server loop.
    if (pathname.includes('/__next.')) {
      const decoded = decodeURIComponent(pathname)
      if (decoded.includes('$')) {
        const url = new URL(request.url)
        url.pathname = decoded.replaceAll('$', '_')
        return env.ASSETS.fetch(new Request(url, request))
      }
    }
    return env.ASSETS.fetch(request)
  },
  async scheduled(_controller, env): Promise<void> {
    if (youtubeChannel) await syncYouTube(env.DB, youtubeChannel)
  },
} satisfies ExportedHandler<Env>

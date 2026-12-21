'use server'

import { after } from 'next/server'
import { headers } from 'next/headers'
import { getPayloadClient } from '@/lib/payload'
import { inquirySchema, type InquiryState } from '@/lib/inquirySchema'
import { notifyNewInquiry } from '@/lib/notify'
import { getSettings } from '@/lib/data'

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000
const RATE_LIMIT_MAX = 5

async function verifyTurnstile(token: string | null, ip: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true // Not configured yet: rely on honeypot and rate limit.
  if (!token) return false
  const body = new FormData()
  body.append('secret', secret)
  body.append('response', token)
  if (ip) body.append('remoteip', ip)
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body })
  const data = (await res.json()) as { success?: boolean }
  return Boolean(data.success)
}

export async function submitInquiry(_prev: InquiryState, formData: FormData): Promise<InquiryState> {
  // Honeypot: real visitors never see or fill this field.
  if (formData.get('website')) return { ok: true, message: '已收到您的需求，我們會盡快與您聯繫。' }

  const raw = Object.fromEntries(
    [...formData.entries()].filter(([, v]) => typeof v === 'string'),
  ) as Record<string, string>
  const parsed = inquirySchema.safeParse(raw)
  if (!parsed.success) {
    const errors: InquiryState['errors'] = {}
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof NonNullable<InquiryState['errors']>
      if (key && !errors[key]) errors[key] = issue.message
    }
    return { ok: false, message: '請檢查標示的欄位。', errors }
  }
  const input = parsed.data

  const h = await headers()
  const ip = h.get('cf-connecting-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null
  const userAgent = h.get('user-agent')?.slice(0, 300) ?? null

  if (!(await verifyTurnstile(raw['cf-turnstile-response'] ?? null, ip))) {
    return { ok: false, message: '驗證未通過，請重新整理頁面後再送出。' }
  }

  const payload = await getPayloadClient()

  if (ip) {
    const recent = await payload.count({
      collection: 'inquiries',
      where: {
        and: [
          { ip: { equals: ip } },
          { createdAt: { greater_than: new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString() } },
        ],
      },
    })
    if (recent.totalDocs >= RATE_LIMIT_MAX) {
      return { ok: false, message: '送出次數過多，請稍後再試或直接來電。' }
    }
  }

  let tourId: number | undefined
  let tourTitle: string | null = null
  if (input.tour) {
    const found = await payload.find({
      collection: 'tours',
      where: { slug: { equals: input.tour } },
      limit: 1,
      depth: 0,
      select: { title: true },
      overrideAccess: false,
    })
    tourId = found.docs[0]?.id
    tourTitle = found.docs[0]?.title ?? null
  }

  const doc = await payload.create({
    collection: 'inquiries',
    overrideAccess: true, // Public cannot create inquiries through the API; only this action can.
    data: {
      type: input.type,
      status: 'new',
      name: input.name,
      phone: input.phone,
      email: input.email,
      lineId: input.lineId,
      contactTime: input.contactTime,
      tour: tourId,
      departureDate: input.departureDate ? `${input.departureDate}T12:00:00.000Z` : undefined,
      adults: input.adults,
      children: input.children,
      destination: input.destination,
      travelPeriod: input.travelPeriod,
      days: input.days,
      budget: input.budget,
      organization: input.organization,
      message: input.message,
      consent: true,
      consentAt: new Date().toISOString(),
      sourceUrl: h.get('referer')?.slice(0, 500) ?? undefined,
      ip,
      userAgent,
    },
  })

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? ''
  after(async () => {
    const settings = await getSettings()
    await notifyNewInquiry(doc, tourTitle, settings, `${origin}/admin/collections/inquiries/${doc.id}`)
  })

  return { ok: true, message: '已收到您的需求，專人會在一個工作天內與您聯繫。' }
}

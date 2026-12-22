'use client'

import Link from 'next/link'
import Script from 'next/script'
import { startTransition, useActionState, type FormEvent } from 'react'
import type { InquiryState } from '@/lib/inquirySchema'

export type InquiryTourOption = {
  slug: string
  title: string
  departures: { value: string; label: string }[]
}

/** Posts the form to the Cloudflare Worker at /api/inquiry (see worker/index.ts). */
async function submitInquiry(_prev: InquiryState, formData: FormData): Promise<InquiryState> {
  const body: Record<string, string> = {}
  formData.forEach((value, key) => {
    if (typeof value === 'string') body[key] = value
  })
  try {
    const res = await fetch('/api/inquiry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = (await res.json().catch((): null => null)) as InquiryState | null
    if (data && typeof data.ok === 'boolean') return data
    return { ok: false, message: '系統忙碌中，請稍後再試或直接來電。' }
  } catch {
    return { ok: false, message: '網路連線異常，請稍後再試或直接來電。' }
  }
}

type Props = {
  type: 'tour' | 'custom' | 'contact'
  tour?: InquiryTourOption | null
  defaultDate?: string
  defaultDestination?: string
  defaultDays?: string
}

const initialState: InquiryState = { ok: false }

function Field({
  label,
  name,
  error,
  required,
  children,
  wide,
}: {
  label: string
  name: string
  error?: string
  required?: boolean
  children: React.ReactNode
  wide?: boolean
}) {
  return (
    <div className={`field${wide ? ' field-wide' : ''}${error ? ' has-error' : ''}`}>
      <label htmlFor={`f-${name}`}>
        {label}
        {required && <span className="req" aria-hidden> *</span>}
      </label>
      {children}
      {error && (
        <p className="field-error" id={`e-${name}`} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

export function InquiryForm({ type, tour, defaultDate, defaultDestination, defaultDays }: Props) {
  const [state, action, pending] = useActionState(submitInquiry, initialState)
  const e = state.errors ?? {}
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

  if (state.ok) {
    return (
      <div className="form-success" role="status">
        <h2>謝謝您！</h2>
        <p>{state.message}</p>
        <p>
          <Link href="/tours" className="btn btn-outline">
            繼續逛逛行程
          </Link>
        </p>
      </div>
    )
  }

  // Not <form action>: React would clear every field after each attempt, including failed ones.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    startTransition(() => action(data))
  }

  const describedBy = (name: string) => (e[name as keyof typeof e] ? `e-${name}` : undefined)

  return (
    <form onSubmit={submit} className="inquiry-form" noValidate>
      <input type="hidden" name="type" value={type} />
      {tour && <input type="hidden" name="tour" value={tour.slug} />}
      {tour && <input type="hidden" name="tourTitle" value={tour.title} />}
      {/* Honeypot for bots; hidden from people and assistive tech. */}
      <div className="hp" aria-hidden>
        <label>
          Website <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {state.message && !state.ok && (
        <p className="form-alert" role="alert">
          {state.message}
        </p>
      )}

      {tour && type !== 'custom' && (
        <fieldset>
          <legend>行程資訊</legend>
          <p className="form-tour">{tour.title}</p>
          <div className="field-grid">
            {tour.departures.length > 0 && (
              <Field label="出發日期" name="departureDate" error={e.departureDate}>
                <select id="f-departureDate" name="departureDate" defaultValue={defaultDate ?? ''}>
                  <option value="">尚未決定</option>
                  {tour.departures.map((d) => (
                    <option key={d.value} value={d.value} data-date={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label="大人" name="adults" error={e.adults}>
              <input id="f-adults" name="adults" type="number" min={1} max={500} defaultValue={2} inputMode="numeric" />
            </Field>
            <Field label="兒童（12 歲以下）" name="children" error={e.children}>
              <input id="f-children" name="children" type="number" min={0} max={500} defaultValue={0} inputMode="numeric" />
            </Field>
          </div>
        </fieldset>
      )}

      {type === 'custom' && (
        <fieldset>
          <legend>旅遊需求</legend>
          <div className="field-grid">
            <Field label="想去的地方" name="destination" error={e.destination} required>
              <input id="f-destination" name="destination" defaultValue={defaultDestination} placeholder="例：北海道、峇里島、歐洲多國" />
            </Field>
            <Field label="預計出發時間" name="travelPeriod" error={e.travelPeriod}>
              <input id="f-travelPeriod" name="travelPeriod" placeholder="例：2027 年 4 月上旬" />
            </Field>
            <Field label="天數" name="days" error={e.days}>
              <input id="f-days" name="days" defaultValue={defaultDays} placeholder="例：5–6 天" />
            </Field>
            <Field label="每人預算" name="budget" error={e.budget}>
              <select id="f-budget" name="budget" defaultValue="">
                <option value="">未定</option>
                <option>3 萬以下</option>
                <option>3–5 萬</option>
                <option>5–8 萬</option>
                <option>8–12 萬</option>
                <option>12 萬以上</option>
              </select>
            </Field>
            <Field label="大人" name="adults" error={e.adults}>
              <input id="f-adults" name="adults" type="number" min={1} max={500} defaultValue={2} inputMode="numeric" />
            </Field>
            <Field label="兒童（12 歲以下）" name="children" error={e.children}>
              <input id="f-children" name="children" type="number" min={0} max={500} defaultValue={0} inputMode="numeric" />
            </Field>
            <Field label="公司／團體名稱（企業旅遊、員工旅遊請填）" name="organization" error={e.organization} wide>
              <input id="f-organization" name="organization" />
            </Field>
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend>聯絡資料</legend>
        <div className="field-grid">
          <Field label="姓名" name="name" error={e.name} required>
            <input id="f-name" name="name" autoComplete="name" required aria-describedby={describedBy('name')} />
          </Field>
          <Field label="手機／電話" name="phone" error={e.phone} required>
            <input id="f-phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" required aria-describedby={describedBy('phone')} />
          </Field>
          <Field label="Email" name="email" error={e.email}>
            <input id="f-email" name="email" type="email" autoComplete="email" aria-describedby={describedBy('email')} />
          </Field>
          <Field label="LINE ID" name="lineId" error={e.lineId}>
            <input id="f-lineId" name="lineId" />
          </Field>
          <Field label="方便聯絡時段" name="contactTime" error={e.contactTime} wide>
            <select id="f-contactTime" name="contactTime" defaultValue="">
              <option value="">皆可</option>
              <option>上午 09:00–12:00</option>
              <option>下午 13:00–18:00</option>
              <option>晚上 18:00–21:00</option>
            </select>
          </Field>
          <Field
            label={
              type === 'contact'
                ? '想詢問的內容'
                : type === 'custom' && tour
                  ? '想調整的地方（景點、天數、飯店、餐食等）'
                  : '其他需求（飯店等級、飲食、行動不便長輩等）'
            }
            name="message"
            error={e.message}
            wide
            required={type === 'contact'}
          >
            <textarea id="f-message" name="message" rows={5} maxLength={2000} />
          </Field>
        </div>
      </fieldset>

      <div className={`consent${e.consent ? ' has-error' : ''}`}>
        <label>
          <input type="checkbox" name="consent" required aria-describedby={e.consent ? 'e-consent' : undefined} />
          我已閱讀並同意
          <Link href="/info/privacy" target="_blank">
            個人資料蒐集告知事項與隱私權政策
          </Link>
          ，同意貴公司為提供旅遊諮詢與報價之目的與我聯繫。
        </label>
        {e.consent && (
          <p className="field-error" id="e-consent" role="alert">
            {e.consent}
          </p>
        )}
      </div>

      {siteKey && (
        <>
          <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer />
          <div className="cf-turnstile" data-sitekey={siteKey} data-language="zh-tw" />
        </>
      )}

      <button type="submit" className="btn btn-primary btn-lg" disabled={pending}>
        {pending ? '送出中…' : type === 'tour' ? '送出報名／詢問' : '送出需求'}
      </button>
      <p className="form-note">送出後不會產生任何費用，專人確認機位與報價後才會進行報名手續。</p>
    </form>
  )
}

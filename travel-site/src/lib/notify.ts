import type { InquiryInput } from './inquirySchema'
import { inquiryTypes, labelOf } from './options'

export type NotifyEnv = {
  RESEND_API_KEY?: string
  NOTIFY_FROM_EMAIL?: string
  LINE_CHANNEL_ACCESS_TOKEN?: string
  LINE_NOTIFY_TO?: string
}

/**
 * Sends a new-lead alert. Each channel is optional and is skipped when its secret is
 * not configured, so the site works before the owner signs up for either service.
 *   Email: RESEND_API_KEY + NOTIFY_FROM_EMAIL, recipients from settings.notifyEmails
 *   LINE:  LINE_CHANNEL_ACCESS_TOKEN + LINE_NOTIFY_TO (user or group ID of the staff chat)
 */
export async function notifyNewInquiry(
  inquiry: InquiryInput,
  env: NotifyEnv,
  notifyEmails: string | undefined,
  staffUrl: string,
): Promise<void> {
  const text = [
    `【新詢問單】${labelOf(inquiryTypes, inquiry.type)}`,
    inquiry.tourTitle ? `行程：${inquiry.tourTitle}` : null,
    inquiry.departureDate ? `出發日：${inquiry.departureDate}` : null,
    `姓名：${inquiry.name}`,
    `電話：${inquiry.phone}`,
    inquiry.email ? `Email：${inquiry.email}` : null,
    inquiry.lineId ? `LINE：${inquiry.lineId}` : null,
    inquiry.adults ? `人數：大人 ${inquiry.adults}${inquiry.children ? `、兒童 ${inquiry.children}` : ''}` : null,
    inquiry.destination ? `目的地：${inquiry.destination}` : null,
    inquiry.budget ? `預算：${inquiry.budget}` : null,
    inquiry.message ? `需求：${inquiry.message}` : null,
    `查看全部：${staffUrl}`,
  ]
    .filter(Boolean)
    .join('\n')

  const tasks: Promise<Response>[] = []

  const recipients = (notifyEmails ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (env.RESEND_API_KEY && env.NOTIFY_FROM_EMAIL && recipients.length > 0) {
    tasks.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env.NOTIFY_FROM_EMAIL,
          to: recipients,
          subject: `新詢問單：${inquiry.name}${inquiry.tourTitle ? `／${inquiry.tourTitle}` : ''}`,
          text,
        }),
      }),
    )
  }

  if (env.LINE_CHANNEL_ACCESS_TOKEN && env.LINE_NOTIFY_TO) {
    tasks.push(
      fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.LINE_CHANNEL_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: env.LINE_NOTIFY_TO, messages: [{ type: 'text', text }] }),
      }),
    )
  }

  for (const r of await Promise.allSettled(tasks)) {
    if (r.status === 'rejected') console.error('Inquiry notification failed', r.reason)
    else if (!r.value.ok) console.error('Inquiry notification failed', r.value.status, await r.value.text())
  }
}

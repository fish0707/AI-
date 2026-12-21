import type { Inquiry, SiteSetting } from '@/payload-types'
import { inquiryTypes, labelOf } from './options'

/**
 * Sends a new-lead alert. Each channel is optional and is skipped when its secret is
 * not configured, so the site works before the owner signs up for either service.
 *   Email: RESEND_API_KEY, NOTIFY_FROM_EMAIL, recipients from 公司與網站設定 → 通知
 *   LINE:  LINE_CHANNEL_ACCESS_TOKEN, LINE_NOTIFY_TO (a user or group ID of the staff chat)
 */
export async function notifyNewInquiry(
  inquiry: Inquiry,
  tourTitle: string | null,
  settings: SiteSetting,
  adminUrl: string,
): Promise<void> {
  const lines = [
    `【新詢問單】${labelOf(inquiryTypes, inquiry.type)}`,
    tourTitle ? `行程：${tourTitle}` : null,
    inquiry.departureDate ? `出發日：${inquiry.departureDate.slice(0, 10)}` : null,
    `姓名：${inquiry.name}`,
    `電話：${inquiry.phone}`,
    inquiry.email ? `Email：${inquiry.email}` : null,
    inquiry.lineId ? `LINE：${inquiry.lineId}` : null,
    inquiry.adults ? `人數：大人 ${inquiry.adults}${inquiry.children ? `、兒童 ${inquiry.children}` : ''}` : null,
    inquiry.destination ? `目的地：${inquiry.destination}` : null,
    inquiry.message ? `需求：${inquiry.message}` : null,
    `後台：${adminUrl}`,
  ].filter(Boolean) as string[]
  const text = lines.join('\n')

  const tasks: Promise<unknown>[] = []

  const recipients = (settings.notifyEmails ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (process.env.RESEND_API_KEY && process.env.NOTIFY_FROM_EMAIL && recipients.length > 0) {
    tasks.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.NOTIFY_FROM_EMAIL,
          to: recipients,
          subject: `新詢問單：${inquiry.name}${tourTitle ? `／${tourTitle}` : ''}`,
          text,
        }),
      }),
    )
  }

  if (process.env.LINE_CHANNEL_ACCESS_TOKEN && process.env.LINE_NOTIFY_TO) {
    tasks.push(
      fetch('https://api.line.me/v2/bot/message/push', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ to: process.env.LINE_NOTIFY_TO, messages: [{ type: 'text', text }] }),
      }),
    )
  }

  const results = await Promise.allSettled(tasks)
  for (const r of results) {
    if (r.status === 'rejected') console.error('Inquiry notification failed', r.reason)
    else if (r.value instanceof Response && !r.value.ok)
      console.error('Inquiry notification failed', r.value.status, await r.value.text())
  }
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { InquiryEntry, type InquiryTourData } from '@/components/InquiryEntry'
import { getSettings, getTours, upcomingDepartures } from '@/lib/content'
import { formatDate, formatPrice } from '@/lib/format'
import { departureStatuses, labelOf } from '@/lib/options'

export const metadata: Metadata = { title: '報名與詢問', robots: { index: false } }

export default function InquiryPage() {
  const settings = getSettings()
  // Every bookable departure is embedded so the page can preselect the tour and
  // date from ?tour=…&date=… in the browser.
  const tours: InquiryTourData[] = getTours().map((t) => ({
    slug: t.slug,
    title: t.title,
    departures: upcomingDepartures(t)
      .filter((d) => d.status !== 'full')
      .map((d) => ({
        value: d.date,
        label: `${formatDate(d.date, true)}　${formatPrice(d.price)}　${labelOf(departureStatuses, d.status)}`,
        status: d.status,
        seatsLeft: d.seatsLeft,
        price: d.price,
        deposit: d.deposit,
      })),
  }))

  const contact = (
    <aside className="contact-card">
      <h2>直接聯繫我們</h2>
      <ul>
        {settings.phone && (
          <li>
            電話：<a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a>
          </li>
        )}
        {settings.email && (
          <li>
            Email：<a href={`mailto:${settings.email}`}>{settings.email}</a>
          </li>
        )}
        {settings.address && <li>地址：{settings.address}</li>}
        {settings.businessHours && <li>營業時間：{settings.businessHours}</li>}
      </ul>
      {settings.lineUrl && (
        <a className="btn btn-line" href={settings.lineUrl} target="_blank" rel="noopener noreferrer">
          加 LINE 好友諮詢
        </a>
      )}
      {settings.messengerUrl && (
        <a className="btn btn-messenger" href={settings.messengerUrl} target="_blank" rel="noopener noreferrer">
          Messenger 線上諮詢
        </a>
      )}
    </aside>
  )

  return (
    <div className="container page narrow">
      <Suspense
        fallback={
          <>
            <nav className="breadcrumb" aria-label="麵包屑">
              <Link href="/">首頁</Link> / <span>聯絡我們</span>
            </nav>
            <h1>聯絡我們</h1>
          </>
        }
      >
        <InquiryEntry tours={tours} contact={contact} />
      </Suspense>
    </div>
  )
}

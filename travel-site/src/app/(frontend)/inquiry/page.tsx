import type { Metadata } from 'next'
import Link from 'next/link'
import { InquiryForm, type InquiryTourOption } from '@/components/InquiryForm'
import { StatusBadge } from '@/components/StatusBadge'
import { getSettings, getTourBySlug, upcomingDepartures } from '@/lib/data'
import { formatDate, formatPrice, isoDay } from '@/lib/format'
import { departureStatuses, labelOf } from '@/lib/options'

export const metadata: Metadata = { title: '報名與詢問', robots: { index: false } }

type SearchParams = Promise<Record<string, string | undefined>>

export default async function InquiryPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  const settings = await getSettings()
  const tour = sp.tour ? await getTourBySlug(sp.tour) : null

  let option: InquiryTourOption | null = null
  let selected: ReturnType<typeof upcomingDepartures>[number] | undefined
  if (tour) {
    const deps = upcomingDepartures(tour).filter((d) => d.status !== 'full')
    selected = deps.find((d) => isoDay(d.date) === sp.date)
    option = {
      slug: tour.slug ?? '',
      title: tour.title,
      departures: deps.map((d) => ({
        value: isoDay(d.date),
        label: `${formatDate(d.date, true)}　${formatPrice(d.price)}　${labelOf(departureStatuses, d.status)}`,
      })),
    }
  }

  const type = tour ? 'tour' : 'contact'

  return (
    <div className="container page narrow">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / {tour && <><Link href={`/tours/${tour.slug}`}>{tour.title}</Link> / </>}
        <span>{tour ? '報名與詢問' : '聯絡我們'}</span>
      </nav>
      <h1>{tour ? '報名與詢問' : '聯絡我們'}</h1>
      <p className="lead">
        {tour
          ? '填寫以下資料，專人會在一個工作天內與您確認機位、價格與報名手續。'
          : '有任何旅遊問題都歡迎留言，或直接來電與我們聯繫。'}
      </p>

      {selected && (
        <div className="selected-departure">
          <span>已選擇：{formatDate(selected.date, true)} 出發</span>
          <StatusBadge status={selected.status} seatsLeft={selected.seatsLeft} />
          <strong>{formatPrice(selected.price)}／人</strong>
          {selected.deposit ? <span>訂金 {formatPrice(selected.deposit)}／人</span> : null}
        </div>
      )}

      <div className="form-layout">
        <InquiryForm type={type} tour={option} defaultDate={selected ? isoDay(selected.date) : undefined} />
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
        </aside>
      </div>
    </div>
  )
}

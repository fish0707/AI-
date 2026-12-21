'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import { formatDate, formatPrice, todayIso } from '@/lib/format'
import type { DepartureStatus } from '@/lib/options'
import { HidePastDepartures } from './HidePastDepartures'
import { InquiryForm } from './InquiryForm'
import { StatusBadge } from './StatusBadge'

export type InquiryTourData = {
  slug: string
  title: string
  departures: {
    value: string
    label: string
    status: DepartureStatus
    seatsLeft?: number
    price: number
    deposit?: number
  }[]
}

/** Reads ?tour= and ?date= to prefill the form for a specific departure. */
export function InquiryEntry({ tours, contact }: { tours: InquiryTourData[]; contact: ReactNode }) {
  const sp = useSearchParams()
  const tour = tours.find((t) => t.slug === sp.get('tour')) ?? null
  const today = todayIso()
  const selected = tour?.departures.find((d) => d.value === sp.get('date') && d.value >= today)

  return (
    <>
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> /{' '}
        {tour && (
          <>
            <Link href={`/tours/${tour.slug}`}>{tour.title}</Link> /{' '}
          </>
        )}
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
          <span>已選擇：{formatDate(selected.value, true)} 出發</span>
          <StatusBadge status={selected.status} seatsLeft={selected.seatsLeft} />
          <strong>{formatPrice(selected.price)}／人</strong>
          {selected.deposit ? <span>訂金 {formatPrice(selected.deposit)}／人</span> : null}
        </div>
      )}

      <div className="form-layout">
        <InquiryForm
          type={tour ? 'tour' : 'contact'}
          tour={tour ? { slug: tour.slug, title: tour.title, departures: tour.departures } : null}
          defaultDate={selected?.value}
        />
        {contact}
      </div>
      <HidePastDepartures />
    </>
  )
}

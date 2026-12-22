'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { InquiryForm } from './InquiryForm'
import { TourCard, type TourCardData } from './TourCard'

/** Our own tours, each with a button that puts the tour into the custom request form below. */
export function CustomEntry({ tours, selectedSlug }: { tours: TourCardData[]; selectedSlug?: string | null }) {
  const selected = tours.find((t) => t.slug === selectedSlug) ?? null
  const formRef = useRef<HTMLElement>(null)

  // Links from the tour pages and the buttons below only change ?tour=, so bring the form into view.
  useEffect(() => {
    if (selected) formRef.current?.scrollIntoView()
  }, [selected])

  return (
    <>
      {tours.length > 0 && (
        <section className="custom-tours">
          <h2>自家行程</h2>
          <p className="muted">可以直接參加，也可以依您的日期、人數與喜好調整。</p>
          <div className="tour-grid">
            {tours.map((t) => (
              <div key={t.slug} className="custom-tour">
                <TourCard tour={t} />
                <Link href={`/custom?tour=${encodeURIComponent(t.slug)}`} scroll={false} className="btn btn-outline">
                  我想調整這個行程
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="custom-form" ref={formRef}>
        <h2>{selected ? '調整行程' : tours.length > 0 ? '找不到適合的？告訴我們您的需求' : '告訴我們您的需求'}</h2>
        {selected && (
          <div className="selected-departure">
            <span>
              想調整的行程：<strong>{selected.title}</strong>
            </span>
            <Link href="/custom" scroll={false}>
              不指定行程
            </Link>
          </div>
        )}
        <InquiryForm
          key={selected?.slug ?? 'none'}
          type="custom"
          tour={selected && { slug: selected.slug, title: selected.title, departures: [] }}
          defaultDestination={selected?.place}
          defaultDays={selected ? `${selected.days} 天` : undefined}
        />
      </section>
    </>
  )
}

/** Reads ?tour= in the browser; the static HTML shows the page without a selected tour. */
export function CustomEntryFromUrl({ tours }: { tours: TourCardData[] }) {
  return <CustomEntry tours={tours} selectedSlug={useSearchParams().get('tour')} />
}

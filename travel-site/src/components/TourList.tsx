'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMemo } from 'react'
import type { Destination } from '@/lib/types'
import { labelOf, regions, tourTypes } from '@/lib/options'
import { todayIso } from '@/lib/format'
import { SearchBox } from './SearchBox'
import { TourCard, type TourCardData } from './TourCard'

type Item = TourCardData & { destinations: string[]; regions: string[]; departureDates: string[]; searchText: string }
type Dest = Pick<Destination, 'slug' | 'name' | 'region'>

const dayRanges = [
  { value: '1-4', label: '4 天以內', min: 1, max: 4 },
  { value: '5-7', label: '5–7 天', min: 5, max: 7 },
  { value: '8-10', label: '8–10 天', min: 8, max: 10 },
  { value: '11-99', label: '11 天以上', min: 11, max: 99 },
]
const sorts = [
  { value: 'departure', label: '出發日近→遠' },
  { value: 'price-asc', label: '價格低→高' },
  { value: 'price-desc', label: '價格高→低' },
  { value: 'days', label: '天數少→多' },
]
const PAGE_SIZE = 12

export function TourList({ tours, destinations }: { tours: Item[]; destinations: Dest[] }) {
  const sp = useSearchParams()
  const params = {
    type: sp.get('type') || undefined,
    destination: sp.get('destination') || undefined,
    region: sp.get('region') || undefined,
    month: sp.get('month') || undefined,
    days: sp.get('days') || undefined,
    q: sp.get('q') || undefined,
    sort: sp.get('sort') || 'departure',
  }
  const page = Math.max(1, Number(sp.get('page')) || 1)

  const filtered = useMemo(() => {
    const today = todayIso()
    const range = dayRanges.find((r) => r.value === params.days)
    const q = params.q?.trim().toLowerCase()
    const list = tours.filter((t) => {
      if (params.type && t.tourType !== params.type) return false
      if (params.destination && !t.destinations.includes(params.destination)) return false
      if (params.region && !t.regions.includes(params.region)) return false
      if (params.month && !t.departureDates.some((d) => d.startsWith(params.month!) && d >= today)) return false
      if (range && (t.days < range.min || t.days > range.max)) return false
      if (q && !t.searchText.includes(q)) return false
      return true
    })
    const price = (t: Item) => t.priceFrom ?? Number.POSITIVE_INFINITY
    switch (params.sort) {
      case 'price-asc':
        return list.sort((a, b) => price(a) - price(b))
      case 'price-desc':
        return list.sort((a, b) => (b.priceFrom ?? -1) - (a.priceFrom ?? -1))
      case 'days':
        return list.sort((a, b) => a.days - b.days)
      default:
        return list // already sorted by next departure at build time
    }
  }, [tours, params.type, params.destination, params.region, params.month, params.days, params.q, params.sort])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const dest = destinations.find((d) => d.slug === params.destination)
  const heading =
    [dest?.name, labelOf(regions, params.region), labelOf(tourTypes, params.type)].filter(Boolean).join('・') || '全部行程'

  const linkWith = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...params, page: undefined, ...patch })) if (v) next.set(k, v)
    if (next.get('sort') === 'departure') next.delete('sort')
    const qs = next.toString()
    return qs ? `/tours?${qs}` : '/tours'
  }

  return (
    <>
      <h1>{heading}</h1>
      <SearchBox destinations={destinations as Destination[]} values={params} compact />

      <div className="list-layout">
        <aside className="filters" aria-label="篩選條件">
          <h2>行程類型</h2>
          <ul>
            <li>
              <Link className={!params.type ? 'active' : ''} href={linkWith({ type: undefined })}>
                全部
              </Link>
            </li>
            {tourTypes.map((t) => (
              <li key={t.value}>
                <Link className={params.type === t.value ? 'active' : ''} href={linkWith({ type: t.value })}>
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
          <h2>區域</h2>
          <ul>
            <li>
              <Link className={!params.region ? 'active' : ''} href={linkWith({ region: undefined })}>
                全部
              </Link>
            </li>
            {regions
              .filter((r) => destinations.some((d) => d.region === r.value))
              .map((r) => (
                <li key={r.value}>
                  <Link
                    className={params.region === r.value ? 'active' : ''}
                    href={linkWith({ region: r.value, destination: undefined })}
                  >
                    {r.label}
                  </Link>
                </li>
              ))}
          </ul>
          <h2>天數</h2>
          <ul>
            <li>
              <Link className={!params.days ? 'active' : ''} href={linkWith({ days: undefined })}>
                不限
              </Link>
            </li>
            {dayRanges.map((r) => (
              <li key={r.value}>
                <Link className={params.days === r.value ? 'active' : ''} href={linkWith({ days: r.value })}>
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </aside>

        <section aria-live="polite">
          <div className="list-toolbar">
            <p>共 {filtered.length} 個行程</p>
            <div className="sorts">
              {sorts.map((s) => (
                <Link key={s.value} className={params.sort === s.value ? 'active' : ''} href={linkWith({ sort: s.value })}>
                  {s.label}
                </Link>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="empty">
              <p>目前沒有符合條件的行程。</p>
              <p>
                可以<Link href="/tours">清除條件</Link>，或<Link href="/custom">告訴我們您的需求</Link>，由專人為您規劃。
              </p>
            </div>
          ) : (
            <div className="tour-grid">
              {visible.map((t) => (
                <TourCard key={t.slug} tour={t} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <nav className="pagination" aria-label="分頁">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <Link key={p} href={linkWith({ page: p === 1 ? undefined : String(p) })} aria-current={p === page ? 'page' : undefined}>
                  {p}
                </Link>
              ))}
            </nav>
          )}
        </section>
      </div>
    </>
  )
}

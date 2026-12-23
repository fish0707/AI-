'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMemo } from 'react'
import type { TourListItem } from '@/lib/cards'
import { todayIso } from '@/lib/format'
import { labelOf, regions, taiwanAreas, tourTypes } from '@/lib/options'
import { partnerCities, partnerRegions, type PartnerSite } from '@/lib/partners'
import {
  dayRanges,
  filterTours,
  groupOf,
  readQuery,
  scopePages,
  type ListDestination,
  type TourQuery,
  type TourScope,
} from '@/lib/tourFilter'
import { MediaImage } from './MediaImage'
import { PartnerTours } from './PartnerTours'
import { TourCard } from './TourCard'
import { TourSearch } from './TourSearch'

const sorts = [
  { value: 'departure', label: '出發日近→遠' },
  { value: 'price-asc', label: '價格低→高' },
  { value: 'price-desc', label: '價格高→低' },
  { value: 'days', label: '天數少→多' },
]
const PAGE_SIZE = 12

export function TourList({
  scope,
  tours,
  destinations,
  partnerSites,
}: {
  scope: TourScope
  tours: TourListItem[]
  destinations: ListDestination[]
  partnerSites: PartnerSite[]
}) {
  const sp = useSearchParams()
  const query = useMemo(() => readQuery(sp), [sp])
  const today = todayIso()
  const filtered = useMemo(() => filterTours(tours, query, scope, today), [tours, query, scope, today])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const page = Math.min(totalPages, Math.max(1, Math.floor(Number(sp.get('page'))) || 1))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const { path, title } = scopePages[scope]
  const groups = (scope === 'domestic' ? taiwanAreas : regions).filter((g) =>
    destinations.some((d) => groupOf(d, scope) === g.value),
  )
  const dest = destinations.find((d) => d.slug === query.destination)
  const picked = [dest?.name ?? (labelOf(scope === 'domestic' ? taiwanAreas : regions, query.region) || undefined), labelOf(tourTypes, query.type)].filter(Boolean)
  const heading = picked.length === 0 ? title : scope === 'all' ? picked.join('・') : [title, ...picked].join('・')
  const hasPartners = partnerSites.length > 0
  const cities = [...new Set([...tours.map((t) => t.departureCity ?? ''), ...(hasPartners ? partnerCities : [])])].filter(Boolean)
  const isFiltered = Object.entries(query).some(([k, v]) => k !== 'sort' && v)

  const linkWith = (patch: TourQuery & { page?: string }) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...query, ...patch })) if (v) next.set(k, v)
    if (next.get('sort') === 'departure') next.delete('sort')
    const qs = next.toString()
    return qs ? `${path}?${qs}` : path
  }

  const filterGroup = (name: string, key: 'type' | 'region' | 'days', none: string, items: readonly { value: string; label: string }[]) => (
    <>
      <h2>{name}</h2>
      <ul>
        {[{ value: '', label: none }, ...items].map((item) => (
          <li key={item.value}>
            <Link
              className={(query[key] ?? '') === item.value ? 'active' : ''}
              href={linkWith({ [key]: item.value || undefined, ...(key === 'region' && { destination: undefined }) })}
              scroll={false}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )

  return (
    <>
      <h1>{heading}</h1>
      <TourSearch
        key={sp.toString()}
        scope={scope}
        destinations={destinations}
        cities={cities}
        extraRegions={hasPartners ? partnerRegions : []}
        values={query}
        today={today}
      />

      {!isFiltered && scope !== 'all' && groups.length > 1 && (
        <nav className="area-grid" aria-label={scope === 'domestic' ? '依地區找' : '依國家找'}>
          {groups.map((g) => {
            const items = destinations.filter((d) => groupOf(d, scope) === g.value)
            return (
              <div key={g.value} className="area-card">
                <Link href={linkWith({ region: g.value })} className="area-photo">
                  <MediaImage src={items.find((d) => d.heroImage)?.heroImage} alt="" />
                  <strong>{g.label}</strong>
                </Link>
                <p>
                  {items.map((d) => (
                    <Link key={d.slug} href={linkWith({ destination: d.slug })}>
                      {d.name}
                    </Link>
                  ))}
                </p>
              </div>
            )
          })}
        </nav>
      )}

      <div className="list-layout">
        <aside className="filters" aria-label="篩選條件">
          {filterGroup('行程類型', 'type', '全部', tourTypes.filter((t) => tours.some((tour) => tour.tourType === t.value)))}
          {groups.length > 1 && filterGroup(scope === 'domestic' ? '地區' : '區域', 'region', '全部', groups)}
          {filterGroup('天數', 'days', '不限', dayRanges)}
        </aside>

        <section aria-live="polite">
          <div className="list-toolbar">
            <p>
              共 {filtered.length} 個行程
              {isFiltered && (
                <>
                  　<Link href={path}>清除條件</Link>
                </>
              )}
            </p>
            <div className="sorts">
              {sorts.map((s) => (
                <Link key={s.value} className={query.sort === s.value ? 'active' : ''} href={linkWith({ sort: s.value })} scroll={false}>
                  {s.label}
                </Link>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="empty">
              <p>目前沒有符合條件的行程。</p>
              <p>
                可以<Link href={path}>清除條件</Link>，或<Link href="/custom">告訴我們您的需求</Link>，由專人為您規劃。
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

          <PartnerTours sites={partnerSites} query={query} destination={dest} today={today} />
        </section>
      </div>
    </>
  )
}

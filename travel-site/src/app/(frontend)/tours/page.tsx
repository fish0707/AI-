import type { Metadata } from 'next'
import Link from 'next/link'
import type { Where } from 'payload'
import { SearchBox } from '@/components/SearchBox'
import { TourCard } from '@/components/TourCard'
import { getDestinations } from '@/lib/data'
import { todayIso } from '@/lib/format'
import { labelOf, regions, tourTypes } from '@/lib/options'
import { getPayloadClient } from '@/lib/payload'

type SearchParams = Record<string, string | string[] | undefined>

const dayRanges = [
  { value: '1-4', label: '4 天以內', min: 1, max: 4 },
  { value: '5-7', label: '5–7 天', min: 5, max: 7 },
  { value: '8-10', label: '8–10 天', min: 8, max: 10 },
  { value: '11-99', label: '11 天以上', min: 11, max: 99 },
]
const sorts = [
  { value: 'departure', label: '出發日近→遠', sort: 'departureSortKey' },
  { value: 'price-asc', label: '價格低→高', sort: 'priceFrom' },
  { value: 'price-desc', label: '價格高→低', sort: '-priceFrom' },
  { value: 'days', label: '天數少→多', sort: 'days' },
]
const PAGE_SIZE = 12

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }): Promise<Metadata> {
  const sp = await searchParams
  const typeLabel = labelOf(tourTypes, one(sp.type))
  return {
    title: typeLabel || '旅遊行程',
    alternates: { canonical: one(sp.type) ? `/tours?type=${one(sp.type)}` : '/tours' },
  }
}

export default async function ToursPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const sp = await searchParams
  const params = {
    type: one(sp.type),
    destination: one(sp.destination),
    region: one(sp.region),
    month: one(sp.month),
    days: one(sp.days),
    q: one(sp.q),
    sort: one(sp.sort) ?? 'departure',
  }
  const page = Math.max(1, Number(one(sp.page)) || 1)
  const destinations = await getDestinations()

  const and: Where[] = []
  if (params.type && tourTypes.some((t) => t.value === params.type)) and.push({ tourType: { equals: params.type } })

  const dest = destinations.find((d) => d.slug === params.destination)
  if (dest) and.push({ destinations: { in: [dest.id] } })
  if (params.region) {
    const ids = destinations.filter((d) => d.region === params.region).map((d) => d.id)
    and.push({ destinations: { in: ids.length ? ids : [-1] } })
  }
  if (params.month && /^\d{4}-\d{2}$/.test(params.month)) {
    const [y, m] = params.month.split('-').map(Number)
    const start = `${params.month}-01`
    const end = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)
    const from = start < todayIso() ? todayIso() : start
    and.push({ 'departures.date': { greater_than_equal: from } }, { 'departures.date': { less_than: end } })
  }
  const range = dayRanges.find((r) => r.value === params.days)
  if (range) and.push({ days: { greater_than_equal: range.min } }, { days: { less_than_equal: range.max } })
  if (params.q) {
    and.push({ or: [{ title: { like: params.q } }, { summary: { like: params.q } }, { productCode: { equals: params.q } }] })
  }

  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'tours',
    where: and.length ? { and } : undefined,
    sort: sorts.find((s) => s.value === params.sort)?.sort ?? 'departureSortKey',
    limit: PAGE_SIZE,
    page,
    depth: 1,
    overrideAccess: false,
  })

  const heading = [dest?.name, labelOf(regions, params.region), labelOf(tourTypes, params.type)].filter(Boolean).join('・') || '全部行程'

  const linkWith = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...params, ...patch })) if (v) next.set(k, v)
    if (next.get('sort') === 'departure') next.delete('sort')
    const qs = next.toString()
    return qs ? `/tours?${qs}` : '/tours'
  }

  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>旅遊行程</span>
      </nav>
      <h1>{heading}</h1>

      <SearchBox destinations={destinations} values={params} compact />

      <div className="list-layout">
        <aside className="filters" aria-label="篩選條件">
          <h2>行程類型</h2>
          <ul>
            <li><Link className={!params.type ? 'active' : ''} href={linkWith({ type: undefined, page: undefined })}>全部</Link></li>
            {tourTypes.map((t) => (
              <li key={t.value}>
                <Link className={params.type === t.value ? 'active' : ''} href={linkWith({ type: t.value, page: undefined })}>
                  {t.label}
                </Link>
              </li>
            ))}
          </ul>
          <h2>區域</h2>
          <ul>
            <li><Link className={!params.region ? 'active' : ''} href={linkWith({ region: undefined, page: undefined })}>全部</Link></li>
            {regions
              .filter((r) => destinations.some((d) => d.region === r.value))
              .map((r) => (
                <li key={r.value}>
                  <Link className={params.region === r.value ? 'active' : ''} href={linkWith({ region: r.value, destination: undefined, page: undefined })}>
                    {r.label}
                  </Link>
                </li>
              ))}
          </ul>
          <h2>天數</h2>
          <ul>
            <li><Link className={!params.days ? 'active' : ''} href={linkWith({ days: undefined, page: undefined })}>不限</Link></li>
            {dayRanges.map((r) => (
              <li key={r.value}>
                <Link className={params.days === r.value ? 'active' : ''} href={linkWith({ days: r.value, page: undefined })}>
                  {r.label}
                </Link>
              </li>
            ))}
          </ul>
        </aside>

        <section aria-live="polite">
          <div className="list-toolbar">
            <p>共 {result.totalDocs} 個行程</p>
            <div className="sorts">
              {sorts.map((s) => (
                <Link key={s.value} className={params.sort === s.value ? 'active' : ''} href={linkWith({ sort: s.value, page: undefined })}>
                  {s.label}
                </Link>
              ))}
            </div>
          </div>

          {result.docs.length === 0 ? (
            <div className="empty">
              <p>目前沒有符合條件的行程。</p>
              <p>
                可以<Link href="/tours">清除條件</Link>，或<Link href="/custom">告訴我們您的需求</Link>，由專人為您規劃。
              </p>
            </div>
          ) : (
            <div className="tour-grid">
              {result.docs.map((t) => (
                <TourCard key={t.id} tour={t} />
              ))}
            </div>
          )}

          {result.totalPages > 1 && (
            <nav className="pagination" aria-label="分頁">
              {Array.from({ length: result.totalPages }, (_, i) => i + 1).map((p) => (
                <Link key={p} href={linkWith({ page: p === 1 ? undefined : String(p) })} aria-current={p === page ? 'page' : undefined}>
                  {p}
                </Link>
              ))}
            </nav>
          )}
        </section>
      </div>
    </div>
  )
}

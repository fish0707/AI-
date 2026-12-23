import Link from 'next/link'
import { Suspense } from 'react'
import { toCard } from '@/lib/cards'
import { getDestinations, getSettings, getTours } from '@/lib/content'
import { getPartnerSites } from '@/lib/partners'
import { destinationInScope, scopePages, tourInScope, type TourScope } from '@/lib/tourFilter'
import { TourCard } from './TourCard'
import { TourList } from './TourList'

/** Shared by /tours, /overseas and /domestic. */
export function TourListPage({ scope }: { scope: TourScope }) {
  const tours = getTours()
    .map(toCard)
    .filter((t) => tourInScope(t, scope))
  const destinations = getDestinations()
    .filter((d) => destinationInScope(d, scope))
    .map(({ slug, name, region, area, partnerArea, heroImage }) => ({ slug, name, region, area, partnerArea, heroImage }))
  const { title } = scopePages[scope]
  // Domestic tours are the agency's own; the sub-sites are used for tours abroad.
  const partnerSites = scope === 'domestic' ? [] : getPartnerSites(getSettings())

  // Without JavaScript (and for search engines) the full list is shown; the
  // interactive filters replace it in the browser.
  const fallback = (
    <>
      <h1>{title}</h1>
      <div className="tour-grid">
        {tours.map((t) => (
          <TourCard key={t.slug} tour={t} />
        ))}
      </div>
    </>
  )

  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>{scope === 'all' ? '旅遊行程' : title}</span>
      </nav>
      <Suspense fallback={fallback}>
        <TourList scope={scope} tours={tours} destinations={destinations} partnerSites={partnerSites} />
      </Suspense>
    </div>
  )
}

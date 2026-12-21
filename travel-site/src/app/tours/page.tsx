import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { TourCard } from '@/components/TourCard'
import { TourList } from '@/components/TourList'
import { toCard } from '@/lib/cards'
import { getDestinations, getTours } from '@/lib/content'

export const metadata: Metadata = {
  title: '旅遊行程',
  alternates: { canonical: '/tours' },
}

export default function ToursPage() {
  const tours = getTours().map(toCard)
  const destinations = getDestinations().map(({ slug, name, region }) => ({ slug, name, region }))

  // Without JavaScript (and for search engines) the full list is shown; the
  // interactive filters replace it in the browser.
  const fallback = (
    <>
      <h1>全部行程</h1>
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
        <Link href="/">首頁</Link> / <span>旅遊行程</span>
      </nav>
      <Suspense fallback={fallback}>
        <TourList tours={tours} destinations={destinations} />
      </Suspense>
    </div>
  )
}

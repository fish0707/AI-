import type { Metadata } from 'next'
import Link from 'next/link'
import { MediaImage } from '@/components/MediaImage'
import { getDestinations } from '@/lib/content'
import { regions } from '@/lib/options'

export const metadata: Metadata = { title: '熱門目的地', alternates: { canonical: '/destinations' } }

export default function DestinationsPage() {
  const destinations = getDestinations()
  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>目的地</span>
      </nav>
      <h1>熱門目的地</h1>
      {regions.map((r) => {
        const items = destinations.filter((d) => d.region === r.value)
        if (items.length === 0) return null
        return (
          <section key={r.value} className="section-sm">
            <h2>
              <Link href={`/tours?region=${r.value}`}>{r.label}</Link>
            </h2>
            <div className="dest-grid">
              {items.map((d) => (
                <Link key={d.slug} href={`/tours?destination=${d.slug}`} className="dest-card">
                  <MediaImage src={d.heroImage} alt={d.name} fallbackLabel={d.name} />
                  <span className="dest-name">{d.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

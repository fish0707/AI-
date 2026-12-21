import Link from 'next/link'
import type { Tour } from '@/lib/types'
import { formatDate, formatPrice } from '@/lib/format'
import { labelOf, tourTypes } from '@/lib/options'
import { MediaImage } from './MediaImage'

export type TourCardData = Pick<
  Tour,
  'slug' | 'title' | 'tourType' | 'days' | 'nights' | 'summary' | 'heroImage' | 'priceFrom' | 'nextDeparture'
> & { place: string }

export function TourCard({ tour }: { tour: TourCardData }) {
  return (
    <article className="tour-card">
      <Link href={`/tours/${tour.slug}`} className="tour-card-link">
        <div className="tour-card-media">
          <MediaImage src={tour.heroImage} alt={tour.title} fallbackLabel={tour.place || tour.title} />
          <span className={`type-chip type-${tour.tourType}`}>{labelOf(tourTypes, tour.tourType)}</span>
        </div>
        <div className="tour-card-body">
          <p className="tour-card-meta">
            {tour.place && <span>{tour.place}</span>}
            <span>
              {tour.days} 天{tour.nights ? ` ${tour.nights} 夜` : ''}
            </span>
          </p>
          <h3 className="tour-card-title">{tour.title}</h3>
          {tour.summary && <p className="tour-card-summary">{tour.summary}</p>}
          <div className="tour-card-foot">
            <span className="tour-card-date">
              {tour.nextDeparture
                ? `最近出發 ${formatDate(tour.nextDeparture)}`
                : tour.tourType === 'custom'
                  ? '日期可客製'
                  : '請洽詢出發日'}
            </span>
            {typeof tour.priceFrom === 'number' ? (
              <span className="price">
                {formatPrice(tour.priceFrom)}
                <small> 起</small>
              </span>
            ) : (
              <span className="price price-ask">洽詢報價</span>
            )}
          </div>
        </div>
      </Link>
    </article>
  )
}

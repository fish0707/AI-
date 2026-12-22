import 'server-only'
import { getDestinations } from './content'
import type { Departure, Tour } from './types'
import type { TourCardData } from '@/components/TourCard'

export type TourListItem = TourCardData & {
  destinations: string[]
  regions: string[]
  /** Parts of Taiwan the tour visits. */
  areas: string[]
  departureCity?: string
  departures: Pick<Departure, 'date' | 'status' | 'price'>[]
  searchText: string
}

/** The small, public subset of a tour that list pages ship to the browser. */
export const toCard = (t: Tour): TourListItem => {
  const dests = getDestinations().filter((d) => t.destinations.includes(d.slug))
  return {
    slug: t.slug,
    title: t.title,
    tourType: t.tourType,
    days: t.days,
    nights: t.nights,
    summary: t.summary,
    heroImage: t.heroImage,
    priceFrom: t.priceFrom,
    nextDeparture: t.nextDeparture,
    place: dests.map((d) => d.name).join('・'),
    destinations: t.destinations,
    regions: [...new Set(dests.map((d) => d.region))],
    areas: [...new Set(dests.flatMap((d) => (d.region === 'taiwan' && d.area ? [d.area] : [])))],
    departureCity: t.departureCity,
    departures: (t.departures ?? [])
      .filter((d) => d.status !== 'cancelled')
      .map(({ date, status, price }) => ({ date, status, price })),
    searchText: [t.title, t.summary, t.productCode, ...dests.map((d) => d.name), ...(t.highlights ?? [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  }
}

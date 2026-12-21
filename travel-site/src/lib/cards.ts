import 'server-only'
import { getDestinations } from './content'
import type { Tour } from './types'
import type { TourCardData } from '@/components/TourCard'

export type TourListItem = TourCardData & {
  destinations: string[]
  regions: string[]
  departureDates: string[]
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
    departureDates: (t.departures ?? []).filter((d) => d.status !== 'cancelled').map((d) => d.date),
    searchText: [t.title, t.summary, t.productCode, ...dests.map((d) => d.name), ...(t.highlights ?? [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  }
}

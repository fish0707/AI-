import type { TourListItem } from './cards'
import type { Destination } from './types'

/** Which tours a list page covers. */
export type TourScope = 'all' | 'overseas' | 'domestic'
export type ListDestination = Pick<Destination, 'slug' | 'name' | 'region' | 'area' | 'partnerArea' | 'heroImage'>

export const scopePages: Record<TourScope, { path: string; title: string }> = {
  all: { path: '/tours', title: '全部行程' },
  overseas: { path: '/overseas', title: '國外旅遊' },
  domestic: { path: '/domestic', title: '國內旅遊' },
}

export const tourInScope = (tour: Pick<TourListItem, 'regions'>, scope: TourScope): boolean =>
  scope === 'all' || (scope === 'domestic' ? tour.regions.includes('taiwan') : tour.regions.some((r) => r !== 'taiwan'))

export const destinationInScope = (d: Pick<Destination, 'region'>, scope: TourScope): boolean =>
  scope === 'all' || (d.region === 'taiwan') === (scope === 'domestic')

/** The group a destination is listed under: part of Taiwan on the domestic page, region elsewhere. */
export const groupOf = (d: Pick<Destination, 'region' | 'area'>, scope: TourScope): string | undefined =>
  scope === 'domestic' ? d.area : d.region

export type TourQuery = {
  type?: string
  destination?: string
  /** Region, or part of Taiwan on the domestic page. */
  region?: string
  city?: string
  from?: string
  to?: string
  days?: string
  budget?: string
  /** '1': only departures that can still be booked. */
  open?: string
  /** '1': only departures that are guaranteed to run. */
  guaranteed?: string
  q?: string
  sort?: string
}

const isDate = (v?: string | null): v is string => /^\d{4}-\d{2}-\d{2}$/.test(v ?? '')

/** Value of the combined 地區／目的地 menu for a whole region. */
export const regionPlace = (region: string) => `region:${region}`

export function readQuery(sp: { get(name: string): string | null }): TourQuery {
  const get = (name: string) => sp.get(name) || undefined
  const place = get('place')
  const month = sp.get('month')
  const from = sp.get('from')
  const to = sp.get('to')
  let range = { from: isDate(from) ? from : undefined, to: isDate(to) ? to : undefined }
  // The home page search asks for a month only.
  if (month && /^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) {
    const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate()
    range = { from: `${month}-01`, to: `${month}-${lastDay}` }
  }
  return {
    type: get('type'),
    destination: place ? (place.startsWith('region:') ? undefined : place) : get('destination'),
    region: place ? (place.startsWith('region:') ? place.slice(7) : undefined) : get('region'),
    city: get('city'),
    ...range,
    days: get('days'),
    budget: get('budget'),
    open: get('open'),
    guaranteed: get('guaranteed'),
    q: get('q'),
    sort: get('sort') ?? 'departure',
  }
}

export const dayRanges = [
  { value: '1-1', label: '一日遊', min: 1, max: 1 },
  { value: '2-4', label: '2–4 天', min: 2, max: 4 },
  { value: '5-7', label: '5–7 天', min: 5, max: 7 },
  { value: '8-10', label: '8–10 天', min: 8, max: 10 },
  { value: '11-99', label: '11 天以上', min: 11, max: 99 },
]

export function filterTours<T extends TourListItem>(tours: T[], query: TourQuery, scope: TourScope, today: string): T[] {
  const range = dayRanges.find((r) => r.value === query.days)
  const q = query.q?.trim().toLowerCase()
  const budget = Number(query.budget) || undefined
  const byDeparture = Boolean(query.from || query.to || query.open || query.guaranteed)

  const list = tours.flatMap((t): T[] => {
    if (!tourInScope(t, scope)) return []
    if (query.type && t.tourType !== query.type) return []
    if (query.destination && !t.destinations.includes(query.destination)) return []
    if (query.region && !(scope === 'domestic' ? t.areas : t.regions).includes(query.region)) return []
    if (query.city && t.departureCity !== query.city) return []
    if (range && (t.days < range.min || t.days > range.max)) return []
    if (q && !t.searchText.includes(q)) return []

    if (byDeparture) {
      // One and the same departure has to meet every condition, budget included.
      const matches = t.departures
        .filter(
          (d) =>
            d.date >= today &&
            (!query.from || d.date >= query.from) &&
            (!query.to || d.date <= query.to) &&
            (!query.open || d.status === 'open' || d.status === 'guaranteed') &&
            (!query.guaranteed || d.status === 'guaranteed') &&
            (!budget || d.price <= budget),
        )
        .sort((a, b) => a.date.localeCompare(b.date))
      if (matches.length === 0) return []
      // Show the date and price that were searched for, not the overall earliest and cheapest.
      return [{ ...t, nextDeparture: matches[0].date, priceFrom: Math.min(...matches.map((d) => d.price)) }]
    }
    if (budget && !(typeof t.priceFrom === 'number' && t.priceFrom <= budget)) return []
    return [t]
  })

  const price = (t: T, missing: number) => t.priceFrom ?? missing
  switch (query.sort) {
    case 'price-asc':
      return list.sort((a, b) => price(a, Infinity) - price(b, Infinity))
    case 'price-desc':
      return list.sort((a, b) => price(b, -1) - price(a, -1))
    case 'days':
      return list.sort((a, b) => a.days - b.days)
    default:
      return list.sort((a, b) => (a.nextDeparture ?? '9999').localeCompare(b.nextDeparture ?? '9999'))
  }
}

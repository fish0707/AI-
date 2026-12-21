import { cache } from 'react'
import type { Destination, Homepage, Page, SiteSetting, Tour } from '@/payload-types'
import { getPayloadClient } from './payload'
import { todayIso } from './format'

/**
 * Every public query passes overrideAccess: false so the collection access rules apply
 * as for an anonymous visitor: unpublished content and staff-only fields stay hidden.
 */
const publicQuery = { overrideAccess: false } as const

export const getSettings = cache(async (): Promise<SiteSetting> => {
  const payload = await getPayloadClient()
  return payload.findGlobal({ slug: 'site-settings', depth: 1, ...publicQuery })
})

export const getHomepage = cache(async (): Promise<Homepage> => {
  const payload = await getPayloadClient()
  return payload.findGlobal({ slug: 'homepage', depth: 2, ...publicQuery })
})

export const getDestinations = cache(async (): Promise<Destination[]> => {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'destinations',
    sort: 'order',
    limit: 200,
    depth: 1,
    ...publicQuery,
  })
  return res.docs
})

export const getFooterPages = cache(async (): Promise<Pick<Page, 'title' | 'slug'>[]> => {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'pages',
    where: { showInFooter: { equals: true } },
    select: { title: true, slug: true },
    limit: 20,
    sort: 'createdAt',
    ...publicQuery,
  })
  return res.docs
})

export const getTourBySlug = cache(async (slug: string): Promise<Tour | null> => {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'tours',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
    ...publicQuery,
  })
  return res.docs[0] ?? null
})

/** Upcoming departures that can still be shown to customers, earliest first. */
export const upcomingDepartures = (tour: Pick<Tour, 'departures'>) => {
  const today = todayIso()
  return (tour.departures ?? [])
    .filter((d) => d.date.slice(0, 10) >= today && d.status !== 'cancelled')
    .sort((a, b) => a.date.localeCompare(b.date))
}

export const getFeaturedTours = async (limit = 6): Promise<Tour[]> => {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'tours',
    where: { featured: { equals: true } },
    sort: 'departureSortKey',
    limit,
    depth: 1,
    ...publicQuery,
  })
  return res.docs
}

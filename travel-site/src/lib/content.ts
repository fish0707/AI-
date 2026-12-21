import 'server-only'
import { existsSync, readdirSync, readFileSync } from 'fs'
import path from 'path'
import { cache } from 'react'
import { marked } from 'marked'
import { todayIso } from './format'
import type { Article, Departure, Destination, Homepage, Page, SiteSettings, Tour } from './types'

/**
 * Reads the JSON files in /content at build time. The whole site is exported as static
 * HTML, so these functions only ever run during `next build` (and `next dev`).
 */
const root = path.join(process.cwd(), 'content')

const readJson = <T,>(file: string): T => JSON.parse(readFileSync(path.join(root, file), 'utf8')) as T

const readFolder = <T,>(folder: string): (T & { slug: string })[] => {
  const dir = path.join(root, folder)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => ({ ...readJson<T>(path.join(folder, f)), slug: f.replace(/\.json$/, '') }))
}

const isPublished = (d: { published?: boolean }) => d.published !== false

export const getSettings = cache((): SiteSettings => readJson<SiteSettings>('settings.json'))
export const getHomepage = cache((): Homepage => readJson<Homepage>('homepage.json'))

export const getDestinations = cache((): Destination[] =>
  readFolder<Destination>('destinations').sort((a, b) => (a.order ?? 100) - (b.order ?? 100)),
)

/** Upcoming departures that can still be shown to customers, earliest first. */
export const upcomingDepartures = (tour: Pick<Tour, 'departures'>): Departure[] => {
  const today = todayIso()
  return (tour.departures ?? [])
    .filter((d) => d.date >= today && d.status !== 'cancelled')
    .sort((a, b) => a.date.localeCompare(b.date))
}

export const getTours = cache((): Tour[] =>
  readFolder<Tour>('tours')
    .filter(isPublished)
    .map((t) => {
      const upcoming = upcomingDepartures(t)
      const prices = upcoming.filter((d) => d.status !== 'full').map((d) => d.price)
      return {
        ...t,
        nextDeparture: upcoming[0]?.date,
        priceFrom: prices.length ? Math.min(...prices) : t.priceFrom,
      }
    })
    // Dated tours first (soonest first), then tours without dates.
    .sort((a, b) => (a.nextDeparture ?? '9999').localeCompare(b.nextDeparture ?? '9999')),
)

export const getTour = (slug: string) => getTours().find((t) => t.slug === slug) ?? null

export const getArticles = cache((): Article[] =>
  readFolder<Article>('articles')
    .filter(isPublished)
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '')),
)

export const getPages = cache((): Page[] =>
  readFolder<Page>('pages')
    .filter(isPublished)
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100)),
)

/** Markdown written by staff in the CMS. Raw HTML is escaped rather than rendered. */
export type Credit = { image: string; title: string; author: string; license: string; licenseUrl?: string; source: string }
export const getCredits = cache((): Credit[] => {
  try {
    return readJson<Credit[]>('credits.json')
  } catch {
    return []
  }
})

export const renderMarkdown = (md?: string): string => {
  if (!md) return ''
  const renderer = new marked.Renderer()
  renderer.html = ({ text }) => text.replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return marked.parse(md, { renderer, async: false, gfm: true, breaks: true }) as string
}

/** Strips fields that must never reach the browser (e.g. the partner agency name). */
export const toPublicTour = ({ partnerName: _partner, ...tour }: Tour): Tour => tour

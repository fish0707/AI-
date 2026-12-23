import type { DepartureStatus, TourType } from './options'

/** Content types. Files under /content are edited through Sveltia CMS (/admin). */

export type Image = string // public path, e.g. /uploads/hokkaido.jpg

export type SiteSettings = {
  brandName: string
  tagline?: string
  logo?: Image
  primaryColor?: string
  accentColor?: string
  brandStory?: string
  brandImage?: Image
  defaultDescription?: string
  companyName: string
  licenseNo?: string
  qualityAssuranceNo?: string
  taxId?: string
  representative?: string
  contactPerson?: string
  insurance?: string
  phone?: string
  fax?: string
  email?: string
  address?: string
  businessHours?: string
  lineUrl?: string
  messengerUrl?: string
  facebookUrl?: string
  instagramUrl?: string
  youtubeUrl?: string
  /** Sub-sites that wholesalers gave us (src/lib/partners.ts). */
  partnerSites?: { label: string; url: string }[]
  notifyEmails?: string
}

export type Homepage = {
  slides?: { image?: Image; title: string; subtitle?: string; link?: string }[]
  featuredTours?: string[]
  categories?: { title: string; text?: string; link: string; image?: Image }[]
  promises?: { title: string; text?: string }[]
  ctaImage?: Image
}

export type Destination = {
  slug: string
  name: string
  region: string
  /** Part of Taiwan (taiwanAreas); only for region 'taiwan'. */
  area?: string
  /** Area code on wholesaler sub-sites, such as A-01 (src/lib/partners.ts). */
  partnerArea?: string
  heroImage?: Image
  intro?: string
  order?: number
}

export type Departure = {
  date: string // YYYY-MM-DD
  status: DepartureStatus
  price: number
  childPrice?: number
  singleSupplement?: number
  deposit?: number
  seats?: number
  seatsLeft?: number
  note?: string
}

export type ItineraryDay = {
  title: string
  description?: string
  breakfast?: string
  lunch?: string
  dinner?: string
  hotel?: string
}

export type Tour = {
  slug: string
  title: string
  published?: boolean
  featured?: boolean
  productCode?: string
  tourType: TourType
  partnerName?: string // internal note, never rendered
  /** The same tour on a wholesaler sub-site, where customers book it. */
  bookingUrl?: string
  destinations: string[]
  days: number
  nights?: number
  priceFrom?: number
  departureCity?: string
  airline?: string
  minGroupSize?: number
  heroImage?: Image
  gallery?: Image[]
  summary?: string
  highlights?: string[]
  itinerary?: ItineraryDay[]
  departures?: Departure[]
  includes?: string
  excludes?: string
  notes?: string
  pdf?: string
  seoTitle?: string
  seoDescription?: string
  /** Derived at build time. */
  nextDeparture?: string
}

export type Article = {
  slug: string
  title: string
  published?: boolean
  publishedAt?: string
  cover?: Image
  excerpt?: string
  body?: string
  destinations?: string[]
  seoTitle?: string
  seoDescription?: string
}

export type Page = {
  slug: string
  title: string
  published?: boolean
  showInFooter?: boolean
  order?: number
  body?: string
}

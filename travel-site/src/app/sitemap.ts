import type { MetadataRoute } from 'next'
import { getArticles, getDestinations, getPages, getTours } from '@/lib/content'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? ''
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/tours`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/overseas`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/domestic`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/custom`, priority: 0.8 },
    { url: `${base}/destinations`, priority: 0.7 },
    { url: `${base}/articles`, priority: 0.6 },
    ...getDestinations().map((d) => ({ url: `${base}/tours?destination=${d.slug}` })),
    ...getTours().map((t) => ({ url: `${base}/tours/${t.slug}`, priority: 0.8 })),
    ...getArticles().map((a) => ({ url: `${base}/articles/${a.slug}`, lastModified: a.publishedAt })),
    ...getPages().map((p) => ({ url: `${base}/info/${p.slug}`, priority: 0.3 })),
  ]
}

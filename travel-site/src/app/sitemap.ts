import type { MetadataRoute } from 'next'
import { getPayloadClient } from '@/lib/payload'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? ''
  const payload = await getPayloadClient()
  const common = { limit: 1000, depth: 0, overrideAccess: false, select: { slug: true, updatedAt: true } } as const
  const [tours, articles, pages, destinations] = await Promise.all([
    payload.find({ collection: 'tours', ...common }),
    payload.find({ collection: 'articles', ...common }),
    payload.find({ collection: 'pages', ...common }),
    payload.find({ collection: 'destinations', ...common }),
  ])
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/tours`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/custom`, priority: 0.8 },
    { url: `${base}/destinations`, priority: 0.7 },
    { url: `${base}/articles`, priority: 0.6 },
    ...destinations.docs.map((d) => ({ url: `${base}/tours?destination=${d.slug}`, lastModified: d.updatedAt })),
    ...tours.docs.map((t) => ({ url: `${base}/tours/${t.slug}`, lastModified: t.updatedAt, priority: 0.8 })),
    ...articles.docs.map((a) => ({ url: `${base}/articles/${a.slug}`, lastModified: a.updatedAt })),
    ...pages.docs.map((p) => ({ url: `${base}/info/${p.slug}`, lastModified: p.updatedAt, priority: 0.3 })),
  ]
}

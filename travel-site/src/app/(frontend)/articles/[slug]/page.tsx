import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RichText } from '@payloadcms/richtext-lexical/react'
import { cache } from 'react'
import { JsonLd } from '@/components/JsonLd'
import { MediaImage } from '@/components/MediaImage'
import { getSettings } from '@/lib/data'
import { formatDate } from '@/lib/format'
import { asMedia } from '@/lib/media'
import { getPayloadClient } from '@/lib/payload'

type Params = Promise<{ slug: string }>

const getArticle = cache(async (slug: string) => {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'articles',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 1,
    overrideAccess: false,
  })
  return res.docs[0] ?? null
})

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const a = await getArticle(decodeURIComponent((await params).slug))
  if (!a) return {}
  const image = asMedia(a.cover)?.url
  return {
    title: a.seo?.title || a.title,
    description: a.seo?.description || a.excerpt || undefined,
    alternates: { canonical: `/articles/${a.slug}` },
    openGraph: { type: 'article', images: image ? [image] : undefined },
  }
}

export default async function ArticlePage({ params }: { params: Params }) {
  const a = await getArticle(decodeURIComponent((await params).slug))
  if (!a) notFound()
  const settings = await getSettings()
  return (
    <article className="container page narrow prose-page">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: a.title,
          datePublished: a.publishedAt,
          dateModified: a.updatedAt,
          publisher: { '@type': 'Organization', name: settings.companyName },
        }}
      />
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <Link href="/articles">旅遊誌</Link>
      </nav>
      <h1>{a.title}</h1>
      <p className="muted">
        <time dateTime={a.publishedAt ?? undefined}>{formatDate(a.publishedAt)}</time>
      </p>
      {asMedia(a.cover) && <MediaImage media={a.cover} className="article-cover" priority />}
      {a.content && <RichText data={a.content} className="prose" />}
      <div className="cta-banner small">
        <p>看完心動了嗎？讓我們為您安排這趟旅程。</p>
        <Link href="/tours" className="btn btn-accent">
          看相關行程
        </Link>
      </div>
    </article>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { JsonLd } from '@/components/JsonLd'
import { MediaImage } from '@/components/MediaImage'
import { getArticles, getSettings, renderMarkdown } from '@/lib/content'
import { formatDate } from '@/lib/format'
import { absoluteUrl } from '@/lib/media'

type Params = Promise<{ slug: string }>

export const dynamicParams = false

export function generateStaticParams() {
  return getArticles().map((a) => ({ slug: a.slug }))
}

const find = (slug: string) => getArticles().find((a) => a.slug === slug)

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const a = find((await params).slug)
  if (!a) return {}
  return {
    title: a.seoTitle || a.title,
    description: a.seoDescription || a.excerpt,
    alternates: { canonical: `/articles/${a.slug}` },
    openGraph: { type: 'article', images: a.cover ? [absoluteUrl(a.cover)!] : undefined },
  }
}

export default async function ArticlePage({ params }: { params: Params }) {
  const a = find((await params).slug)
  if (!a) notFound()
  const settings = getSettings()
  return (
    <article className="container page narrow prose-page">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: a.title,
          datePublished: a.publishedAt,
          image: absoluteUrl(a.cover),
          publisher: { '@type': 'Organization', name: settings.companyName },
        }}
      />
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <Link href="/articles">旅遊誌</Link>
      </nav>
      <h1>{a.title}</h1>
      <p className="muted">
        <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time>
      </p>
      {a.cover && <MediaImage src={a.cover} alt={a.title} className="article-cover" priority />}
      <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.body) }} />
      <div className="cta-banner small">
        <p>看完心動了嗎？讓我們為您安排這趟旅程。</p>
        <Link href="/tours" className="btn btn-accent">
          看相關行程
        </Link>
      </div>
    </article>
  )
}

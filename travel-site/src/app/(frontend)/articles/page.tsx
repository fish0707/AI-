import type { Metadata } from 'next'
import Link from 'next/link'
import { MediaImage } from '@/components/MediaImage'
import { formatDate } from '@/lib/format'
import { getPayloadClient } from '@/lib/payload'

export const metadata: Metadata = { title: '旅遊誌', alternates: { canonical: '/articles' } }

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page) || 1)
  const payload = await getPayloadClient()
  const res = await payload.find({ collection: 'articles', sort: '-publishedAt', limit: 12, page, depth: 1, overrideAccess: false })
  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>旅遊誌</span>
      </nav>
      <h1>旅遊誌</h1>
      {res.docs.length === 0 ? (
        <p className="empty">文章準備中，敬請期待。</p>
      ) : (
        <div className="article-grid">
          {res.docs.map((a) => (
            <Link key={a.id} href={`/articles/${a.slug}`} className="article-card">
              <MediaImage media={a.cover} fallbackLabel={a.title} />
              <div>
                <time dateTime={a.publishedAt ?? undefined}>{formatDate(a.publishedAt)}</time>
                <h2>{a.title}</h2>
                {a.excerpt && <p>{a.excerpt}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
      {res.totalPages > 1 && (
        <nav className="pagination" aria-label="分頁">
          {Array.from({ length: res.totalPages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={p === 1 ? '/articles' : `/articles?page=${p}`} aria-current={p === page ? 'page' : undefined}>
              {p}
            </Link>
          ))}
        </nav>
      )}
    </div>
  )
}

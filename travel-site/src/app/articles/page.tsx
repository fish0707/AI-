import type { Metadata } from 'next'
import Link from 'next/link'
import { MediaImage } from '@/components/MediaImage'
import { getArticles } from '@/lib/content'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = { title: '旅遊誌', alternates: { canonical: '/articles' } }

export default function ArticlesPage() {
  const articles = getArticles()
  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>旅遊誌</span>
      </nav>
      <h1>旅遊誌</h1>
      {articles.length === 0 ? (
        <p className="empty">文章準備中，敬請期待。</p>
      ) : (
        <div className="article-grid">
          {articles.map((a) => (
            <Link key={a.slug} href={`/articles/${a.slug}`} className="article-card">
              <MediaImage src={a.cover} alt={a.title} fallbackLabel={a.title} />
              <div>
                <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time>
                <h2>{a.title}</h2>
                {a.excerpt && <p>{a.excerpt}</p>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

import type { Metadata } from 'next'
import Link from 'next/link'
import { getCredits } from '@/lib/content'

export const metadata: Metadata = { title: '圖片來源', alternates: { canonical: '/credits' } }

export default function CreditsPage() {
  const credits = getCredits()
  return (
    <article className="container page narrow prose-page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>圖片來源</span>
      </nav>
      <h1>圖片來源</h1>
      <p>本網站部分風景照片來自 Wikimedia Commons，依各作者授權條款使用，感謝攝影者分享。</p>
      <ul className="credit-list">
        {credits.map((c) => (
          <li key={c.image}>
            <img src={c.image} alt="" loading="lazy" />
            <div>
              <a href={c.source} target="_blank" rel="noopener noreferrer">
                {c.title}
              </a>
              <span>攝影：{c.author}</span>
              <span>
                授權：
                {c.licenseUrl ? (
                  <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer">
                    {c.license}
                  </a>
                ) : (
                  c.license
                )}
                ；網站使用時經裁切與壓縮
              </span>
            </div>
          </li>
        ))}
      </ul>
    </article>
  )
}

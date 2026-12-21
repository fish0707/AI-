import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPages, renderMarkdown } from '@/lib/content'

type Params = Promise<{ slug: string }>

export const dynamicParams = false

export function generateStaticParams() {
  return getPages().map((p) => ({ slug: p.slug }))
}

const find = (slug: string) => getPages().find((p) => p.slug === slug)

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = find((await params).slug)
  return p ? { title: p.title, alternates: { canonical: `/info/${p.slug}` } } : {}
}

export default async function InfoPage({ params }: { params: Params }) {
  const p = find((await params).slug)
  if (!p) notFound()
  return (
    <article className="container page narrow prose-page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>{p.title}</span>
      </nav>
      <h1>{p.title}</h1>
      <div className="prose" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body) }} />
    </article>
  )
}

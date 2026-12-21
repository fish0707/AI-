import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RichText } from '@payloadcms/richtext-lexical/react'
import { cache } from 'react'
import { getPayloadClient } from '@/lib/payload'

type Params = Promise<{ slug: string }>

const getPage = cache(async (slug: string) => {
  const payload = await getPayloadClient()
  const res = await payload.find({
    collection: 'pages',
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: false,
  })
  return res.docs[0] ?? null
})

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const p = await getPage(decodeURIComponent((await params).slug))
  return p ? { title: p.title, alternates: { canonical: `/info/${p.slug}` } } : {}
}

export default async function InfoPage({ params }: { params: Params }) {
  const p = await getPage(decodeURIComponent((await params).slug))
  if (!p) notFound()
  return (
    <article className="container page narrow prose-page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>{p.title}</span>
      </nav>
      <h1>{p.title}</h1>
      {p.content && <RichText data={p.content} className="prose" />}
    </article>
  )
}

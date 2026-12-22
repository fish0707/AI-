import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { CustomEntry, CustomEntryFromUrl } from '@/components/CustomEntry'
import { toCard } from '@/lib/cards'
import { getTours } from '@/lib/content'

export const metadata: Metadata = {
  title: '客製包團・企業旅遊',
  description: '員工旅遊、家族出遊、畢業旅行、獎勵旅遊，依人數、預算與需求量身規劃行程並免費報價。',
  alternates: { canonical: '/custom' },
}

const steps = [
  { title: '填寫需求', text: '告訴我們目的地、日期、人數與預算。' },
  { title: '專人聯繫', text: '一個工作天內由專員與您討論細節。' },
  { title: '規劃報價', text: '提供行程建議與完整報價，可來回調整。' },
  { title: '確認出發', text: '簽訂旅遊契約、付訂金，安心出發。' },
]

export default function CustomPage() {
  const tours = getTours()
    .filter((t) => t.tourType === 'custom')
    .map(toCard)
  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="麵包屑">
        <Link href="/">首頁</Link> / <span>客製包團</span>
      </nav>
      <h1>客製包團・企業旅遊</h1>
      <p className="lead">員工旅遊、家族出遊、畢業旅行、社團與獎勵旅遊，人數不限，依您的需求與預算量身規劃。</p>
      <ol className="steps">
        {steps.map((s, i) => (
          <li key={s.title}>
            <span className="step-no">{i + 1}</span>
            <strong>{s.title}</strong>
            <span>{s.text}</span>
          </li>
        ))}
      </ol>
      <Suspense fallback={<CustomEntry tours={tours} />}>
        <CustomEntryFromUrl tours={tours} />
      </Suspense>
    </div>
  )
}

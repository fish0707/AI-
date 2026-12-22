import type { Metadata } from 'next'
import { TourListPage } from '@/components/TourListPage'

export const metadata: Metadata = {
  title: '國外旅遊',
  description: '日本、韓國、東南亞、歐洲等國外團體旅遊與自由行，依出發地、國家、日期與預算搜尋行程。',
  alternates: { canonical: '/overseas' },
}

export default function OverseasPage() {
  return <TourListPage scope="overseas" />
}

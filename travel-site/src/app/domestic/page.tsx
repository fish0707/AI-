import type { Metadata } from 'next'
import { TourListPage } from '@/components/TourListPage'

export const metadata: Metadata = {
  title: '國內旅遊',
  description: '台灣北部、中部、南部、東部與離島旅遊，依出發地、地區、日期與預算搜尋行程。',
  alternates: { canonical: '/domestic' },
}

export default function DomesticPage() {
  return <TourListPage scope="domestic" />
}

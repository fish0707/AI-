import type { Metadata } from 'next'
import { TourListPage } from '@/components/TourListPage'

export const metadata: Metadata = {
  title: '旅遊行程',
  alternates: { canonical: '/tours' },
}

export default function ToursPage() {
  return <TourListPage scope="all" />
}

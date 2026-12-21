'use client'

import { useRowLabel } from '@payloadcms/ui'

export const DayRowLabel = () => {
  const { data, rowNumber } = useRowLabel<{ title?: string }>()
  const day = (rowNumber ?? 0) + 1
  return <span>{`Day ${day}${data?.title ? `｜${data.title}` : ''}`}</span>
}

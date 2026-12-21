'use client'

import { useEffect } from 'react'
import { todayIso } from '@/lib/format'

/**
 * Pages are generated at build time, so a departure can pass between rebuilds.
 * This hides any row or option marked with data-date earlier than today.
 */
export function HidePastDepartures(): null {
  useEffect(() => {
    const today = todayIso()
    document.querySelectorAll<HTMLElement>('[data-date]').forEach((el) => {
      if ((el.dataset.date ?? '') < today) {
        if (el instanceof HTMLOptionElement) el.remove()
        else el.hidden = true
      }
    })
  }, [])
  return null
}

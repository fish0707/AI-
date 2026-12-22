import type { Destination } from '@/lib/types'
import { regions } from '@/lib/options'

const nextMonths = (count: number) => {
  const now = new Date(Date.now() + 8 * 3600 * 1000)
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1))
    const value = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
    return { value, label: `${d.getUTCFullYear()} 年 ${d.getUTCMonth() + 1} 月` }
  })
}

/** Quick search on the home page. Plain GET form so search works without JavaScript and results have shareable URLs. */
export function SearchBox({ destinations }: { destinations: Destination[] }) {
  return (
    <form action="/tours" method="get" className="search-box" role="search">
      <label>
        <span>目的地</span>
        <select name="destination">
          <option value="">全部目的地</option>
          {regions.map((r) => {
            const items = destinations.filter((d) => d.region === r.value)
            if (items.length === 0) return null
            return (
              <optgroup key={r.value} label={r.label}>
                {items.map((d) => (
                  <option key={d.slug} value={d.slug}>
                    {d.name}
                  </option>
                ))}
              </optgroup>
            )
          })}
        </select>
      </label>
      <label>
        <span>出發月份</span>
        <select name="month">
          <option value="">不限</option>
          {nextMonths(12).map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <label className="search-keyword">
        <span>關鍵字</span>
        <input type="search" name="q" placeholder="例：賞櫻、溫泉、郵輪" />
      </label>
      <button type="submit" className="btn btn-accent">
        搜尋行程
      </button>
    </form>
  )
}

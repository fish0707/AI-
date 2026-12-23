import { regions, taiwanAreas } from '@/lib/options'
import { groupOf, regionPlace, scopePages, type ListDestination, type TourQuery, type TourScope } from '@/lib/tourFilter'

const budgets = {
  domestic: [2000, 5000, 10000, 20000, 30000],
  overseas: [20000, 30000, 50000, 80000, 120000],
}

/** Detailed search of the list pages. A plain GET form, so results have shareable URLs. */
export function TourSearch({
  scope,
  destinations,
  cities,
  extraRegions,
  values,
  today,
}: {
  scope: TourScope
  destinations: ListDestination[]
  cities: string[]
  /** Regions to offer even without a destination of our own. */
  extraRegions: string[]
  values: TourQuery
  today: string
}) {
  const groups = scope === 'domestic' ? taiwanAreas : regions
  return (
    <form action={scopePages[scope].path} method="get" className="tour-search" role="search">
      <label>
        <span>出發地</span>
        <select name="city" defaultValue={values.city ?? ''}>
          <option value="">不限</option>
          {cities.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        <span>{scope === 'domestic' ? '地區／景點' : '國家／城市'}</span>
        <select name="place" defaultValue={values.destination ?? (values.region ? regionPlace(values.region) : '')}>
          <option value="">不限</option>
          {groups.map((g) => {
            const items = destinations.filter((d) => groupOf(d, scope) === g.value)
            if (items.length === 0 && !extraRegions.includes(g.value)) return null
            return (
              <optgroup key={g.value} label={g.label}>
                <option value={regionPlace(g.value)}>{g.label}全部</option>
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
        <span>最早出發日</span>
        <input type="date" name="from" min={today} defaultValue={values.from} />
      </label>
      <label>
        <span>最晚出發日</span>
        <input type="date" name="to" min={today} defaultValue={values.to} />
      </label>
      <label>
        <span>每人預算</span>
        <select name="budget" defaultValue={values.budget ?? ''}>
          <option value="">不限</option>
          {budgets[scope === 'domestic' ? 'domestic' : 'overseas'].map((b) => (
            <option key={b} value={b}>
              {b.toLocaleString('en-US')} 元以內
            </option>
          ))}
        </select>
      </label>
      <label className="tour-search-keyword">
        <span>關鍵字</span>
        <input type="search" name="q" defaultValue={values.q ?? ''} placeholder="行程名稱、景點、團號" />
      </label>
      <div className="tour-search-foot">
        <label className="check">
          <input type="checkbox" name="open" value="1" defaultChecked={values.open === '1'} />
          只看可報名
        </label>
        <label className="check">
          <input type="checkbox" name="guaranteed" value="1" defaultChecked={values.guaranteed === '1'} />
          只看保證出團
        </label>
        {values.type && <input type="hidden" name="type" value={values.type} />}
        {values.days && <input type="hidden" name="days" value={values.days} />}
        <button type="submit" className="btn btn-accent">
          搜尋行程
        </button>
      </div>
    </form>
  )
}

import { carriedConditions, partnerLinks, type PartnerSite } from '@/lib/partners'
import type { ListDestination, TourQuery } from '@/lib/tourFilter'

/** Continues the current search on the agency sub-sites of our wholesalers. */
export function PartnerTours({
  sites,
  query,
  destination,
  today,
}: {
  sites: PartnerSite[]
  query: TourQuery
  destination?: ListDestination
  today: string
}) {
  // Custom tours are always our own.
  if (query.type === 'custom') return null
  const conditions = { ...query, place: destination }
  const groups = sites
    .map((site) => ({ site, links: partnerLinks(site, conditions, today) }))
    .filter((g) => g.links.length > 0)
  if (groups.length === 0) return null
  const carried = carriedConditions(conditions, today)

  return (
    <section className="partner-tours" aria-labelledby="partner-tours-title">
      <h2 id="partner-tours-title">更多出團行程</h2>
      <p className="muted">以下為合作旅行社的行程，會另開訂購網站，售價與機位以該網站為準。</p>
      {groups.map(({ site, links }, i) => (
        <div key={i} className="partner-site">
          <h3>{site.label}</h3>
          {carried.length > 0 && (
            <p className="muted">
              {site.kind === 'cola' ? `已帶入條件：${carried.join('、')}` : '出發地與日期請在開啟的網站再選一次。'}
            </p>
          )}
          <ul>
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.href} target="_blank" rel="noopener">
                  {l.label}
                  <span className="sr-only">（另開視窗）</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

import type { TourQuery } from './tourFilter'
import type { SiteSettings } from './types'

/**
 * Agency sub-sites ("同業分站") that large wholesalers give to resellers. Staff paste the
 * sub-site link in the CMS; the platform is recognised from its host name:
 * - cola:  *.agenttour.com.tw. Takes the whole search, but only together with the
 *          agency's own LinkParams code. Without it the visitor ends up on the agency home page.
 * - lion:  *.tourcenter.com.tw. Region pages can be linked, search conditions cannot.
 * - other: any other site, linked as it is.
 */
export type PartnerSite = { label: string } & (
  | { kind: 'cola'; origin: string; linkParams: string }
  | { kind: 'lion'; origin: string }
  | { kind: 'other'; url: string }
)

export type PartnerLink = { label: string; href: string }

/** Areas as the platforms divide them. `code` is Cola's RegionCode, `lion` a path under /category/zh-tw/. */
const areas: { region: string; label: string; code?: string; lion?: string }[] = [
  { region: 'japan', label: '日本', code: 'A', lion: 'travel/japan/index' },
  { region: 'korea', label: '韓國', code: 'B', lion: 'travel/korea/index' },
  { region: 'sea', label: '泰國', code: 'C', lion: 'travel/thailand/index' },
  { region: 'sea', label: '越南・柬埔寨・寮國', code: 'F', lion: 'travel/vietnam/index' },
  { region: 'sea', label: '馬來西亞・新加坡', code: 'D', lion: 'travel/malaysia/malaysia' },
  { region: 'sea', label: '印尼・峇里島', code: 'E', lion: 'travel/bali/index' },
  { region: 'sea', label: '菲律賓', code: 'P', lion: 'travel/philippines/index' },
  { region: 'china', label: '港澳・廣東', code: 'H', lion: 'hongkong-macau/index' },
  { region: 'china', label: '中國大陸', lion: 'travel/china/china' },
  { region: 'europe', label: '中西歐', code: 'L-01', lion: 'travel/middleeurope-westerneurope/index' },
  { region: 'europe', label: '東歐', code: 'L-02', lion: 'travel/easterneurope-russia/index' },
  { region: 'europe', label: '南歐', code: 'L-04', lion: 'travel/southerneurope-northerneurope/index' },
  { region: 'europe', label: '北歐', code: 'L-03', lion: 'travel/southerneurope-northerneurope/index' },
  { region: 'america', label: '美洲', code: 'I', lion: 'travel/us/usa' },
  { region: 'oceania', label: '紐西蘭・澳洲', code: 'K', lion: 'travel/australia/index' },
  { region: 'islands', label: '關島・帛琉・馬爾地夫', code: 'J', lion: 'travel/pacificislands/index' },
  { region: 'mideast', label: '中東・南亞・非洲', code: 'M', lion: 'travel/middleeast/middleeast' },
  { region: 'other', label: '郵輪', code: 'N', lion: 'cruise/cruise' },
]

export const partnerRegions = [...new Set(areas.map((a) => a.region))]

/** Main departure cities Cola offers. 桃園 is listed there under 台北. */
export const partnerCities = ['桃園', '台中', '高雄']
const colaCities = [
  '基隆', '宜蘭', '台北', '松山', '桃園', '中壢', '新竹', '苗栗', '台中', '彰化',
  '南投', '雲林', '嘉義', '台南', '高雄', '屏東', '花蓮', '台東',
]

/** Accepts only web links; staff may leave out https://. */
export const externalUrl = (value?: string): string | undefined => {
  const text = value?.trim()
  if (!text) return undefined
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`)
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.') ? url.href : undefined
  } catch {
    return undefined
  }
}

export const getPartnerSites = (settings: Pick<SiteSettings, 'partnerSites'>): PartnerSite[] =>
  (settings.partnerSites ?? []).flatMap((site): PartnerSite[] => {
    const href = externalUrl(site.url)
    const label = site.label?.trim()
    if (!href || !label) return []
    const url = new URL(href)
    const linkParams = /[?&;]LinkParams=(\w+)/i.exec(url.search)?.[1]
    if (url.hostname.endsWith('.agenttour.com.tw') && linkParams)
      return [{ label, kind: 'cola', origin: `https://${url.host}`, linkParams }]
    if (url.hostname.endsWith('.tourcenter.com.tw')) return [{ label, kind: 'lion', origin: `https://${url.host}` }]
    return [{ label, kind: 'other', url: href }]
  })

type Conditions = Pick<TourQuery, 'type' | 'region' | 'city' | 'from' | 'to' | 'guaranteed'> & {
  /** The chosen destination, if any. */
  place?: { name: string; region: string; partnerArea?: string }
}

/** Conditions Cola can take over, in words. */
export const carriedConditions = (q: Conditions, today: string): string[] => {
  const { from, to } = dates(q, today)
  const show = (d: string) => d.replaceAll('-', '/')
  return [
    q.city && colaCities.includes(q.city) && `${q.city}出發`,
    from && to ? `${show(from)}–${show(to)}` : from ? `${show(from)} 以後` : to && `${show(to)} 以前`,
    q.guaranteed && '保證出團',
  ].filter((v): v is string => Boolean(v))
}

const dates = (q: Conditions, today: string) => ({
  from: q.from && q.from > today ? q.from : undefined,
  to: q.to && q.to >= today ? q.to : undefined,
})

const colaHref = (site: Extract<PartnerSite, { kind: 'cola' }>, code: string, q: Conditions, today: string) => {
  const { from, to } = dates(q, today)
  const params = new URLSearchParams({ WebArea: 'D10T2', BizType: 'Tour', RegionCode: code })
  if (q.type === 'group') params.set('TourType', 'Tour')
  if (q.type === 'fit') params.set('TourType', 'Package')
  if (q.city && colaCities.includes(q.city)) params.set('DepartureCity', q.city)
  if (from) params.set('StartTourDate', from.replaceAll('-', '/'))
  if (to) params.set('EndTourDate', to.replaceAll('-', '/'))
  if (q.guaranteed) params.set('GuaranteeMark', 'True')
  params.set('LinkParams', site.linkParams)
  return `${site.origin}/Index.aspx?${params}`
}

/** Links into a sub-site for the current search: one per matching area, or everything when no area is chosen. */
export function partnerLinks(site: PartnerSite, q: Conditions, today: string): PartnerLink[] {
  const area = q.place?.partnerArea
  const region = q.place?.region ?? q.region
  if (region && !partnerRegions.includes(region)) return []
  if (site.kind === 'other') return [{ label: '前往查看', href: site.url }]

  const exact = area ? (areas.find((a) => a.code === area) ?? areas.find((a) => a.code === area.split('-')[0])) : undefined
  const list = exact ? [exact] : areas.filter((a) => !region || a.region === region)
  const links = list.flatMap((a): PartnerLink[] => {
    if (site.kind === 'lion') return a.lion ? [{ label: a.label, href: `${site.origin}/category/zh-tw/${a.lion}` }] : []
    // A destination of our own can be more precise than the area it belongs to.
    if (exact && area && q.place) return [{ label: q.place.name, href: colaHref(site, area, q, today) }]
    return a.code ? [{ label: a.label, href: colaHref(site, a.code, q, today) }] : []
  })
  if (region) return links
  const everything = site.kind === 'lion' ? `${site.origin}/category/zh-tw/index` : colaHref(site, '0', q, today)
  return [{ label: '全部地區', href: everything }, ...links]
}

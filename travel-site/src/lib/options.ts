/** Shared option lists, used by both the CMS schema and the public site. */

export const tourTypes = [
  { label: '團體旅遊', value: 'group' },
  { label: '客製包團', value: 'custom' },
  { label: '精選合作行程', value: 'partner' },
  { label: '自由行', value: 'fit' },
] as const
export type TourType = (typeof tourTypes)[number]['value']

export const regions = [
  { label: '台灣', value: 'taiwan' },
  { label: '日本', value: 'japan' },
  { label: '韓國', value: 'korea' },
  { label: '東南亞', value: 'sea' },
  { label: '港澳大陸', value: 'china' },
  { label: '歐洲', value: 'europe' },
  { label: '美洲', value: 'america' },
  { label: '紐澳', value: 'oceania' },
  { label: '海島度假', value: 'islands' },
  { label: '中東・南亞・非洲', value: 'mideast' },
  { label: '其他', value: 'other' },
] as const

/** Parts of Taiwan, used by the 國內旅遊 page. */
export const taiwanAreas = [
  { label: '北部', value: 'north' },
  { label: '中部', value: 'central' },
  { label: '南部', value: 'south' },
  { label: '東部', value: 'east' },
  { label: '離島', value: 'offshore' },
] as const

export const departureStatuses = [
  { label: '報名中', value: 'open' },
  { label: '保證出團', value: 'guaranteed' },
  { label: '候補', value: 'waitlist' },
  { label: '額滿', value: 'full' },
  { label: '取消', value: 'cancelled' },
] as const
export type DepartureStatus = (typeof departureStatuses)[number]['value']

export const inquiryTypes = [
  { label: '行程報名／詢問', value: 'tour' },
  { label: '客製包團／企業旅遊', value: 'custom' },
  { label: '一般聯絡', value: 'contact' },
] as const

export const inquiryStatuses = [
  { label: '新進', value: 'new' },
  { label: '已聯繫', value: 'contacted' },
  { label: '已報價', value: 'quoted' },
  { label: '成交', value: 'won' },
  { label: '未成交', value: 'lost' },
] as const

export const labelOf = <T extends ReadonlyArray<{ label: string; value: string }>>(
  list: T,
  value: string | null | undefined,
): string => list.find((item) => item.value === value)?.label ?? ''

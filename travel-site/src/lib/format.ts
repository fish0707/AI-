const weekdays = ['日', '一', '二', '三', '四', '五', '六']

/** Dates are stored as UTC midnight of the chosen day; render them in Taiwan time. */
const toTaipei = (value: string): Date => new Date(new Date(value).getTime() + 8 * 3600 * 1000)

export const formatDate = (value?: string | null, withWeekday = false): string => {
  if (!value) return ''
  const d = toTaipei(value)
  const text = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`
  return withWeekday ? `${text}（${weekdays[d.getUTCDay()]}）` : text
}

export const isoDay = (value?: string | null): string => (value ? toTaipei(value).toISOString().slice(0, 10) : '')

export const formatPrice = (value?: number | null): string =>
  typeof value === 'number' ? `NT$${value.toLocaleString('en-US')}` : ''

export const todayIso = (): string => toTaipei(new Date().toISOString()).toISOString().slice(0, 10)

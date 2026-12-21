const weekdays = ['日', '一', '二', '三', '四', '五', '六']

/** Dates are stored as YYYY-MM-DD (Taiwan calendar days). */
const parts = (value: string) => value.slice(0, 10).split('-').map(Number)

export const formatDate = (value?: string | null, withWeekday = false): string => {
  if (!value) return ''
  const [y, m, d] = parts(value)
  const text = `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`
  return withWeekday ? `${text}（${weekdays[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}）` : text
}

export const formatPrice = (value?: number | null): string =>
  typeof value === 'number' ? `NT$${value.toLocaleString('en-US')}` : ''

/** Today's date in Taiwan as YYYY-MM-DD. */
export const todayIso = (): string => new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)

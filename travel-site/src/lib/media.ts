/** Builds an absolute URL for images in structured data and Open Graph tags. */
export const absoluteUrl = (value?: string | null): string | undefined => {
  if (!value) return undefined
  if (/^https?:\/\//.test(value)) return value
  return `${process.env.NEXT_PUBLIC_SITE_URL ?? ''}${value}`
}

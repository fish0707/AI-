import type { Media } from '@/payload-types'
import { asMedia } from '@/lib/media'

type Props = {
  media: unknown
  fallbackLabel?: string
  className?: string
  priority?: boolean
  sizes?: string
}

/**
 * Plain <img> on purpose: Next's image optimizer is not available on Workers without
 * extra setup. Without an uploaded image a branded placeholder keeps layouts intact.
 */
export function MediaImage({ media, fallbackLabel, className, priority }: Props) {
  const m: Media | null = asMedia(media)
  if (!m?.url || m.mimeType === 'application/pdf') {
    return (
      <div className={`img-fallback ${className ?? ''}`} role="img" aria-label={fallbackLabel ?? ''}>
        <span>{fallbackLabel}</span>
      </div>
    )
  }
  return (
    <img
      className={className}
      src={m.url}
      alt={m.alt ?? ''}
      width={m.width ?? undefined}
      height={m.height ?? undefined}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
    />
  )
}

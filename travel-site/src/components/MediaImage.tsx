type Props = {
  src?: string | null
  alt?: string
  fallbackLabel?: string
  className?: string
  priority?: boolean
}

/** Plain <img> (the site is a static export). Without an image a branded placeholder keeps layouts intact. */
export function MediaImage({ src, alt, fallbackLabel, className, priority }: Props) {
  if (!src) {
    return (
      <div className={`img-fallback ${className ?? ''}`} role="img" aria-label={fallbackLabel ?? ''}>
        <span>{fallbackLabel}</span>
      </div>
    )
  }
  return (
    <img
      className={className}
      src={src}
      alt={alt ?? fallbackLabel ?? ''}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : undefined}
      decoding="async"
    />
  )
}

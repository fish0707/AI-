'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * Scroll-snap carousel that advances every few seconds. Works without JavaScript
 * (slides can be swiped); pauses while hovered or focused, and when the user prefers reduced motion.
 */
export function HeroCarousel({ children, count }: { children: ReactNode; count: number }) {
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const paused = useRef(false)

  const goTo = (i: number) => {
    const el = track.current
    if (!el) return
    el.scrollTo({ left: el.clientWidth * i, behavior: 'smooth' })
  }

  useEffect(() => {
    const el = track.current
    if (!el) return
    const onScroll = () => setIndex(Math.round(el.scrollLeft / Math.max(el.clientWidth, 1)))
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (count < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      if (!paused.current && document.visibilityState === 'visible') goTo((index + 1) % count)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [index, count])

  return (
    <div
      className="hero-carousel"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      onFocus={() => (paused.current = true)}
      onBlur={() => (paused.current = false)}
    >
      <div className="hero-slides" ref={track} aria-roledescription="carousel">
        {children}
      </div>
      {count > 1 && (
        <div className="hero-dots container">
          {Array.from({ length: count }, (_, i) => (
            <button
              key={i}
              type="button"
              className={i === index ? 'active' : ''}
              aria-label={`第 ${i + 1} 張`}
              aria-current={i === index}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

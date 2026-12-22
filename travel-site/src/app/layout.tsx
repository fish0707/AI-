import type { Metadata, Viewport } from 'next'
import React from 'react'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { getPages, getSettings } from '@/lib/content'
import './styles.css'

export function generateMetadata(): Metadata {
  const settings = getSettings()
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  return {
    metadataBase: siteUrl ? new URL(siteUrl) : undefined,
    title: {
      default: settings.tagline ? `${settings.brandName}｜${settings.tagline}` : settings.brandName,
      template: `%s｜${settings.brandName}`,
    },
    description: settings.defaultDescription ?? undefined,
    openGraph: { siteName: settings.brandName, locale: 'zh_TW', type: 'website' },
  }
}

export function generateViewport(): Viewport {
  return { themeColor: hex(getSettings().primaryColor) ?? '#1f3a5f', width: 'device-width', initialScale: 1 }
}

const hex = (v?: string | null) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)

/** Mixes a #rrggbb colour toward black (amount < 0) or white (amount > 0). */
const mix = (v: string, amount: number) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const c = parseInt(v.slice(i, i + 2), 16)
      const out = amount < 0 ? c * (1 + amount) : c + (255 - c) * amount
      return Math.round(out).toString(16).padStart(2, '0')
    })
    .join('')

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = getSettings()
  const pages = getPages().filter((p) => p.showInFooter)
  const primary = hex(settings.primaryColor)
  const accent = hex(settings.accentColor)
  // Brand colours come from 公司與網站設定 in the CMS and are validated as hex before use.
  const brandStyle = {
    ...(primary && { '--c-primary': primary, '--c-primary-dark': mix(primary, -0.18), '--c-primary-soft': mix(primary, 0.88) }),
    ...(accent && { '--c-accent': accent, '--c-accent-dark': mix(accent, -0.15) }),
  } as React.CSSProperties

  return (
    <html lang="zh-Hant-TW" style={brandStyle}>
      <body>
        <a className="skip-link" href="#main">
          跳到主要內容
        </a>
        <Header settings={settings} />
        <main id="main">{children}</main>
        <Footer settings={settings} pages={pages} />
        {settings.lineUrl && (
          <a className="line-float" href={settings.lineUrl} target="_blank" rel="noopener noreferrer" aria-label="LINE 線上諮詢">
            LINE
          </a>
        )}
        {!settings.lineUrl && settings.messengerUrl && (
          <a className="line-float messenger-float" href={settings.messengerUrl} target="_blank" rel="noopener noreferrer" aria-label="Messenger 線上諮詢">
            <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="currentColor">
              <path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.19 5.44 3.14 7.17.16.14.26.35.27.57l.05 1.78a.8.8 0 0 0 1.12.71l1.98-.87c.17-.08.36-.09.53-.04.91.25 1.88.38 2.91.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2Zm6 7.46-2.94 4.66a1.5 1.5 0 0 1-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.18-.69-.63l2.94-4.66a1.5 1.5 0 0 1 2.17-.4l2.34 1.75a.6.6 0 0 0 .72 0l3.16-2.4c.42-.32.97.18.69.63Z" />
            </svg>
          </a>
        )}
      </body>
    </html>
  )
}

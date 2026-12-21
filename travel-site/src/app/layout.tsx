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
    icons: settings.logo ? { icon: settings.logo } : undefined,
  }
}

export const viewport: Viewport = { themeColor: '#0e5a6b', width: 'device-width', initialScale: 1 }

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
      </body>
    </html>
  )
}

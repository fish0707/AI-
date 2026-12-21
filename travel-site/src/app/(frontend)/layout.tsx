import type { Metadata, Viewport } from 'next'
import React from 'react'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { getFooterPages, getSettings } from '@/lib/data'
import { asMedia } from '@/lib/media'
import './styles.css'

// Content comes from D1 at request time, so pages always reflect what staff saved.
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings()
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  return {
    metadataBase: siteUrl ? new URL(siteUrl) : undefined,
    title: {
      default: settings.tagline ? `${settings.brandName}｜${settings.tagline}` : settings.brandName,
      template: `%s｜${settings.brandName}`,
    },
    description: settings.defaultDescription ?? undefined,
    openGraph: { siteName: settings.brandName, locale: 'zh_TW', type: 'website' },
    icons: asMedia(settings.logo)?.url ? { icon: asMedia(settings.logo)!.url! } : undefined,
  }
}

const hex = (v?: string | null) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)

/** Darkens a #rrggbb colour by mixing it toward black, for hover states. */
const darken = (v: string, amount = 0.18) =>
  '#' +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(v.slice(i, i + 2), 16) * (1 - amount)).toString(16).padStart(2, '0'))
    .join('')

/** Mixes a #rrggbb colour toward white, for soft backgrounds. */
const tint = (v: string, amount = 0.88) =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const c = parseInt(v.slice(i, i + 2), 16)
      return Math.round(c + (255 - c) * amount).toString(16).padStart(2, '0')
    })
    .join('')

export const viewport: Viewport = { themeColor: '#0e5a6b', width: 'device-width', initialScale: 1 }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, pages] = await Promise.all([getSettings(), getFooterPages()])
  const primary = hex(settings.primaryColor)
  const accent = hex(settings.accentColor)
  // Brand colours come from 公司與網站設定 and are validated as hex before use.
  const brandStyle = {
    ...(primary && { '--c-primary': primary, '--c-primary-dark': darken(primary), '--c-primary-soft': tint(primary) }),
    ...(accent && { '--c-accent': accent, '--c-accent-dark': darken(accent, 0.15) }),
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

import Link from 'next/link'
import type { SiteSetting } from '@/payload-types'
import { MediaImage } from './MediaImage'
import { asMedia } from '@/lib/media'

const nav = [
  { href: '/tours?type=group', label: '團體旅遊' },
  { href: '/tours?type=fit', label: '自由行' },
  { href: '/custom', label: '客製包團' },
  { href: '/destinations', label: '目的地' },
  { href: '/articles', label: '旅遊誌' },
  { href: '/inquiry?type=contact', label: '聯絡我們' },
]

export function Header({ settings }: { settings: SiteSetting }) {
  const logo = asMedia(settings.logo)
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label={`${settings.brandName} 首頁`}>
          {logo?.url ? <MediaImage media={logo} className="brand-logo" priority /> : <span className="brand-mark" aria-hidden>✈</span>}
          <span className="brand-name">{settings.brandName}</span>
        </Link>
        <nav className="main-nav" aria-label="主選單">
          {nav.map((item) => (
            <Link key={item.href} href={item.href}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          {settings.phone && (
            <a className="header-phone" href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>
              {settings.phone}
            </a>
          )}
          {settings.lineUrl && (
            <a className="btn btn-line btn-sm" href={settings.lineUrl} target="_blank" rel="noopener noreferrer">
              LINE 諮詢
            </a>
          )}
        </div>
        <details className="mobile-nav">
          <summary aria-label="開啟選單">
            <span />
            <span />
            <span />
          </summary>
          <nav aria-label="行動版選單">
            {nav.map((item) => (
              <Link key={item.href} href={item.href}>
                {item.label}
              </Link>
            ))}
            {settings.phone && <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>電話 {settings.phone}</a>}
          </nav>
        </details>
      </div>
    </header>
  )
}

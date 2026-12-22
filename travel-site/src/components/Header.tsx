import Link from 'next/link'
import type { SiteSettings } from '@/lib/types'

const nav = [
  { href: '/overseas', label: '國外旅遊' },
  { href: '/domestic', label: '國內旅遊' },
  { href: '/tours?type=fit', label: '自由行' },
  { href: '/custom', label: '客製包團' },
  { href: '/destinations', label: '目的地' },
  { href: '/articles', label: '旅遊誌' },
  { href: '/inquiry?type=contact', label: '聯絡我們' },
]

export function Header({ settings }: { settings: SiteSettings }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label={`${settings.brandName} 首頁`}>
          {settings.logo ? (
            <img className="brand-logo" src={settings.logo} alt="" />
          ) : (
            <span className="brand-mark" aria-hidden>
              ✈
            </span>
          )}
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
          {!settings.lineUrl && settings.messengerUrl && (
            <a className="btn btn-messenger btn-sm" href={settings.messengerUrl} target="_blank" rel="noopener noreferrer">
              Messenger 諮詢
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

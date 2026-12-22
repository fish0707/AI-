import Link from 'next/link'
import type { Page, SiteSettings } from '@/lib/types'
import { channelUrl } from '@/lib/video'

export function Footer({
  settings,
  pages,
}: {
  settings: SiteSettings
  pages: Pick<Page, 'title' | 'slug'>[]
}) {
  const year = new Date().getFullYear()
  const legal = [
    settings.licenseNo,
    settings.qualityAssuranceNo,
    settings.taxId && `統一編號 ${settings.taxId}`,
    settings.representative && `代表人 ${settings.representative}`,
    settings.contactPerson && `聯絡人 ${settings.contactPerson}`,
  ].filter(Boolean)

  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <section>
          <h2 className="footer-brand">{settings.brandName}</h2>
          {settings.tagline && <p className="muted">{settings.tagline}</p>}
          <ul className="footer-contact">
            {settings.phone && (
              <li>
                電話 <a href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}>{settings.phone}</a>
              </li>
            )}
            {settings.fax && <li>傳真 {settings.fax}</li>}
            {settings.email && (
              <li>
                Email <a href={`mailto:${settings.email}`}>{settings.email}</a>
              </li>
            )}
            {settings.address && <li>地址 {settings.address}</li>}
            {settings.businessHours && <li>營業時間 {settings.businessHours}</li>}
          </ul>
        </section>
        <section>
          <h2>旅遊服務</h2>
          <ul className="footer-links">
            <li><Link href="/overseas">國外旅遊</Link></li>
            <li><Link href="/domestic">國內旅遊</Link></li>
            <li><Link href="/tours?type=fit">自由行</Link></li>
            <li><Link href="/custom">客製包團・企業旅遊</Link></li>
            <li><Link href="/destinations">熱門目的地</Link></li>
            <li><Link href="/articles">旅遊誌</Link></li>
          </ul>
        </section>
        <section>
          <h2>服務資訊</h2>
          <ul className="footer-links">
            {pages.map((p) => (
              <li key={p.slug}>
                <Link href={`/info/${p.slug}`}>{p.title}</Link>
              </li>
            ))}
            <li><Link href="/inquiry?type=contact">聯絡我們</Link></li>
            <li><Link href="/credits">圖片來源</Link></li>
          </ul>
          <div className="footer-social">
            {settings.lineUrl && <a href={settings.lineUrl} target="_blank" rel="noopener noreferrer">LINE</a>}
            {settings.messengerUrl && <a href={settings.messengerUrl} target="_blank" rel="noopener noreferrer">Messenger</a>}
            {settings.facebookUrl && <a href={settings.facebookUrl} target="_blank" rel="noopener noreferrer">Facebook</a>}
            {settings.instagramUrl && <a href={settings.instagramUrl} target="_blank" rel="noopener noreferrer">Instagram</a>}
            {settings.youtubeUrl && <a href={channelUrl(settings.youtubeUrl)} target="_blank" rel="noopener noreferrer">YouTube</a>}
          </div>
        </section>
      </div>
      <div className="container footer-legal">
        <p>
          <strong>{settings.companyName}</strong>
          {legal.length > 0 && <span>｜{legal.join('｜')}</span>}
        </p>
        {settings.insurance && <p>{settings.insurance}</p>}
        <p>© {year} {settings.companyName} 版權所有</p>
      </div>
    </footer>
  )
}

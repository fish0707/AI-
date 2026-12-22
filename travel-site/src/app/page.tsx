import Link from 'next/link'
import { JsonLd } from '@/components/JsonLd'
import { HeroCarousel } from '@/components/HeroCarousel'
import { MediaImage } from '@/components/MediaImage'
import { SearchBox } from '@/components/SearchBox'
import { TourCard } from '@/components/TourCard'
import { toCard } from '@/lib/cards'
import { getArticles, getDestinations, getHomepage, getSettings, getTours } from '@/lib/content'
import { formatDate } from '@/lib/format'
import { channelUrl } from '@/lib/video'

const defaultPromises = [
  { title: '合法立案・品保會員', text: '交通部觀光署核准立案旅行社，加入品保協會，旅遊消費有保障。' },
  { title: '專人一對一服務', text: '從行程挑選、報名到出發前說明，同一位專員全程協助。' },
  { title: '行程透明不加價', text: '費用包含與不含項目清楚列出，不在當地強迫消費。' },
  { title: '客製包團', text: '家族、公司、社團出遊，依人數、預算與需求量身規劃。' },
]

const defaultCategories = [
  { link: '/tours?type=group', title: '團體旅遊', text: '領隊全程帶領，安心出發' },
  { link: '/tours?type=fit', title: '自由行', text: '機票＋飯店，自己安排步調' },
  { link: '/custom', title: '客製包團', text: '家族・企業・社團量身規劃' },
  { link: '/tours?type=partner', title: '精選合作行程', text: '嚴選優質同業行程' },
]

export default function HomePage() {
  const home = getHomepage()
  const settings = getSettings()
  const destinations = getDestinations()
  const allTours = getTours()

  const picked = (home.featuredTours ?? [])
    .map((slug) => allTours.find((t) => t.slug === slug))
    .filter((t) => t !== undefined)
  const tours = (picked.length > 0 ? picked : allTours.filter((t) => t.featured)).slice(0, 8).map(toCard)
  const articles = getArticles().slice(0, 3)

  const slides = home.slides?.length
    ? home.slides
    : [{ title: settings.tagline || '帶你看見更遠的風景', subtitle: '團體旅遊・自由行・客製包團', image: undefined, link: '/tours' }]
  const promises = home.promises?.length ? home.promises : defaultPromises
  const categories: { link: string; title: string; text?: string; image?: string }[] = home.categories?.length
    ? home.categories
    : defaultCategories

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'TravelAgency',
          name: settings.companyName,
          alternateName: settings.brandName,
          telephone: settings.phone || undefined,
          email: settings.email || undefined,
          address: settings.address || undefined,
          url: process.env.NEXT_PUBLIC_SITE_URL || undefined,
          sameAs: [settings.facebookUrl, settings.instagramUrl, settings.youtubeUrl && channelUrl(settings.youtubeUrl), settings.lineUrl].filter(Boolean),
        }}
      />
      <section className="hero">
        <HeroCarousel count={slides.length}>
          {slides.map((s, i) => (
            <div className="hero-slide" key={i}>
              <MediaImage src={s.image} alt={s.title} className="hero-img" priority={i === 0} />
              <div className="hero-copy container">
                {i === 0 ? <h1>{s.title}</h1> : <h2 className="hero-title">{s.title}</h2>}
                {s.subtitle && <p>{s.subtitle}</p>}
                {s.link && (
                  <Link className="btn btn-accent" href={s.link}>
                    看行程
                  </Link>
                )}
              </div>
            </div>
          ))}
        </HeroCarousel>
        <div className="container hero-search">
          <SearchBox destinations={destinations} />
        </div>
      </section>

      <section className="container section">
        <div className="category-grid">
          {categories.map((c) => (
            <Link key={c.link} href={c.link} className="category-card">
              <MediaImage src={c.image} alt="" />
              <span className="category-text">
                <strong>{c.title}</strong>
                {c.text && <span>{c.text}</span>}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {tours.length > 0 && (
        <section className="container section">
          <div className="section-head">
            <h2>精選行程</h2>
            <Link href="/tours">看全部行程 →</Link>
          </div>
          <div className="tour-grid">
            {tours.map((t) => (
              <TourCard key={t.slug} tour={t} />
            ))}
          </div>
        </section>
      )}

      {destinations.length > 0 && (
        <section className="section section-tint">
          <div className="container">
            <div className="section-head">
              <h2>熱門目的地</h2>
              <Link href="/destinations">全部目的地 →</Link>
            </div>
            <div className="dest-grid">
              {destinations.slice(0, 8).map((d) => (
                <Link key={d.slug} href={`/tours?destination=${d.slug}`} className="dest-card">
                  <MediaImage src={d.heroImage} alt={d.name} fallbackLabel={d.name} />
                  <span className="dest-name">{d.name}</span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {settings.brandStory && (
        <section className="container section brand-story">
          <div className="brand-story-media">
            <MediaImage src={settings.brandImage} alt={settings.brandName} fallbackLabel={settings.brandName} />
          </div>
          <div>
            <p className="eyebrow">關於我們</p>
            <h2>{settings.tagline || settings.brandName}</h2>
            {settings.brandStory
              .split('\n')
              .filter((l) => l.trim())
              .map((l, i) => (
                <p key={i}>{l}</p>
              ))}
            <Link href="/info/about" className="btn btn-outline">
              認識{settings.brandName}
            </Link>
          </div>
        </section>
      )}

      <section className="container section">
        <h2 className="center">為什麼選擇{settings.brandName}</h2>
        <div className="promise-grid">
          {promises.map((p, i) => (
            <div key={i} className="promise">
              <h3>{p.title}</h3>
              {p.text && <p>{p.text}</p>}
            </div>
          ))}
        </div>
      </section>

      <section className="container section">
        <div className={`cta-banner${home.ctaImage ? ' has-image' : ''}`}>
          {home.ctaImage && <MediaImage src={home.ctaImage} alt="" className="cta-bg" />}
          <div>
            <h2>想要一趟專屬的旅程？</h2>
            <p>員工旅遊、家族出遊、畢業旅行、獎勵旅遊，告訴我們人數與預算，專人為您規劃行程與報價。</p>
          </div>
          <Link href="/custom" className="btn btn-accent btn-lg">
            免費規劃報價
          </Link>
        </div>
      </section>

      {articles.length > 0 && (
        <section className="container section">
          <div className="section-head">
            <h2>旅遊誌</h2>
            <Link href="/articles">更多文章 →</Link>
          </div>
          <div className="article-grid">
            {articles.map((a) => (
              <Link key={a.slug} href={`/articles/${a.slug}`} className="article-card">
                <MediaImage src={a.cover} alt={a.title} fallbackLabel={a.title} />
                <div>
                  <time dateTime={a.publishedAt}>{formatDate(a.publishedAt)}</time>
                  <h3>{a.title}</h3>
                  {a.excerpt && <p>{a.excerpt}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  )
}

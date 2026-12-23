import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { HidePastDepartures } from '@/components/HidePastDepartures'
import { JsonLd } from '@/components/JsonLd'
import { MediaImage } from '@/components/MediaImage'
import { StatusBadge } from '@/components/StatusBadge'
import { TourCard } from '@/components/TourCard'
import { toCard } from '@/lib/cards'
import { getDestinations, getSettings, getTour, getTours, upcomingDepartures } from '@/lib/content'
import { formatDate, formatPrice } from '@/lib/format'
import { absoluteUrl } from '@/lib/media'
import { labelOf, tourTypes } from '@/lib/options'
import { externalUrl } from '@/lib/partners'

type Params = Promise<{ slug: string }>

export const dynamicParams = false

export function generateStaticParams() {
  return getTours().map((t) => ({ slug: t.slug }))
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const tour = getTour((await params).slug)
  if (!tour) return {}
  return {
    title: tour.seoTitle || tour.title,
    description: tour.seoDescription || tour.summary || undefined,
    alternates: { canonical: `/tours/${tour.slug}` },
    openGraph: {
      type: 'website',
      title: tour.title,
      description: tour.summary,
      images: tour.heroImage ? [absoluteUrl(tour.heroImage)!] : undefined,
    },
  }
}

const lines = (text?: string) =>
  (text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

export default async function TourPage({ params }: { params: Params }) {
  const tour = getTour((await params).slug)
  if (!tour) notFound()

  const settings = getSettings()
  const departures = upcomingDepartures(tour)
  const destinations = getDestinations().filter((d) => tour.destinations.includes(d.slug))
  const inquiryHref = (date?: string) => `/inquiry?tour=${encodeURIComponent(tour.slug)}${date ? `&date=${date}` : ''}`
  // Our own tours can be adjusted: without fixed dates the main button opens the custom form.
  const customHref = tour.tourType === 'custom' ? `/custom?tour=${encodeURIComponent(tour.slug)}` : null
  const bookingHref = externalUrl(tour.bookingUrl)
  const mainCta = departures.length
    ? { href: '#departures', label: '選擇出發日' }
    : customHref
      ? { href: customHref, label: '我想調整這個行程' }
      : { href: inquiryHref(), label: '我要詢問' }

  const related = getTours()
    .filter((t) => t.slug !== tour.slug && t.destinations.some((d) => tour.destinations.includes(d)))
    .slice(0, 3)
    .map(toCard)

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? ''
  const offerable = departures.filter((d) => d.status !== 'full')
  const place = destinations.map((d) => d.name).join('・')

  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': ['Product', 'TouristTrip'],
          name: tour.title,
          description: tour.summary,
          image: absoluteUrl(tour.heroImage),
          sku: tour.productCode,
          touristType: labelOf(tourTypes, tour.tourType),
          itinerary: {
            '@type': 'ItemList',
            itemListElement: (tour.itinerary ?? []).map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: d.title })),
          },
          provider: { '@type': 'TravelAgency', name: settings.companyName },
          offers: offerable.length
            ? offerable.map((d) => ({
                '@type': 'Offer',
                price: d.price,
                priceCurrency: 'TWD',
                availability: d.status === 'waitlist' ? 'https://schema.org/LimitedAvailability' : 'https://schema.org/InStock',
                availabilityStarts: d.date,
                url: `${siteUrl}/tours/${tour.slug}`,
              }))
            : undefined,
        }}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: '首頁', item: `${siteUrl}/` },
            { '@type': 'ListItem', position: 2, name: '旅遊行程', item: `${siteUrl}/tours` },
            { '@type': 'ListItem', position: 3, name: tour.title },
          ],
        }}
      />
      <HidePastDepartures />

      <div className="container page tour-page">
        <nav className="breadcrumb" aria-label="麵包屑">
          <Link href="/">首頁</Link> / <Link href="/tours">旅遊行程</Link>
          {destinations[0] && (
            <>
              {' '}
              / <Link href={`/tours?destination=${destinations[0].slug}`}>{destinations[0].name}</Link>
            </>
          )}
        </nav>

        <div className="tour-head">
          <div className="tour-hero">
            <MediaImage src={tour.heroImage} alt={tour.title} fallbackLabel={place || tour.title} priority />
          </div>
          <div className="tour-summary-card">
            <p className="tour-tags">
              <span className={`type-chip type-${tour.tourType}`}>{labelOf(tourTypes, tour.tourType)}</span>
              {tour.productCode && <span className="muted">產品編號 {tour.productCode}</span>}
            </p>
            <h1>{tour.title}</h1>
            <dl className="tour-facts">
              <div>
                <dt>天數</dt>
                <dd>
                  {tour.days} 天{tour.nights ? ` ${tour.nights} 夜` : ''}
                </dd>
              </div>
              {tour.departureCity && (
                <div>
                  <dt>出發地</dt>
                  <dd>{tour.departureCity}</dd>
                </div>
              )}
              {tour.airline && (
                <div>
                  <dt>航空</dt>
                  <dd>{tour.airline}</dd>
                </div>
              )}
              {tour.minGroupSize ? (
                <div>
                  <dt>成團人數</dt>
                  <dd>{tour.minGroupSize} 人</dd>
                </div>
              ) : null}
            </dl>
            {tour.summary && <p className="tour-summary">{tour.summary}</p>}
            <div className="tour-price-row">
              {typeof tour.priceFrom === 'number' ? (
                <p className="price price-lg">
                  {formatPrice(tour.priceFrom)}
                  <small> 起／每人</small>
                </p>
              ) : (
                <p className="price price-ask">依人數與需求報價</p>
              )}
              {bookingHref ? (
                <a href={bookingHref} className="btn btn-accent btn-lg" target="_blank" rel="noopener">
                  查看機位與報名
                </a>
              ) : (
                <Link href={mainCta.href} className="btn btn-accent btn-lg">
                  {mainCta.label}
                </Link>
              )}
            </div>
            {bookingHref && (
              <p>
                會另開合作的訂購網站，售價與機位以該網站為準。想先了解？<Link href={inquiryHref()}>我要詢問</Link>
              </p>
            )}
            {customHref && departures.length > 0 && (
              <p>
                日期或內容不合適？<Link href={customHref}>我想調整這個行程</Link>
              </p>
            )}
          </div>
        </div>

        <nav className="tour-tabs" aria-label="行程內容">
          {tour.highlights?.length ? <a href="#highlights">行程特色</a> : null}
          {departures.length ? <a href="#departures">出發日期</a> : null}
          {tour.itinerary?.length ? <a href="#itinerary">每日行程</a> : null}
          <a href="#costs">費用說明</a>
          {tour.notes ? <a href="#notes">注意事項</a> : null}
        </nav>

        {tour.highlights?.length ? (
          <section id="highlights" className="tour-section">
            <h2>行程特色</h2>
            <ul className="highlights">
              {tour.highlights.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {tour.gallery?.length ? (
          <section className="tour-section">
            <div className="gallery">
              {tour.gallery.map((src, i) => (
                <MediaImage key={i} src={src} alt={`${tour.title} 照片 ${i + 1}`} />
              ))}
            </div>
          </section>
        ) : null}

        {departures.length > 0 && (
          <section id="departures" className="tour-section">
            <h2>出發日期與價格</h2>
            <div className="table-wrap">
              <table className="departures">
                <thead>
                  <tr>
                    <th scope="col">出發日</th>
                    <th scope="col">狀態</th>
                    <th scope="col">大人</th>
                    <th scope="col">兒童</th>
                    <th scope="col">單人房差</th>
                    <th scope="col">訂金</th>
                    <th scope="col">可售／團位</th>
                    <th scope="col">
                      <span className="sr-only">報名</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {departures.map((d) => (
                    <tr key={d.date} data-date={d.date}>
                      <th scope="row" data-label="出發日">
                        {formatDate(d.date, true)}
                        {d.note && <small className="dep-note">{d.note}</small>}
                      </th>
                      <td data-label="狀態">
                        <StatusBadge status={d.status} seatsLeft={d.seatsLeft} />
                      </td>
                      <td data-label="大人" className="num strong">
                        {formatPrice(d.price)}
                      </td>
                      <td data-label="兒童" className="num">
                        {formatPrice(d.childPrice) || '—'}
                      </td>
                      <td data-label="單人房差" className="num">
                        {formatPrice(d.singleSupplement) || '—'}
                      </td>
                      <td data-label="訂金" className="num">
                        {formatPrice(d.deposit) || '—'}
                      </td>
                      <td data-label="可售／團位" className="num">
                        {typeof d.seatsLeft === 'number' ? d.seatsLeft : '—'} / {typeof d.seats === 'number' ? d.seats : '—'}
                      </td>
                      <td>
                        {d.status === 'full' ? (
                          <span className="muted">額滿</span>
                        ) : (
                          <Link className="btn btn-primary btn-sm" href={inquiryHref(d.date)}>
                            {d.status === 'waitlist' ? '候補' : '報名'}
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="muted small">價格與機位以專人確認為準。報名後專人會在一個工作天內與您聯繫確認。</p>
          </section>
        )}

        {tour.itinerary?.length ? (
          <section id="itinerary" className="tour-section">
            <h2>每日行程</h2>
            <ol className="itinerary">
              {tour.itinerary.map((day, i) => (
                <li key={i}>
                  <div className="day-badge" aria-hidden>
                    Day<strong>{i + 1}</strong>
                  </div>
                  <div className="day-body">
                    <h3>
                      <span className="sr-only">第 {i + 1} 天：</span>
                      {day.title}
                    </h3>
                    {lines(day.description).map((p, j) => (
                      <p key={j}>{p}</p>
                    ))}
                    {(day.breakfast || day.lunch || day.dinner) && (
                      <p className="day-meta">
                        <span>早餐：{day.breakfast || '敬請自理'}</span>
                        <span>午餐：{day.lunch || '敬請自理'}</span>
                        <span>晚餐：{day.dinner || '敬請自理'}</span>
                      </p>
                    )}
                    {day.hotel && <p className="day-meta">住宿：{day.hotel}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section id="costs" className="tour-section cost-grid">
          <div>
            <h2>費用包含</h2>
            {lines(tour.includes).length ? (
              <ul className="check-list">
                {lines(tour.includes).map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">請洽專人說明。</p>
            )}
          </div>
          <div>
            <h2>費用不含</h2>
            {lines(tour.excludes).length ? (
              <ul className="cross-list">
                {lines(tour.excludes).map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">請洽專人說明。</p>
            )}
          </div>
        </section>

        {tour.notes && (
          <section id="notes" className="tour-section">
            <h2>注意事項</h2>
            <ul className="notes">
              {lines(tour.notes).map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="tour-section tour-docs">
          {tour.pdf && (
            <a className="btn btn-outline" href={tour.pdf} target="_blank" rel="noopener noreferrer">
              下載行程 PDF
            </a>
          )}
          <Link className="btn btn-outline" href="/info/contract">
            旅遊定型化契約
          </Link>
          <Link className="btn btn-outline" href="/info/cancellation">
            取消與退費規定
          </Link>
        </section>

        {related.length > 0 && (
          <section className="tour-section">
            <h2>相關行程</h2>
            <div className="tour-grid">
              {related.map((t) => (
                <TourCard key={t.slug} tour={t} />
              ))}
            </div>
          </section>
        )}
      </div>

      <div className="sticky-cta">
        <div>
          {typeof tour.priceFrom === 'number' ? (
            <span className="price">
              {formatPrice(tour.priceFrom)}
              <small> 起</small>
            </span>
          ) : (
            <span className="price price-ask">洽詢報價</span>
          )}
        </div>
        {bookingHref ? (
          <a href={bookingHref} className="btn btn-accent" target="_blank" rel="noopener">
            查看機位與報名
          </a>
        ) : (
          <Link href={mainCta.href} className="btn btn-accent">
            {mainCta.label}
          </Link>
        )}
      </div>
    </>
  )
}

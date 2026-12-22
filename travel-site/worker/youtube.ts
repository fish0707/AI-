/**
 * Copies the newest videos of the company's YouTube channel into D1.
 *
 * Uses the public RSS feed of the channel, which needs no API key and lists the 15 newest
 * videos. The hourly cron trigger in wrangler.jsonc keeps the copy fresh.
 */
import type { Video } from '../src/lib/video'

type FeedRow = { account: string; account_id: string | null; items: string; attempted_at: string; fetched_at: string | null }

const RETRY_AFTER_MS = 5 * 60 * 1000
const FETCH_TIMEOUT_MS = 8000
const CHANNEL_ID = /UC[\w-]{22}/

const fetchText = async (url: string): Promise<string> => {
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) })
  if (!res.ok) throw new Error(`YouTube responded ${res.status} for ${url}`)
  return res.text()
}

/** Accepts a channel id, a /channel/UC... link, an @handle, or any link to a channel page. */
export async function resolveChannelId(setting: string): Promise<string> {
  const value = setting.trim()
  const direct = value.match(new RegExp(`(?:^|/channel/)(${CHANNEL_ID.source})(?:$|[/?#])`))
  if (direct) return direct[1]

  let path: string
  if (value.startsWith('@')) {
    path = `/${encodeURIComponent(value)}`
  } else {
    const url = new URL(/^https?:\/\//.test(value) ? value : `https://${value}`)
    if (!/^(?:www\.|m\.)?youtube\.com$/.test(url.hostname)) throw new Error(`Not a YouTube channel link: ${value}`)
    path = url.pathname
  }
  const html = await fetchText(`https://www.youtube.com${path}`)
  const found =
    html.match(new RegExp(`<link rel="canonical" href="https://www\\.youtube\\.com/channel/(${CHANNEL_ID.source})"`)) ??
    html.match(new RegExp(`"externalId":"(${CHANNEL_ID.source})"`))
  if (!found) throw new Error(`No channel id found for ${value}`)
  return found[1]
}

const decodeXml = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')

export function parseFeed(xml: string): Video[] {
  const videos: Video[] = []
  for (const [, entry] of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const id = entry.match(/<yt:videoId>([\w-]{11})<\/yt:videoId>/)?.[1]
    const title = entry.match(/<title>([\s\S]*?)<\/title>/)?.[1]
    const published = Date.parse(entry.match(/<published>([^<]+)<\/published>/)?.[1] ?? '')
    if (!id || !title || Number.isNaN(published)) continue
    videos.push({
      id,
      title: decodeXml(title).trim(),
      date: new Date(published + 8 * 3600 * 1000).toISOString().slice(0, 10),
      short: entry.includes(`youtube.com/shorts/${id}`),
    })
  }
  return videos.sort((a, b) => b.date.localeCompare(a.date))
}

const readRow = (db: D1Database, channel: string) =>
  db.prepare(`SELECT * FROM social_feeds WHERE source = 'youtube' AND account = ?`).bind(channel).first<FeedRow>()

/** Fetches the feed and stores it. A failed fetch only records the attempt; the last good copy stays. */
export async function syncYouTube(db: D1Database, channel: string): Promise<void> {
  const now = new Date().toISOString()
  const previous = await readRow(db, channel)
  // Record the attempt first, so many visitors at once cannot each trigger a fetch.
  await db
    .prepare(
      `INSERT INTO social_feeds (source, account, account_id, items, attempted_at, fetched_at)
       VALUES ('youtube', ?1, ?2, ?3, ?4, ?5)
       ON CONFLICT (source) DO UPDATE SET account = ?1, account_id = ?2, items = ?3, attempted_at = ?4, fetched_at = ?5`,
    )
    .bind(channel, previous?.account_id ?? null, previous?.items ?? '[]', now, previous?.fetched_at ?? null)
    .run()
  try {
    const id = previous?.account_id ?? (await resolveChannelId(channel))
    const xml = await fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`)
    if (!xml.includes('<feed')) throw new Error('YouTube returned something other than a feed')
    await db
      .prepare(`UPDATE social_feeds SET account_id = ?, items = ?, fetched_at = ? WHERE source = 'youtube' AND account = ?`)
      .bind(id, JSON.stringify(parseFeed(xml)), now, channel)
      .run()
  } catch (err) {
    console.error('YouTube sync failed', err)
  }
}

export async function getVideos(db: D1Database, channel: string): Promise<Video[]> {
  let row = await readRow(db, channel)
  // Only before the first successful sync (e.g. the channel was just set); afterwards the cron does it.
  if (!row?.fetched_at && (!row || Date.now() - Date.parse(row.attempted_at) > RETRY_AFTER_MS)) {
    await syncYouTube(db, channel)
    row = await readRow(db, channel)
  }
  return row ? (JSON.parse(row.items) as Video[]) : []
}

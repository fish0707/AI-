/** One YouTube video as returned by GET /api/videos. */
export type Video = {
  id: string
  title: string
  /** YYYY-MM-DD, Taiwan time. */
  date: string
  short: boolean
}

/** Staff may enter a full link, a bare @handle or a channel id; turn each into a link. */
export const channelUrl = (setting: string): string => {
  const v = setting.trim()
  if (/^https?:\/\//.test(v)) return v
  if (/^UC[\w-]{22}$/.test(v)) return `https://www.youtube.com/channel/${v}`
  return v.startsWith('@') ? `https://www.youtube.com/${v}` : `https://${v}`
}

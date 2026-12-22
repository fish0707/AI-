'use client'

import { useEffect, useState } from 'react'
import { formatDate } from '@/lib/format'
import type { Video } from '@/lib/video'

const FIRST = 6

function VideoCard({ video }: { video: Video }) {
  const [playing, setPlaying] = useState(false)
  return (
    <article className="video-card">
      <div className="video-frame">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          // The player (and its cookies) only loads once the visitor presses play.
          <button type="button" className="video-play" onClick={() => setPlaying(true)} aria-label={`播放影片：${video.title}`}>
            <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" />
          </button>
        )}
      </div>
      <div>
        <time dateTime={video.date}>
          {formatDate(video.date)}
          {video.short && '・短影片'}
        </time>
        <h3>{video.title}</h3>
      </div>
    </article>
  )
}

/** Newest videos of the company's YouTube channel, kept up to date by the Worker. */
export function VideoSection({ channelUrl }: { channelUrl: string }) {
  const [videos, setVideos] = useState<Video[] | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/videos', { signal: controller.signal })
      .then((res) => (res.ok ? (res.json() as Promise<{ videos: Video[] }>) : { videos: [] as Video[] }))
      .then((data) => setVideos(data.videos))
      .catch(() => {
        if (!controller.signal.aborted) setVideos([])
      })
    return () => controller.abort()
  }, [])

  return (
    <section className="video-section">
      <div className="section-head">
        <h2>最新影片</h2>
        <a href={channelUrl} target="_blank" rel="noopener noreferrer">
          YouTube 頻道 →
        </a>
      </div>
      {videos?.length === 0 ? (
        <p className="muted">最新影片請到我們的 YouTube 頻道觀看。</p>
      ) : (
        <div className="article-grid" aria-busy={videos === null}>
          {videos === null
            ? [0, 1, 2].map((i) => (
                <div key={i} className="video-card" aria-hidden>
                  <div className="video-frame video-loading" />
                  <div>&nbsp;</div>
                </div>
              ))
            : videos.slice(0, showAll ? undefined : FIRST).map((v) => <VideoCard key={v.id} video={v} />)}
        </div>
      )}
      {videos && videos.length > FIRST && !showAll && (
        <p className="video-more">
          <button type="button" className="btn btn-outline" onClick={() => setShowAll(true)}>
            看更多影片
          </button>
        </p>
      )}
    </section>
  )
}

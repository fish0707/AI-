-- Latest posts copied from the company's social accounts (see worker/youtube.ts).
-- One row per source, so the site keeps showing the last good copy if a fetch fails.
CREATE TABLE IF NOT EXISTS social_feeds (
  source TEXT PRIMARY KEY,           -- youtube
  account TEXT NOT NULL,             -- the channel setting this copy belongs to
  account_id TEXT,                   -- resolved channel id (UC...)
  items TEXT NOT NULL DEFAULT '[]',  -- JSON array
  attempted_at TEXT NOT NULL,
  fetched_at TEXT                    -- last successful fetch
);

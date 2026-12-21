-- Inquiries submitted from the public site (see worker/index.ts).
CREATE TABLE IF NOT EXISTS inquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  type TEXT NOT NULL,                -- tour | custom | contact
  status TEXT NOT NULL DEFAULT 'new', -- new | contacted | quoted | won | lost
  tour_slug TEXT,
  tour_title TEXT,
  departure_date TEXT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  line_id TEXT,
  contact_time TEXT,
  adults INTEGER,
  children INTEGER,
  destination TEXT,
  travel_period TEXT,
  days TEXT,
  budget TEXT,
  organization TEXT,
  message TEXT,
  consent_at TEXT NOT NULL,          -- when the visitor accepted the privacy notice
  source_url TEXT,
  ip TEXT,
  user_agent TEXT,
  staff_note TEXT
);

CREATE INDEX IF NOT EXISTS idx_inquiries_ip_created ON inquiries (ip, created_at);
CREATE INDEX IF NOT EXISTS idx_inquiries_created ON inquiries (created_at);

DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE settings (
  id INTEGER PRIMARY KEY,
  cron_id TEXT NOT NULL DEFAULT 'daily-saudi-store-audit',
  patrol_time TEXT NOT NULL DEFAULT '07:30',
  enabled INTEGER NOT NULL DEFAULT 1,
  timezone TEXT NOT NULL DEFAULT 'Asia/Shanghai',
  sheet_url TEXT NOT NULL DEFAULT 'https://docs.google.com/spreadsheets/d/YOUR_SPREADSHEET_ID/edit',
  apply_status TEXT NOT NULL DEFAULT 'idle',
  apply_message TEXT NOT NULL DEFAULT '',
  pending_time TEXT,
  pending_enabled INTEGER,
  next_run_at TEXT,
  last_run_at TEXT,
  last_status TEXT,
  last_synced_at INTEGER,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  run_key TEXT NOT NULL UNIQUE,
  run_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'succeeded',
  trigger_type TEXT NOT NULL DEFAULT 'scheduled',
  started_at TEXT,
  finished_at TEXT,
  duration_min INTEGER,
  noon_range TEXT NOT NULL DEFAULT '',
  amazon_range TEXT NOT NULL DEFAULT '',
  total_products INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  noon_verified INTEGER NOT NULL DEFAULT 0,
  amazon_verified INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  no_link INTEGER NOT NULL DEFAULT 0,
  eol_skipped INTEGER NOT NULL DEFAULT 0,
  writeback_rows INTEGER NOT NULL DEFAULT 0,
  oos_count INTEGER NOT NULL DEFAULT 0,
  oos_detail TEXT NOT NULL DEFAULT '',
  non_platform_sellers TEXT NOT NULL DEFAULT '',
  changes_summary TEXT NOT NULL DEFAULT '',
  summary_text TEXT NOT NULL DEFAULT '',
  noon_msrp INTEGER NOT NULL DEFAULT 0,
  noon_price INTEGER NOT NULL DEFAULT 0,
  noon_note INTEGER NOT NULL DEFAULT 0,
  amazon_msrp INTEGER NOT NULL DEFAULT 0,
  amazon_offer INTEGER NOT NULL DEFAULT 0,
  amazon_buybox INTEGER NOT NULL DEFAULT 0,
  amazon_note INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);


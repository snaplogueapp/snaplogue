-- Snaplogue — D1 / SQLite schema (identical DDL runs on Cloudflare D1 and local node:sqlite)
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  whop_user_id  TEXT,
  license_key   TEXT,
  tier          TEXT,               -- 'starter' | 'shop' | 'agency' | NULL (no access)
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS magic_tokens (
  token      TEXT PRIMARY KEY,
  email      TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used       INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id),
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stores (
  id                   TEXT PRIMARY KEY,
  user_id              TEXT NOT NULL REFERENCES users(id),
  slug                 TEXT UNIQUE NOT NULL,
  name                 TEXT NOT NULL,
  logo_path            TEXT,
  whatsapp             TEXT NOT NULL,          -- international format digits, e.g. 923001234567
  currency             TEXT NOT NULL DEFAULT 'PKR',
  payment_instructions TEXT,                   -- COD / JazzCash / Easypaisa / bank — free text block
  delivery_note        TEXT,
  color                TEXT NOT NULL DEFAULT '#0e7a3d',
  created_at           TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  store_id    TEXT NOT NULL REFERENCES stores(id),
  title       TEXT NOT NULL,
  description TEXT,
  category    TEXT,
  price       REAL,
  images      TEXT NOT NULL DEFAULT '[]',      -- JSON array of storage keys
  status      TEXT NOT NULL DEFAULT 'draft',   -- 'draft' | 'published'
  ai_generated INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS order_taps (
  id            TEXT PRIMARY KEY,
  store_id      TEXT NOT NULL REFERENCES stores(id),
  items         TEXT NOT NULL,                 -- JSON [{title, qty, price}]
  total         REAL NOT NULL,
  customer_name TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS ai_usage (
  user_id TEXT NOT NULL,
  month   TEXT NOT NULL,                       -- 'YYYY-MM'
  count   INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, month)
);
CREATE TABLE IF NOT EXISTS feedback (
  id         TEXT PRIMARY KEY,
  user_id    TEXT REFERENCES users(id),
  email      TEXT,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
-- Backend-architect pass: index the hot lookup paths.
CREATE INDEX IF NOT EXISTS idx_products_store ON products(store_id, status);
CREATE INDEX IF NOT EXISTS idx_taps_store ON order_taps(store_id, created_at);
CREATE INDEX IF NOT EXISTS idx_stores_user ON stores(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

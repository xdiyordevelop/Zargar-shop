-- Zargarlik Zakaz Tizimi — D1 (SQLite) Baza sxemasi
-- Og'irliklar santigrammda (cg, 1 g = 100 cg) saqlanadi, aniqlik yo'qolmasligi uchun.
-- Pullar butun so'mda (INTEGER) saqlanadi.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS gallery_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('uzuk', 'zirak', 'zanjir', 'bilaguzuk', 'kulon', 'toplam', 'boshqa')),
  metal TEXT NOT NULL DEFAULT 'oltin' CHECK (metal IN ('oltin', 'kumush')),
  proba TEXT NOT NULL DEFAULT '585',
  approx_weight_cg INTEGER NOT NULL DEFAULT 0,
  approx_price_uzs INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  is_featured INTEGER NOT NULL DEFAULT 0,
  is_visible INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  phone_digits TEXT NOT NULL,
  telegram_chat_id TEXT,
  telegram_username TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_phone_digits ON customers(phone_digits);
CREATE INDEX IF NOT EXISTS idx_customers_tg_chat_id ON customers(telegram_chat_id);

CREATE TABLE IF NOT EXISTS order_sequence (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_number INTEGER NOT NULL DEFAULT 1000
);

INSERT OR IGNORE INTO order_sequence (id, last_number) VALUES (1, 1000);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_code TEXT NOT NULL UNIQUE,
  track_token TEXT NOT NULL,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  gallery_item_id INTEGER REFERENCES gallery_items(id) ON DELETE SET NULL,
  source TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'bot', 'admin')),
  category TEXT NOT NULL CHECK (category IN ('uzuk', 'zirak', 'zanjir', 'bilaguzuk', 'kulon', 'toplam', 'boshqa')),
  title TEXT NOT NULL,
  metal TEXT NOT NULL DEFAULT 'oltin' CHECK (metal IN ('oltin', 'kumush')),
  proba TEXT NOT NULL DEFAULT '585',
  ring_size TEXT NOT NULL DEFAULT '',
  estimated_weight_cg INTEGER NOT NULL DEFAULT 0,
  final_weight_cg INTEGER NOT NULL DEFAULT 0,
  has_lom INTEGER NOT NULL DEFAULT 0,
  lom_weight_cg INTEGER NOT NULL DEFAULT 0,
  lom_proba TEXT NOT NULL DEFAULT '585',
  ugor_percent INTEGER NOT NULL DEFAULT 8,
  gold_price_per_g_uzs INTEGER NOT NULL DEFAULT 0,
  stone_details TEXT NOT NULL DEFAULT '',
  stone_price_uzs INTEGER NOT NULL DEFAULT 0,
  labor_price_uzs INTEGER NOT NULL DEFAULT 0,
  total_price_uzs INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'kutilmoqda' CHECK (
    status IN ('kutilmoqda', 'tasdiqlandi', 'jarayonda', 'tayyor', 'topshirildi', 'bekor_qilindi')
  ),
  due_date TEXT,
  customer_notes TEXT NOT NULL DEFAULT '',
  admin_notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_due_date ON orders(due_date);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);

CREATE TABLE IF NOT EXISTS order_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  photo_type TEXT NOT NULL DEFAULT 'eskiz' CHECK (photo_type IN ('eskiz', 'tayyor', 'lom')),
  image_url TEXT NOT NULL,
  r2_key TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_order_photos_order_id ON order_photos(order_id);

CREATE TABLE IF NOT EXISTS order_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  amount_uzs INTEGER NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'naqd' CHECK (payment_method IN ('naqd', 'karta', 'otkazma')),
  payment_kind TEXT NOT NULL DEFAULT 'zakalat' CHECK (payment_kind IN ('zakalat', 'tolov')),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_order_payments_order_id ON order_payments(order_id);

CREATE TABLE IF NOT EXISTS bot_sessions (
  chat_id TEXT PRIMARY KEY,
  step TEXT NOT NULL DEFAULT 'idle',
  draft_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

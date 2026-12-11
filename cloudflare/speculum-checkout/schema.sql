CREATE TABLE IF NOT EXISTS speculum_licenses (
  order_id TEXT PRIMARY KEY,
  sku TEXT NOT NULL DEFAULT 'speculum_pro',
  status TEXT NOT NULL DEFAULT 'pending',
  buyer_name TEXT NOT NULL DEFAULT '',
  buyer_email TEXT NOT NULL DEFAULT '',
  payer_email TEXT NOT NULL DEFAULT '',
  amount_usd TEXT NOT NULL DEFAULT '44.99',
  currency TEXT NOT NULL DEFAULT 'USD',
  capture_id TEXT NOT NULL DEFAULT '',
  license_key TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  completed_at TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_speculum_licenses_email ON speculum_licenses(buyer_email);
CREATE INDEX IF NOT EXISTS idx_speculum_licenses_status ON speculum_licenses(status);

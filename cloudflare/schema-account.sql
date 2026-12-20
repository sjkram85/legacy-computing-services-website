-- Legacy Computing Services & Family of Brands — Customer Account Schema
-- Additive & idempotent migration for Cloudflare D1 (`legacy-control-center-db`).
-- Powers `/account/` on legacycomputingservices.com and legacybowlingacademy.com.

CREATE TABLE IF NOT EXISTS customer_auth_codes (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  used_at TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  source_brand TEXT NOT NULL DEFAULT 'lcs'
);

CREATE INDEX IF NOT EXISTS idx_customer_auth_codes_email_created
  ON customer_auth_codes(email, created_at DESC);

CREATE TABLE IF NOT EXISTS product_licenses (
  id TEXT PRIMARY KEY,
  customer_email TEXT NOT NULL,
  product_sku TEXT NOT NULL,
  product_name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT 'Legacy Computing Services',
  tier TEXT NOT NULL DEFAULT '',
  seats INTEGER NOT NULL DEFAULT 1,
  license_key TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
  provider TEXT NOT NULL DEFAULT '',
  provider_ref TEXT NOT NULL DEFAULT '',
  amount_cents INTEGER,
  currency TEXT NOT NULL DEFAULT 'USD',
  download_url TEXT NOT NULL DEFAULT '',
  purchased_at TEXT NOT NULL,
  expires_at TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_product_licenses_email
  ON product_licenses(customer_email);

CREATE INDEX IF NOT EXISTS idx_product_licenses_status
  ON product_licenses(status);

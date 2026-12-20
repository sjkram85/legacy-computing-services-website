# Customer Account Portal (`/account/`) — Setup & Bowling Academy Rollout

One unified backend (`legacy-control-center-api` + D1 `legacy-control-center-db`) powers **`/account/`** on both:

- **`https://legacycomputingservices.com/account/`** (Legacy Computing, Sera, OwnLedger, Speculum Form, Prism)
- **`https://legacybowlingacademy.com/account/`** (Legacy Bowling Academy lessons, requests, receipts, plus the same cross-brand history!)

`/portal/` stays strictly for internal staff (Google Workspace). Customers use passwordless 6-digit email codes on `/account/` with zero passwords to remember.

---

## 1. Apply the D1 Database Migration (One Time)

Run this from the repository root (`legacy-computing-services-website`):

```powershell
npx wrangler d1 execute legacy-control-center-db --remote --file=cloudflare/schema-account.sql
```

This adds two tables idempotently (does not modify existing data):

- `customer_auth_codes` — salted SHA-256 hashes of single-use 6-digit sign-in codes (10-minute expiry, 60s cooldown, max 5 attempts).
- `product_licenses` — unified licenses for **Sera**, **OwnLedger**, **Speculum Form**, **Prism**, etc. (Existing completed rows in `speculum_licenses` are automatically merged on read.)

---

## 2. Configure Email Delivery & Secrets on `legacy-control-center-api`

Customers receive their 6-digit code via **Resend** (simplest) or a Cloudflare Email Sending binding (`SEND_EMAIL`).

Set secrets on the `legacy-control-center-api` Worker:

```powershell
# Required: email delivery (Resend)
npx wrangler secret put RESEND_API_KEY --name legacy-control-center-api

# Optional overrides (defaults: no-reply@legacycomputingservices.com, falls back to SESSION_SECRET)
npx wrangler secret put CUSTOMER_FROM_EMAIL --name legacy-control-center-api
npx wrangler secret put CUSTOMER_SESSION_SECRET --name legacy-control-center-api
```

Then deploy the updated Worker (`cloudflare/src/worker.js` + `cloudflare/src/account.js`) to `legacy-control-center-api`.

> Until `RESEND_API_KEY` (or `SEND_EMAIL`) is set, `/account/` still works in **Preview Sample Account** mode so you can test the entire layout immediately.

---

## 3. Connect Legacy Bowling Academy (`legacybowlingacademy.com`)

You have two zero-duplication options—both use the **exact same D1 database and Worker API**:

1. **Fastest (zero duplicate files):** Add a **"My Account"** link in the `legacybowlingacademy.com` header/footer pointing to:
   ```
   https://legacycomputingservices.com/account/?brand=lba
   ```
   It automatically swaps in the **Legacy Bowling Academy** logo, greeting, back-link, and opens directly on the **Bowling Academy** tab while still letting the customer see their full history across every Legacy brand.

2. **Native `/account/` page on `legacybowlingacademy.com`:** Copy the `account/` folder into the LBA repo, set `<body data-brand="lba">` in `account/index.html`, and update `logoSrc` in `account/config.js` to LBA's local logo path. `https://legacybowlingacademy.com` and `https://www.legacybowlingacademy.com` are already in `ALLOWED_ORIGINS` in `cloudflare/src/worker.js`.

---

## 4. Security Summary

- **No passwords stored** and **no plaintext OTP codes** stored (only salted SHA-256 hashes).
- **Anti-enumeration:** requesting a code returns the same message whether or not an email has records.
- **Session isolation:** customer tokens carry `typ: 'customer'` and are rejected by `/api/portal/*`; employee tokens are rejected by `/api/account/*`.
- **Tab-scoped storage:** the customer session token lives in `sessionStorage` and clears automatically when the browser tab closes.
- **Safe rendering:** `account/account.js` uses DOM builders + `textContent` exclusively (no `innerHTML`).
- **Admin management:** staff admins can list/assign licenses via `GET` / `PUT /api/portal/licenses`.

---

## 5. Automated Webhook Wiring (Already in Code)

1. **Speculum Form (PayPal & Stripe):** `cloudflare/speculum-checkout/src/worker.js` now automatically mirrors every completed order into `product_licenses` (non-fatal if migration hasn't run yet). Redeploy `speculum-form-api` after applying `schema-account.sql`.
2. **Direct Website Stripe Checkout (Sera / OwnLedger):** point a Stripe webhook endpoint at:
   ```
   https://legacy-control-center-api.legacycomputing.workers.dev/api/webhooks/stripe
   ```
   Subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.updated`, and `customer.subscription.deleted`.
   Set these Worker secrets on `legacy-control-center-api`:
   - `STRIPE_WEBHOOK_SECRET` (required)
   - `STRIPE_SECRET_KEY` (recommended for expanding `line_items`)
   - `STRIPE_PRICE_PERSONAL_ANNUAL`, `STRIPE_PRICE_FAMILY_ANNUAL`, `STRIPE_PRICE_SMB_ANNUAL`, `STRIPE_PRICE_OWNLEDGER_PERSONAL`, `STRIPE_PRICE_OWNLEDGER_PRO`
   - `SERA_LICENSE_PRIVATE_KEY_PEM` (optional — enables automatic Ed25519 `SRPER-`/`SRFAM-`/`SRSMB-` key minting inside the Worker!)
3. **Sera Cloud Subscriptions (Supabase → Portal):** `Sera/supabase/functions/stripe-billing-webhook/index.ts` now mirrors subscription updates to `/api/internal/licenses/sync` when these secrets match:
   - Cloudflare Worker (`legacy-control-center-api`): `PORTAL_SYNC_SECRET`
   - Supabase Function secrets: `LEGACY_PORTAL_SYNC_URL=https://legacy-control-center-api.legacycomputing.workers.dev/api/internal/licenses/sync` and `LEGACY_PORTAL_SYNC_SECRET=<same secret>`

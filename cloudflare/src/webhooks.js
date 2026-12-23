/**
 * Automated billing webhook & internal license sync handlers for
 * `legacy-control-center-api`.
 *
 * Writes verified purchases and subscription updates directly into the unified
 * D1 `product_licenses` table powering `/account/` on both
 * legacycomputingservices.com and legacybowlingacademy.com.
 */

import { signSeraLicenseKey } from './seraLicenseSigner.js';

const textEncoder = new TextEncoder();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SIGNATURE_TOLERANCE_SECONDS = 300;

function clip(value, max) {
  const s = value == null ? '' : String(value).trim();
  return s.length > max ? s.slice(0, max) : s;
}

function normalizeEmail(value) {
  return clip(value, 256).toLowerCase();
}

function constantTimeEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyStripeWebhookSignature(rawBody, sigHeader, secret) {
  const rawSig = String(sigHeader || '');
  if (!rawSig || !secret) return false;
  let timestamp = '';
  const signatures = [];
  for (const part of rawSig.split(',')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (key === 't' && !timestamp) timestamp = val;
    else if (key === 'v1' && val) signatures.push(val.toLowerCase());
  }
  const tsNum = Number(timestamp);
  if (!timestamp || !Number.isFinite(tsNum) || !signatures.length) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - tsNum) > SIGNATURE_TOLERANCE_SECONDS) {
    return false;
  }

  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign(
    'HMAC',
    key,
    textEncoder.encode(`${timestamp}.${rawBody}`)
  );
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return signatures.some((cand) => constantTimeEqual(expectedHex, cand));
}

const SKU_CATALOG = {
  sera_personal: {
    sku: 'sera_personal',
    productName: 'Sera Personal',
    brand: 'Sera by Legacy Computing',
    tier: 'Personal · Annual',
    seraTier: 'personal',
    defaultSeats: 1,
    downloadUrl: 'https://legacycomputingservices.com/sera/',
    perpetual: false,
  },
  sera_family: {
    sku: 'sera_family',
    productName: 'Sera Family',
    brand: 'Sera by Legacy Computing',
    tier: 'Family · Up to 5',
    seraTier: 'family',
    defaultSeats: 5,
    downloadUrl: 'https://legacycomputingservices.com/sera/',
    perpetual: false,
  },
  sera_smb: {
    sku: 'sera_smb',
    productName: 'Sera SMB / Business',
    brand: 'Sera by Legacy Computing',
    tier: 'Business · Annual',
    seraTier: 'smb',
    defaultSeats: 5,
    downloadUrl: 'https://legacycomputingservices.com/sera/',
    perpetual: false,
  },
  ownledger_personal: {
    sku: 'ownledger_personal',
    productName: 'OwnLedger Personal',
    brand: 'OwnLedger by Legacy Computing',
    tier: 'Lifetime',
    seraTier: null,
    defaultSeats: 1,
    downloadUrl: 'https://legacycomputingservices.com/ownledger/',
    perpetual: true,
  },
  ownledger_pro: {
    sku: 'ownledger_pro',
    productName: 'OwnLedger Pro',
    brand: 'OwnLedger by Legacy Computing',
    tier: 'Lifetime',
    seraTier: null,
    defaultSeats: 1,
    downloadUrl: 'https://legacycomputingservices.com/ownledger/',
    perpetual: true,
  },
  speculum_pro: {
    sku: 'speculum_pro',
    productName: 'Speculum Form Pro',
    brand: 'Speculum Form by Legacy Computing',
    tier: 'Lifetime',
    seraTier: null,
    defaultSeats: 1,
    downloadUrl: 'https://legacycomputingservices.com/speculum-form/',
    perpetual: true,
  },
};

function mapStripePriceToSku(env, priceId) {
  if (!priceId) return null;
  const trim = (v) => String(v || '').trim();
  if (trim(env.STRIPE_PRICE_PERSONAL_ANNUAL) && priceId === trim(env.STRIPE_PRICE_PERSONAL_ANNUAL)) return 'sera_personal';
  if (trim(env.STRIPE_PRICE_FAMILY_ANNUAL) && priceId === trim(env.STRIPE_PRICE_FAMILY_ANNUAL)) return 'sera_family';
  if (trim(env.STRIPE_PRICE_SMB_ANNUAL) && priceId === trim(env.STRIPE_PRICE_SMB_ANNUAL)) return 'sera_smb';
  if (trim(env.STRIPE_PRICE_OWNLEDGER_PERSONAL) && priceId === trim(env.STRIPE_PRICE_OWNLEDGER_PERSONAL)) return 'ownledger_personal';
  if (trim(env.STRIPE_PRICE_OWNLEDGER_PRO) && priceId === trim(env.STRIPE_PRICE_OWNLEDGER_PRO)) return 'ownledger_pro';
  if (trim(env.STRIPE_PRICE_SPECULUM_PRO) && priceId === trim(env.STRIPE_PRICE_SPECULUM_PRO)) return 'speculum_pro';
  return null;
}

async function resolveStripeCheckoutLineItem(env, session) {
  const embedded = session && session.line_items && session.line_items.data && session.line_items.data[0];
  if (embedded && embedded.price && embedded.price.id) {
    return { priceId: embedded.price.id, quantity: Number(embedded.quantity || 1) };
  }
  const stripeKey = clip(env.STRIPE_SECRET_KEY, 512);
  if (!stripeKey || !session || !session.id) return null;

  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(session.id)}?expand[]=line_items`,
    { headers: { Authorization: `Bearer ${stripeKey}` } }
  );
  if (!res.ok) return null;
  const expanded = await res.json().catch(() => ({}));
  const first = expanded && expanded.line_items && expanded.line_items.data && expanded.line_items.data[0];
  if (!first || !first.price || !first.price.id) return null;
  return { priceId: first.price.id, quantity: Number(first.quantity || 1) };
}

async function upsertProductLicense(db, record) {
  await db.prepare(
    `INSERT INTO product_licenses (
       id, customer_email, product_sku, product_name, brand, tier, seats, license_key,
       status, provider, provider_ref, amount_cents, currency, download_url, purchased_at, expires_at, notes
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       customer_email = excluded.customer_email,
       product_sku = excluded.product_sku,
       product_name = excluded.product_name,
       brand = excluded.brand,
       tier = excluded.tier,
       seats = excluded.seats,
       license_key = CASE WHEN excluded.license_key != '' THEN excluded.license_key ELSE product_licenses.license_key END,
       status = excluded.status,
       amount_cents = COALESCE(excluded.amount_cents, product_licenses.amount_cents),
       expires_at = CASE WHEN excluded.expires_at != '' THEN excluded.expires_at ELSE product_licenses.expires_at END,
       notes = CASE WHEN excluded.notes != '' THEN excluded.notes ELSE product_licenses.notes END`
  ).bind(
    record.id,
    record.customer_email,
    record.product_sku,
    record.product_name,
    record.brand,
    record.tier,
    record.seats,
    record.license_key,
    record.status,
    record.provider,
    record.provider_ref,
    record.amount_cents,
    record.currency,
    record.download_url,
    record.purchased_at,
    record.expires_at,
    record.notes
  ).run();
}

export async function handleUnifiedStripeWebhook(request, env, jsonResponse) {
  const whSecret = clip(env.STRIPE_WEBHOOK_SECRET, 512);
  if (!whSecret) {
    return jsonResponse(request, { ok: false, error: 'Stripe webhook not configured.' }, 503);
  }

  const rawBody = await request.text();
  const valid = await verifyStripeWebhookSignature(
    rawBody,
    request.headers.get('Stripe-Signature'),
    whSecret
  );
  if (!valid) {
    return jsonResponse(request, { ok: false, error: 'Invalid Stripe signature.' }, 400);
  }

  let event = {};
  try {
    event = JSON.parse(rawBody);
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON payload.' }, 400);
  }

  const obj = (event && event.data && event.data.object) || {};
  const eventType = String(event && event.type || '');

  if (eventType === 'checkout.session.completed' || eventType === 'checkout.session.async_payment_succeeded') {
    // Only treat confirmed paid checkouts as eligible for full 365-day offline license keys.
    // Free 14-day trials (`no_payment_required`) must NEVER mint a 365-day unrevocable offline key.
    const paymentStatus = String(obj.payment_status || '');
    const isTrialNoPayment =
      eventType === 'checkout.session.completed' && paymentStatus === 'no_payment_required';
    if (eventType === 'checkout.session.completed' && paymentStatus !== 'paid' && !isTrialNoPayment) {
      return jsonResponse(request, { ok: true, pending: true });
    }

    const email = normalizeEmail(
      (obj.customer_details && obj.customer_details.email) || obj.customer_email
    );
    if (!email || !EMAIL_RE.test(email)) {
      return jsonResponse(request, { ok: true, ignored: true, reason: 'missing_email' });
    }

    // Fail closed: resolve SKU strictly from authoritative Stripe line items (never trust caller metadata).
    const lineItem = await resolveStripeCheckoutLineItem(env, obj);
    if (!lineItem || !lineItem.priceId) {
      return jsonResponse(request, { ok: false, error: 'Unable to resolve Stripe line item.' }, 502);
    }
    const skuKey = mapStripePriceToSku(env, lineItem.priceId);
    if (!skuKey || !SKU_CATALOG[skuKey]) {
      return jsonResponse(request, { ok: true, ignored: true, reason: 'unmapped_sku' });
    }

    const currency = clip(obj.currency, 8).toUpperCase();
    if (!isTrialNoPayment && currency && currency !== 'USD') {
      return jsonResponse(request, { ok: false, error: 'Unexpected checkout currency.' }, 400);
    }

    const spec = SKU_CATALOG[skuKey];
    const providerRef = clip(obj.subscription || obj.id, 128);
    const recordId = `stripe-${providerRef}`;
    const seats =
      skuKey === 'sera_smb'
        ? Math.max(1, Math.min(1000, Math.floor(Number(lineItem.quantity) || spec.defaultSeats)))
        : spec.defaultSeats;

    // Avoid re-minting a new license key on duplicate webhook deliveries.
    const existing = await env.DB.prepare(
      'SELECT license_key, expires_at FROM product_licenses WHERE id = ?'
    ).bind(recordId).first().catch(() => null);

    let licenseKey = (existing && existing.license_key) || '';
    let expiresAt = (existing && existing.expires_at) || '';

    if (isTrialNoPayment) {
      // Track trial status without minting a 365-day offline Ed25519 key.
      if (!expiresAt) {
        expiresAt = new Date(Date.now() + 14 * 86_400_000).toISOString();
      }
    } else if (!licenseKey && spec.seraTier && clip(env.SERA_LICENSE_PRIVATE_KEY_PEM, 4096)) {
      const signed = await signSeraLicenseKey({
        tier: spec.seraTier,
        seats,
        days: spec.perpetual ? 0 : 365,
        allowPerpetual: Boolean(spec.perpetual),
        privateKeyPem: env.SERA_LICENSE_PRIVATE_KEY_PEM,
      });
      licenseKey = signed.licenseKey;
      expiresAt = signed.expiresAt;
    } else if (!expiresAt && !spec.perpetual) {
      expiresAt = new Date(Date.now() + 365 * 86_400_000).toISOString();
    }

    await upsertProductLicense(env.DB, {
      id: recordId,
      customer_email: email,
      product_sku: spec.sku,
      product_name: spec.productName,
      brand: spec.brand,
      tier: spec.tier,
      seats,
      license_key: licenseKey,
      status: isTrialNoPayment ? 'trialing' : 'active',
      provider: 'stripe',
      provider_ref: providerRef,
      amount_cents: Number.isFinite(obj.amount_total) ? Math.round(obj.amount_total) : null,
      currency: currency || 'USD',
      download_url: spec.downloadUrl,
      purchased_at: new Date().toISOString(),
      expires_at: expiresAt,
      notes: '',
    });

    return jsonResponse(request, { ok: true, id: recordId, sku: spec.sku, keyMinted: Boolean(licenseKey) });
  }

  if (
    eventType === 'customer.subscription.updated' ||
    eventType === 'customer.subscription.deleted'
  ) {
    const subId = clip(obj.id, 128);
    if (!subId) {
      return jsonResponse(request, { ok: true, ignored: true });
    }
    const rawStatus = String(obj.status || '');
    const status =
      eventType === 'customer.subscription.deleted' || rawStatus === 'canceled' || rawStatus === 'incomplete_expired'
        ? 'expired'
        : rawStatus === 'active' || rawStatus === 'trialing'
          ? 'active'
          : 'expired';
    const expiresAt =
      typeof obj.current_period_end === 'number'
        ? new Date(obj.current_period_end * 1000).toISOString()
        : '';

    await env.DB.prepare(
      `UPDATE product_licenses
       SET status = ?,
           expires_at = CASE WHEN ? != '' THEN ? ELSE expires_at END
       WHERE provider = 'stripe' AND provider_ref = ?`
    ).bind(status, expiresAt, expiresAt, subId).run();

    return jsonResponse(request, { ok: true, updated: subId, status });
  }

  return jsonResponse(request, { ok: true, ignored: true });
}

export async function handleInternalLicenseSync(request, env, jsonResponse) {
  const expectedSecret = clip(env.PORTAL_SYNC_SECRET, 512);
  if (!expectedSecret) {
    return jsonResponse(request, { ok: false, error: 'Internal sync secret not configured.' }, 503);
  }

  const provided = clip(request.headers.get('X-Internal-Secret'), 512);
  if (!constantTimeEqual(provided, expectedSecret)) {
    return jsonResponse(request, { ok: false, error: 'Unauthorized.' }, 401);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const email = normalizeEmail(body && body.customer_email);
  const providerRef = clip(body && body.provider_ref, 128);
  const skuKey = clip(body && body.product_sku, 80);
  if (!email || !EMAIL_RE.test(email) || !providerRef || !skuKey) {
    return jsonResponse(
      request,
      { ok: false, error: 'customer_email, provider_ref, and product_sku are required.' },
      400
    );
  }

  const spec = SKU_CATALOG[skuKey] || {
    sku: skuKey,
    productName: clip(body.product_name, 160) || skuKey,
    brand: clip(body.brand, 120) || 'Legacy Computing Services',
    tier: clip(body.tier, 64),
    seraTier: null,
    defaultSeats: 1,
    downloadUrl: clip(body.download_url, 500),
    perpetual: false,
  };

  const recordId = clip(body.id, 128) || `sync-${providerRef}`;
  const seats =
    skuKey === 'sera_smb'
      ? Math.max(1, Math.min(1000, Number(body.seats || spec.defaultSeats) || 1))
      : spec.defaultSeats;
  const status = ['active', 'trialing', 'expired', 'revoked'].includes(String(body.status))
    ? String(body.status)
    : 'active';

  // Preserve any existing offline license key, or mint one only for confirmed paid active periods (> 14 days).
  const existing = await env.DB.prepare(
    'SELECT license_key, expires_at FROM product_licenses WHERE id = ?'
  ).bind(recordId).first().catch(() => null);
  let licenseKey = clip(body.license_key, 2048) || (existing && existing.license_key) || '';
  let expiresAt = clip(body.expires_at, 64) || (existing && existing.expires_at) || '';
  const rawExpMs = expiresAt ? Date.parse(expiresAt) : NaN;
  const remainingDays = Number.isFinite(rawExpMs)
    ? Math.floor((rawExpMs - Date.now()) / 86_400_000)
    : null;
  const isLikelyTrial = status === 'trialing' || (remainingDays !== null && remainingDays <= 14);
  if (
    !licenseKey &&
    status === 'active' &&
    !isLikelyTrial &&
    spec.seraTier &&
    clip(env.SERA_LICENSE_PRIVATE_KEY_PEM, 4096)
  ) {
    const mintDays = remainingDays !== null && remainingDays > 0 ? Math.min(365, remainingDays) : 365;
    const signed = await signSeraLicenseKey({
      tier: spec.seraTier,
      seats,
      days: mintDays,
      privateKeyPem: env.SERA_LICENSE_PRIVATE_KEY_PEM,
    });
    licenseKey = signed.licenseKey;
    expiresAt = signed.expiresAt || expiresAt;
  }

  await upsertProductLicense(env.DB, {
    id: recordId,
    customer_email: email,
    product_sku: spec.sku,
    product_name: spec.productName,
    brand: spec.brand,
    tier: spec.tier,
    seats,
    license_key: licenseKey,
    status,
    provider: clip(body.provider, 40) || 'stripe',
    provider_ref: providerRef,
    amount_cents: Number.isFinite(body.amount_cents) ? Math.round(body.amount_cents) : null,
    currency: clip(body.currency, 8).toUpperCase() || 'USD',
    download_url: spec.downloadUrl,
    purchased_at: clip(body.purchased_at, 64) || new Date().toISOString(),
    expires_at: expiresAt,
    notes: '',
  });

  return jsonResponse(request, { ok: true, id: recordId, keyMinted: Boolean(licenseKey) });
}

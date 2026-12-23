import { buildCenturionFinancialRecords } from './centurionFinance.js';
import { signProLicenseKey } from './licenseSigner.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ORDER_ID_RE = /^[A-Za-z0-9_-]{10,128}$/;
const textEncoder = new TextEncoder();

const ALLOWED_ORIGINS = new Set([
  'https://legacycomputingservices.com',
  'https://www.legacycomputingservices.com',
  'https://sjkram85.github.io',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
]);

const CATALOG = {
  speculum_pro: {
    sku: 'speculum_pro',
    name: 'Speculum Form Pro — Lifetime License',
    amount: '59.99',
    currency: 'USD',
  },
};

function clip(value, max) {
  const s = value == null ? '' : String(value).trim();
  return s.length > max ? s.slice(0, max) : s;
}

function getPayPalBaseUrl(env) {
  return env.PAYPAL_ENV === 'sandbox'
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com';
}

function isCheckoutEnabled(env) {
  return Boolean(
    (env.PAYPAL_CLIENT_ID || '').trim() &&
      (env.PAYPAL_CLIENT_SECRET || '').trim() &&
      (env.SF_LICENSE_PRIVATE_KEY_PEM || '').trim()
  );
}

function isStripeEnabled(env) {
  return Boolean(
    (env.STRIPE_SECRET_KEY || '').trim() &&
      (env.SF_LICENSE_PRIVATE_KEY_PEM || '').trim()
  );
}

function stripeFormEncode(obj, prefix = '', out = new URLSearchParams()) {
  if (obj === undefined || obj === null) return out;
  if (Array.isArray(obj)) {
    obj.forEach((val, idx) => {
      stripeFormEncode(val, `${prefix}[${idx}]`, out);
    });
    return out;
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined || v === null) continue;
      stripeFormEncode(v, prefix ? `${prefix}[${k}]` : k, out);
    }
    return out;
  }
  out.append(prefix, String(obj));
  return out;
}

function extractStripePaymentMethodLabel(session) {
  const pi = session && session.payment_intent;
  const pm = pi && typeof pi === 'object' ? pi.payment_method : null;
  if (pm && typeof pm === 'object') {
    if (pm.type === 'card' && pm.card) {
      const wallet = pm.card.wallet && pm.card.wallet.type;
      if (wallet === 'apple_pay') return 'Stripe (Apple Pay)';
      if (wallet === 'google_pay') return 'Stripe (Google Pay)';
      if (wallet === 'link') return 'Stripe (Link)';
      return 'Stripe (Card)';
    }
    if (pm.type === 'link') return 'Stripe (Link)';
    if (pm.type === 'us_bank_account') return 'Stripe (ACH)';
    if (pm.type === 'cashapp') return 'Stripe (Cash App)';
  }
  return 'Stripe';
}

function constantTimeEqualHex(a, b) {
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
  if (Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) return false;

  const signedPayload = `${timestamp}.${rawBody}`;
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, textEncoder.encode(signedPayload));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return signatures.some((cand) => constantTimeEqualHex(expectedHex, cand));
}

async function fetchStripeSessionExpanded(stripeKey, sessionId) {
  const url = `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent.payment_method`;
  const res = await fetch(url, {
    method: 'GET',
    headers: { Authorization: `Bearer ${stripeKey}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data.error && data.error.message) || `Stripe lookup failed (${res.status}).`);
  }
  return data;
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function jsonResponse(request, data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(request),
    },
  });
}

function buildDeepLink(licenseKey) {
  return `speculumform://activate?key=${encodeURIComponent(licenseKey)}`;
}

async function getPayPalAccessToken(env) {
  const baseUrl = getPayPalBaseUrl(env);
  const clientId = (env.PAYPAL_CLIENT_ID || '').trim();
  const clientSecret = (env.PAYPAL_CLIENT_SECRET || '').trim();
  const auth = btoa(`${clientId}:${clientSecret}`);

  const res = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Could not authenticate with PayPal.');
  }
  return data.access_token;
}

async function handleHealth(request, env) {
  await env.DB.prepare('SELECT 1 AS ok').first();
  return jsonResponse(request, {
    ok: true,
    service: 'speculum-form-api',
    checkout_ready: isCheckoutEnabled(env),
    stripe_enabled: isStripeEnabled(env),
    env: env.PAYPAL_ENV === 'sandbox' ? 'sandbox' : 'live',
  });
}

function handleCheckoutConfig(request, env) {
  const enabled = isCheckoutEnabled(env);
  const stripeEnabled = isStripeEnabled(env);
  return jsonResponse(request, {
    ok: true,
    enabled,
    stripe_enabled: stripeEnabled,
    client_id: enabled ? (env.PAYPAL_CLIENT_ID || '').trim() : '',
    env: env.PAYPAL_ENV === 'sandbox' ? 'sandbox' : 'live',
    currency: 'USD',
    product: CATALOG.speculum_pro,
  });
}

async function handleCreateOrder(request, env) {
  const origin = (request.headers.get('Origin') || '').trim();
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(request, { ok: false, error: 'Origin not allowed.' }, 403);
  }

  if (!isCheckoutEnabled(env)) {
    return jsonResponse(
      request,
      { ok: false, error: 'Automated checkout is not enabled yet.' },
      503
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON request.' }, 400);
  }

  const name = clip(body?.name, 200);
  const email = clip(body?.email, 200).toLowerCase();
  const skuKey = clip(body?.sku, 64);
  const item = CATALOG[skuKey] || CATALOG.speculum_pro;

  if (name.length < 2) {
    return jsonResponse(
      request,
      { ok: false, error: 'Please enter your full name.' },
      400
    );
  }
  if (!EMAIL_RE.test(email)) {
    return jsonResponse(
      request,
      { ok: false, error: 'Please enter a valid email address.' },
      400
    );
  }

  const accessToken = await getPayPalAccessToken(env);
  const baseUrl = getPayPalBaseUrl(env);

  const orderRes = await fetch(`${baseUrl}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: item.sku,
          description: item.name,
          custom_id: email.slice(0, 127),
          amount: {
            currency_code: item.currency,
            value: item.amount,
          },
        },
      ],
      application_context: {
        shipping_preference: 'NO_SHIPPING',
        brand_name: 'Speculum Form',
      },
    }),
  });

  const orderData = await orderRes.json().catch(() => ({}));
  if (!orderRes.ok || !orderData.id) {
    console.error(
      JSON.stringify({
        level: 'error',
        step: 'paypal_create_order',
        status: orderRes.status,
        message: orderData?.message || orderData?.name || 'Create order failed',
      })
    );
    return jsonResponse(
      request,
      { ok: false, error: 'Could not start PayPal checkout. Please try again.' },
      502
    );
  }

  await env.DB.prepare(
    `INSERT INTO speculum_licenses
     (order_id, sku, status, buyer_name, buyer_email, amount_usd, currency, created_at)
     VALUES (?, ?, 'pending', ?, ?, ?, ?, ?)
     ON CONFLICT(order_id) DO UPDATE SET
       buyer_name = excluded.buyer_name,
       buyer_email = excluded.buyer_email`
  )
    .bind(
      orderData.id,
      item.sku,
      name,
      email,
      item.amount,
      item.currency,
      new Date().toISOString()
    )
    .run();

  return jsonResponse(request, { ok: true, id: orderData.id });
}

async function fulfillSpeculumOrder(env, {
  orderId,
  sku = CATALOG.speculum_pro.sku,
  buyerName = 'Speculum Form Coach',
  licenseEmail,
  payerEmail = '',
  paidAmountStr = CATALOG.speculum_pro.amount,
  paidCurrency = CATALOG.speculum_pro.currency,
  captureId = '',
  captureData = null,
  provider = 'paypal',
  paymentMethodOverride = '',
  stripeSessionId = '',
  stripePaymentIntentId = '',
}) {
  const existing = await env.DB.prepare(
    `SELECT order_id, sku, status, buyer_name, buyer_email, payer_email, amount_usd, currency, capture_id, license_key
     FROM speculum_licenses
     WHERE order_id = ?`
  )
    .bind(orderId)
    .first();

  if (existing && existing.status === 'completed' && existing.license_key) {
    const invRow = await env.DB.prepare('SELECT number FROM invoices WHERE id = ?')
      .bind(`sf-inv-${orderId}`)
      .first()
      .catch(() => null);
    return {
      alreadyCompleted: true,
      order_id: existing.order_id,
      invoice_number: invRow?.number || '',
      name: existing.buyer_name,
      email: existing.buyer_email || existing.payer_email,
      amount_usd: existing.amount_usd,
      license_key: existing.license_key,
      deep_link: buildDeepLink(existing.license_key),
    };
  }

  const finalEmail = clip(existing?.buyer_email || licenseEmail || payerEmail, 200).toLowerCase();
  const finalName = clip(existing?.buyer_name || buyerName || 'Speculum Form Coach', 200);
  const finalSku = existing?.sku || sku || CATALOG.speculum_pro.sku;

  const licenseKey = await signProLicenseKey({
    email: finalEmail,
    privateKeyPem: env.SF_LICENSE_PRIVATE_KEY_PEM,
  });

  const nowIso = new Date().toISOString();
  const isStripe = provider === 'stripe';

  const acctRow = isStripe
    ? await env.DB.prepare(
        `SELECT id, name
         FROM finance_accounts
         WHERE id = 'acct-stripe' OR LOWER(institution) = 'stripe'
         ORDER BY CASE WHEN id = 'acct-stripe' THEN 0 ELSE 1 END
         LIMIT 1`
      ).first()
    : await env.DB.prepare(
        `SELECT id, name
         FROM finance_accounts
         WHERE id = 'acct-paypal' OR LOWER(institution) = 'paypal'
         ORDER BY CASE WHEN id = 'acct-paypal' THEN 0 ELSE 1 END
         LIMIT 1`
      ).first();

  const financeRecords = buildCenturionFinancialRecords({
    orderId,
    captureId,
    buyerName: finalName,
    licenseEmail: finalEmail,
    payerEmail,
    paidAmountStr,
    productName: (CATALOG[finalSku] || CATALOG.speculum_pro).name,
    captureData,
    nowIso,
    accountId: acctRow?.id || (isStripe ? 'acct-stripe' : 'acct-paypal'),
    accountName: acctRow?.name || (isStripe ? 'Stripe' : 'PayPal Business'),
    provider,
    paymentMethodOverride,
    stripeSessionId,
    stripePaymentIntentId,
  });

  const { invoice: inv, invoiceItem: item, transaction: tx } = financeRecords;

  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO speculum_licenses
       (order_id, sku, status, buyer_name, buyer_email, payer_email, amount_usd, currency, capture_id, license_key, created_at, completed_at)
       VALUES (?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(order_id) DO UPDATE SET
         status = 'completed',
         buyer_name = excluded.buyer_name,
         buyer_email = excluded.buyer_email,
         payer_email = excluded.payer_email,
         amount_usd = excluded.amount_usd,
         currency = excluded.currency,
         capture_id = excluded.capture_id,
         license_key = excluded.license_key,
         completed_at = excluded.completed_at`
    ).bind(
      orderId,
      finalSku,
      finalName,
      finalEmail,
      payerEmail,
      paidAmountStr,
      paidCurrency,
      captureId,
      licenseKey,
      nowIso,
      nowIso
    ),
    env.DB.prepare(
      `INSERT INTO invoices
       (id, number, created, updated, customer, status, issuedOn, dueOn, quoteNumber, tax, notes, brand, paymentLink, sessionId, packageName, customerEmail, paymentMethod, paidOn, payToken, paypalOrderId, paypalCaptureId, paypalPayerEmail, stripeSessionId, stripePaymentIntentId, reminderCount, lastReminderAt, remindersPaused)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         status = 'Paid',
         updated = excluded.updated,
         paidOn = excluded.paidOn,
         paypalCaptureId = excluded.paypalCaptureId,
         paypalPayerEmail = excluded.paypalPayerEmail,
         stripeSessionId = excluded.stripeSessionId,
         stripePaymentIntentId = excluded.stripePaymentIntentId,
         notes = excluded.notes`
    ).bind(
      inv.id,
      inv.number,
      inv.created,
      inv.updated,
      inv.customer,
      inv.status,
      inv.issuedOn,
      inv.dueOn,
      inv.quoteNumber,
      inv.tax,
      inv.notes,
      inv.brand,
      inv.paymentLink,
      inv.sessionId,
      inv.packageName,
      inv.customerEmail,
      inv.paymentMethod,
      inv.paidOn,
      inv.payToken,
      inv.paypalOrderId,
      inv.paypalCaptureId,
      inv.paypalPayerEmail,
      inv.stripeSessionId,
      inv.stripePaymentIntentId,
      inv.reminderCount,
      inv.lastReminderAt,
      inv.remindersPaused
    ),
    env.DB.prepare(
      `INSERT INTO invoice_items
       (id, invoiceId, invoiceNumber, description, qty, unitPrice)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         unitPrice = excluded.unitPrice,
         description = excluded.description`
    ).bind(
      item.id,
      item.invoiceId,
      item.invoiceNumber,
      item.description,
      item.qty,
      item.unitPrice
    ),
    env.DB.prepare(
      `INSERT INTO finance_transactions
       (id, created, updated, date, accountId, accountName, brand, type, payee, category, memo, amount, paymentMethod, status, reference, invoiceId, invoiceNumber, taxDeductible, receipts, externalId)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         updated = excluded.updated,
         amount = excluded.amount,
         status = 'Cleared',
         reference = excluded.reference,
         memo = excluded.memo`
    ).bind(
      tx.id,
      tx.created,
      tx.updated,
      tx.date,
      tx.accountId,
      tx.accountName,
      tx.brand,
      tx.type,
      tx.payee,
      tx.category,
      tx.memo,
      tx.amount,
      tx.paymentMethod,
      tx.status,
      tx.reference,
      tx.invoiceId,
      tx.invoiceNumber,
      tx.taxDeductible,
      tx.receipts,
      tx.externalId
    ),
  ]);

  // Mirror completed license into the unified customer account portal table (non-fatal if migration pending).
  const parsedAmount = Number(paidAmountStr);
  const amountCents = Number.isFinite(parsedAmount) ? Math.round(parsedAmount * 100) : null;
  await env.DB.prepare(
    `INSERT INTO product_licenses
     (id, customer_email, product_sku, product_name, brand, tier, seats, license_key, status, provider, provider_ref, amount_cents, currency, download_url, purchased_at, expires_at, notes)
     VALUES (?, ?, ?, ?, 'Speculum Form by Legacy Computing', 'Lifetime', 1, ?, 'active', ?, ?, ?, ?, 'https://legacycomputingservices.com/speculum-form/', ?, '', '')
     ON CONFLICT(id) DO UPDATE SET
       customer_email = excluded.customer_email,
       license_key = excluded.license_key,
       status = 'active',
       amount_cents = excluded.amount_cents`
  )
    .bind(
      `speculum-${orderId}`,
      finalEmail,
      finalSku,
      (CATALOG[finalSku] || CATALOG.speculum_pro).name,
      licenseKey,
      isStripe ? 'stripe' : 'paypal',
      orderId,
      amountCents,
      paidCurrency || 'USD',
      nowIso
    )
    .run()
    .catch((err) => {
      console.error(JSON.stringify({
        level: 'warn',
        event: 'product_licenses_mirror_skipped',
        orderId,
        message: err && err.message ? err.message : String(err),
      }));
    });

  return {
    alreadyCompleted: false,
    order_id: orderId,
    invoice_number: inv.number,
    name: finalName,
    email: finalEmail,
    amount_usd: paidAmountStr,
    license_key: licenseKey,
    deep_link: buildDeepLink(licenseKey),
  };
}

async function handleStripeCreateSession(request, env) {
  const origin = (request.headers.get('Origin') || '').trim();
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return jsonResponse(request, { ok: false, error: 'Origin not allowed.' }, 403);
  }
  if (!isStripeEnabled(env)) {
    return jsonResponse(request, { ok: false, error: 'Stripe checkout is not enabled yet.' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON request.' }, 400);
  }

  const name = clip(body?.name, 200);
  const email = clip(body?.email, 200).toLowerCase();
  const skuKey = clip(body?.sku, 64);
  const item = CATALOG[skuKey] || CATALOG.speculum_pro;

  if (name.length < 2) {
    return jsonResponse(request, { ok: false, error: 'Please enter your full name.' }, 400);
  }
  if (!EMAIL_RE.test(email)) {
    return jsonResponse(request, { ok: false, error: 'Please enter a valid email address.' }, 400);
  }

  const unitCents = Math.round(Number(item.amount) * 100);
  const stripeKey = (env.STRIPE_SECRET_KEY || '').trim();
  const metadata = {
    product: 'speculum_form',
    sku: item.sku,
    buyerName: name,
    buyerEmail: email,
  };

  const payload = {
    mode: 'payment',
    client_reference_id: email.slice(0, 127),
    customer_email: email,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          unit_amount: unitCents,
          tax_behavior: 'exclusive',
          product_data: {
            name: item.name,
            description: 'Permanent lifetime desktop Pro license (instant Ed25519 unlock key).',
          },
        },
        quantity: 1,
      },
    ],
    automatic_tax: { enabled: true },
    billing_address_collection: 'auto',
    metadata,
    payment_intent_data: {
      statement_descriptor_suffix: 'SPECULUMFORM',
      description: item.name,
      metadata,
    },
    success_url: 'https://legacycomputingservices.com/speculum-form/checkout.html?stripe=success&session_id={CHECKOUT_SESSION_ID}',
    cancel_url: 'https://legacycomputingservices.com/speculum-form/checkout.html?stripe=cancelled',
  };

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: stripeFormEncode(payload).toString(),
  });
  const session = await res.json().catch(() => ({}));
  if (!res.ok || !session.id || !session.url) {
    console.error('Stripe checkout session error:', session && session.error && session.error.message);
    return jsonResponse(request, { ok: false, error: 'Could not start Stripe checkout. Please try again.' }, 502);
  }

  await env.DB.prepare(
    `INSERT INTO speculum_licenses
     (order_id, sku, status, buyer_name, buyer_email, amount_usd, currency, created_at)
     VALUES (?, ?, 'pending', ?, ?, ?, ?, ?)
     ON CONFLICT(order_id) DO UPDATE SET
       buyer_name = excluded.buyer_name,
       buyer_email = excluded.buyer_email`
  )
    .bind(session.id, item.sku, name, email, item.amount, item.currency, new Date().toISOString())
    .run();

  return jsonResponse(request, { ok: true, id: session.id, url: session.url });
}

async function handleStripeConfirmSession(request, env) {
  if (!isStripeEnabled(env)) {
    return jsonResponse(request, { ok: false, error: 'Stripe checkout is not enabled yet.' }, 503);
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON request.' }, 400);
  }

  const sessionId = clip(body?.session_id || body?.sessionId, 128);
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    return jsonResponse(request, { ok: false, error: 'Invalid Stripe session_id.' }, 400);
  }

  const stripeKey = (env.STRIPE_SECRET_KEY || '').trim();
  let session;
  try {
    session = await fetchStripeSessionExpanded(stripeKey, sessionId);
  } catch (err) {
    console.error('Stripe confirm session error:', err && err.message);
    return jsonResponse(request, { ok: false, error: 'Could not verify Stripe payment session. Please try again.' }, 502);
  }

  const meta = session.metadata || {};
  if (meta.product !== 'speculum_form') {
    return jsonResponse(request, { ok: false, error: 'Stripe session does not belong to Speculum Form.' }, 400);
  }
  if (session.payment_status !== 'paid') {
    return jsonResponse(request, { ok: false, error: 'Stripe payment has not settled yet.' }, 402);
  }
  if (String(session.currency || '').toLowerCase() !== 'usd') {
    return jsonResponse(request, { ok: false, error: 'Unexpected payment currency.' }, 400);
  }

  const sku = clip(meta.sku, 64) || CATALOG.speculum_pro.sku;
  const item = CATALOG[sku] || CATALOG.speculum_pro;
  const expectedCents = Math.round(Number(item.amount) * 100);
  const subtotalCents = Number.isFinite(session.amount_subtotal) ? session.amount_subtotal : session.amount_total;
  if (Number.isFinite(subtotalCents) && subtotalCents < expectedCents) {
    return jsonResponse(request, { ok: false, error: 'Paid amount does not match product price.' }, 400);
  }

  const payerEmail = clip(session.customer_details?.email || session.customer_email, 200).toLowerCase();
  const buyerEmail = clip(meta.buyerEmail || payerEmail, 200).toLowerCase();
  if (!buyerEmail || !buyerEmail.includes('@')) {
    return jsonResponse(request, { ok: false, error: 'No buyer email found on Stripe session.' }, 400);
  }

  const buyerName = clip(meta.buyerName || session.customer_details?.name || 'Speculum Form Coach', 200);
  const paymentIntentId = clip(
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || '',
    128
  );
  const paidAmountStr = Number.isFinite(session.amount_total)
    ? (session.amount_total / 100).toFixed(2)
    : item.amount;

  const result = await fulfillSpeculumOrder(env, {
    orderId: session.id,
    sku: item.sku,
    buyerName,
    licenseEmail: buyerEmail,
    payerEmail,
    paidAmountStr,
    paidCurrency: 'USD',
    captureId: paymentIntentId || session.id,
    provider: 'stripe',
    paymentMethodOverride: extractStripePaymentMethodLabel(session),
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
  });

  return jsonResponse(request, {
    ok: true,
    already_captured: result.alreadyCompleted,
    order_id: result.order_id,
    invoice_number: result.invoice_number,
    name: result.name,
    email: result.email,
    amount_usd: result.amount_usd,
    license_key: result.license_key,
    deep_link: result.deep_link,
  });
}

async function handleStripeWebhook(request, env) {
  const whSecret = (env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!whSecret) {
    return jsonResponse(request, { ok: false, error: 'Stripe webhook secret not configured.' }, 503);
  }
  const rawBody = await request.text();
  const sigHeader = request.headers.get('stripe-signature') || '';
  const valid = await verifyStripeWebhookSignature(rawBody, sigHeader, whSecret);
  if (!valid) {
    return jsonResponse(request, { ok: false, error: 'Invalid Stripe webhook signature.' }, 400);
  }

  let event = {};
  try {
    event = JSON.parse(rawBody);
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON payload.' }, 400);
  }

  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') {
    return jsonResponse(request, { ok: true, ignored: true });
  }

  let session = (event.data && event.data.object) || {};
  if (event.type === 'checkout.session.completed' && session.payment_status !== 'paid') {
    return jsonResponse(request, { ok: true, pending: true });
  }
  if (event.type === 'checkout.session.async_payment_succeeded' && session.payment_status !== 'paid') {
    return jsonResponse(request, { ok: true, pending: true });
  }
  const meta = session.metadata || {};
  if (meta.product !== 'speculum_form') {
    return jsonResponse(request, { ok: true, ignored: true });
  }

  const stripeKey = (env.STRIPE_SECRET_KEY || '').trim();
  if (stripeKey && session.id) {
    try {
      session = await fetchStripeSessionExpanded(stripeKey, session.id);
    } catch {
      // Fall back to webhook event object
    }
  }

  if (String(session.currency || '').toLowerCase() !== 'usd') {
    return jsonResponse(request, { ok: false, error: 'Unexpected payment currency.' }, 400);
  }
  const sku = clip(meta.sku, 64) || CATALOG.speculum_pro.sku;
  const item = CATALOG[sku] || CATALOG.speculum_pro;
  const expectedCents = Math.round(Number(item.amount) * 100);
  const subtotalCents = Number.isFinite(session.amount_subtotal) ? session.amount_subtotal : session.amount_total;
  if (Number.isFinite(subtotalCents) && subtotalCents < expectedCents) {
    return jsonResponse(request, { ok: false, error: 'Paid amount does not match product price.' }, 400);
  }
  const payerEmail = clip(session.customer_details?.email || session.customer_email, 200).toLowerCase();
  const buyerEmail = clip(meta.buyerEmail || payerEmail, 200).toLowerCase();
  if (!buyerEmail || !buyerEmail.includes('@')) {
    return jsonResponse(request, { ok: true, ignored: true, reason: 'missing_email' });
  }

  const buyerName = clip(meta.buyerName || session.customer_details?.name || 'Speculum Form Coach', 200);
  const paymentIntentId = clip(
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || '',
    128
  );
  const paidAmountStr = Number.isFinite(session.amount_total)
    ? (session.amount_total / 100).toFixed(2)
    : item.amount;

  await fulfillSpeculumOrder(env, {
    orderId: session.id,
    sku: item.sku,
    buyerName,
    licenseEmail: buyerEmail,
    payerEmail,
    paidAmountStr,
    paidCurrency: 'USD',
    captureId: paymentIntentId || session.id,
    provider: 'stripe',
    paymentMethodOverride: extractStripePaymentMethodLabel(session),
    stripeSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
  });

  return jsonResponse(request, { ok: true, received: true });
}

async function handleCaptureOrder(request, env) {
  if (!isCheckoutEnabled(env)) {
    return jsonResponse(
      request,
      { ok: false, error: 'Automated checkout is not enabled yet.' },
      503
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON request.' }, 400);
  }

  const orderId = clip(body?.order_id, 128);
  const incomingName = clip(body?.name, 200);
  const incomingEmail = clip(body?.email, 200).toLowerCase();

  if (!orderId || !ORDER_ID_RE.test(orderId)) {
    return jsonResponse(request, { ok: false, error: 'Invalid order_id.' }, 400);
  }

  const existing = await env.DB.prepare(
    `SELECT order_id, sku, status, buyer_name, buyer_email, payer_email, amount_usd, currency, capture_id, license_key
     FROM speculum_licenses
     WHERE order_id = ?`
  )
    .bind(orderId)
    .first();

  if (existing && existing.status === 'completed' && existing.license_key) {
    const invRow = await env.DB.prepare(
      'SELECT number FROM invoices WHERE id = ?'
    )
      .bind(`sf-inv-${orderId}`)
      .first()
      .catch(() => null);
    return jsonResponse(request, {
      ok: true,
      already_captured: true,
      order_id: existing.order_id,
      invoice_number: invRow?.number || '',
      name: existing.buyer_name,
      email: existing.buyer_email || existing.payer_email,
      amount_usd: existing.amount_usd,
      license_key: existing.license_key,
      deep_link: buildDeepLink(existing.license_key),
    });
  }

  const accessToken = await getPayPalAccessToken(env);
  const baseUrl = getPayPalBaseUrl(env);

  const captureRes = await fetch(
    `${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    }
  );

  const captureData = await captureRes.json().catch(() => ({}));
  const details = Array.isArray(captureData?.details) ? captureData.details : [];
  if (details.some((d) => d && d.issue === 'INSTRUMENT_DECLINED')) {
    return jsonResponse(
      request,
      {
        ok: false,
        issue: 'INSTRUMENT_DECLINED',
        error:
          'Your card or funding source was declined — please choose another payment method.',
      },
      422
    );
  }

  if (!captureRes.ok || captureData.status !== 'COMPLETED') {
    console.error(
      JSON.stringify({
        level: 'error',
        step: 'paypal_capture_order',
        orderId,
        status: captureRes.status,
        paypalStatus: captureData?.status || null,
        message: captureData?.message || captureData?.name || 'Capture failed',
      })
    );
    return jsonResponse(
      request,
      {
        ok: false,
        error: 'Payment could not be completed. No license was issued.',
      },
      400
    );
  }

  const firstCapture =
    captureData?.purchase_units?.[0]?.payments?.captures?.[0] || null;
  const captureStatus = firstCapture?.status || '';
  const paidAmountNum = Number(firstCapture?.amount?.value || 0);
  const paidCurrency = firstCapture?.amount?.currency_code || '';
  const expectedAmountNum = Number(CATALOG.speculum_pro.amount);

  if (
    captureStatus !== 'COMPLETED' ||
    paidCurrency !== CATALOG.speculum_pro.currency ||
    !Number.isFinite(paidAmountNum) ||
    paidAmountNum < expectedAmountNum - 0.005
  ) {
    return jsonResponse(
      request,
      {
        ok: false,
        error: 'Captured payment amount or status did not match the product price.',
      },
      400
    );
  }

  const payerEmail = clip(captureData?.payer?.email_address, 200).toLowerCase();
  const licenseEmail = clip(
    existing?.buyer_email || incomingEmail || payerEmail,
    200
  ).toLowerCase();

  if (!licenseEmail || !licenseEmail.includes('@')) {
    return jsonResponse(
      request,
      {
        ok: false,
        error: 'Payment succeeded, but no buyer email was available to generate the key.',
      },
      400
    );
  }

  const payerGiven = clip(captureData?.payer?.name?.given_name, 100);
  const payerSurname = clip(captureData?.payer?.name?.surname, 100);
  const payerFullName = `${payerGiven} ${payerSurname}`.trim();
  const buyerName = clip(
    existing?.buyer_name || incomingName || payerFullName || 'Speculum Form Coach',
    200
  );

  const paidAmountStr = String(firstCapture?.amount?.value || CATALOG.speculum_pro.amount);
  const captureId = clip(firstCapture?.id, 128);

  const result = await fulfillSpeculumOrder(env, {
    orderId,
    sku: existing?.sku || CATALOG.speculum_pro.sku,
    buyerName,
    licenseEmail,
    payerEmail,
    paidAmountStr,
    paidCurrency,
    captureId,
    captureData,
    provider: 'paypal',
  });

  return jsonResponse(request, {
    ok: true,
    already_captured: result.alreadyCompleted,
    order_id: result.order_id,
    invoice_number: result.invoice_number,
    name: result.name,
    email: result.email,
    amount_usd: result.amount_usd,
    license_key: result.license_key,
    deep_link: result.deep_link,
  });
}

async function handleLookupOrder(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON request.' }, 400);
  }

  const orderId = clip(body?.order_id, 128);
  const email = clip(body?.email, 200).toLowerCase();

  if (!ORDER_ID_RE.test(orderId) || !EMAIL_RE.test(email)) {
    return jsonResponse(
      request,
      { ok: false, error: 'No completed order found matching that order ID and email.' },
      404
    );
  }

  const row = await env.DB.prepare(
    `SELECT order_id, buyer_name, buyer_email, payer_email, amount_usd, license_key
     FROM speculum_licenses
     WHERE order_id = ?
       AND status = 'completed'
       AND (LOWER(buyer_email) = ? OR LOWER(payer_email) = ?)`
  )
    .bind(orderId, email, email)
    .first();

  if (!row || !row.license_key) {
    return jsonResponse(
      request,
      { ok: false, error: 'No completed order found matching that order ID and email.' },
      404
    );
  }

  return jsonResponse(request, {
    ok: true,
    order_id: row.order_id,
    name: row.buyer_name,
    email: row.buyer_email || row.payer_email,
    amount_usd: row.amount_usd,
    license_key: row.license_key,
    deep_link: buildDeepLink(row.license_key),
  });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (request.method === 'GET' && (path === '/' || path === '/api/health')) {
        return await handleHealth(request, env);
      }
      if (
        request.method === 'GET' &&
        path === '/api/public/speculum/checkout-config'
      ) {
        return handleCheckoutConfig(request, env);
      }
      if (
        request.method === 'POST' &&
        path === '/api/public/speculum/stripe/create-session'
      ) {
        return await handleStripeCreateSession(request, env);
      }
      if (
        request.method === 'POST' &&
        path === '/api/public/speculum/stripe/confirm-session'
      ) {
        return await handleStripeConfirmSession(request, env);
      }
      if (request.method === 'POST' && path === '/api/webhooks/stripe') {
        return await handleStripeWebhook(request, env);
      }
      if (
        request.method === 'POST' &&
        path === '/api/public/speculum/paypal/create-order'
      ) {
        return await handleCreateOrder(request, env);
      }
      if (
        request.method === 'POST' &&
        path === '/api/public/speculum/paypal/capture-order'
      ) {
        return await handleCaptureOrder(request, env);
      }
      if (
        request.method === 'POST' &&
        path === '/api/public/speculum/lookup-order'
      ) {
        return await handleLookupOrder(request, env);
      }

      return jsonResponse(request, { ok: false, error: 'Not found.' }, 404);
    } catch (err) {
      console.error(
        JSON.stringify({
          level: 'error',
          method: request.method,
          path,
          message: err && err.message ? err.message : String(err),
        })
      );
      return jsonResponse(request, { ok: false, error: 'Internal server error.' }, 500);
    }
  },
};

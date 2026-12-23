/**
 * Unified Customer Account API handlers for Legacy Computing Services LLC
 * and its family of brands (Legacy Bowling Academy, Sera, OwnLedger, Speculum Form,
 * Prism Bowling, Legacy Creations).
 *
 * Security model:
 * - Passwordless 6-digit email OTP stored ONLY as a salted SHA-256 hash in D1.
 * - Anti-enumeration on code requests (same response whether email exists or not).
 * - Single-use codes, 10-minute expiry, 60-second resend cooldown, max 5 attempts.
 * - Constant-time hex comparison for hash verification.
 * - Customer session tokens carry `typ: 'customer'` and are strictly isolated from
 *   employee portal tokens.
 * - Every read query is strictly scoped to the verified customer's lowercased email,
 *   and internal staff notes are stripped before returning payloads.
 */

const textEncoder = new TextEncoder();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_RE = /^\d{6}$/;
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const CUSTOMER_SESSION_TTL_SECONDS = 43200; // 12 hours

const BRAND_META = {
  lcs: {
    name: 'Legacy Computing Services',
    fromName: 'Legacy Computing Services',
    portalUrl: 'https://legacycomputingservices.com/account/',
  },
  lba: {
    name: 'Legacy Bowling Academy',
    fromName: 'Legacy Bowling Academy',
    portalUrl: 'https://legacybowlingacademy.com/account/',
  },
  sera: {
    name: 'Sera by Legacy Computing',
    fromName: 'Sera — Legacy Computing Services',
    portalUrl: 'https://legacycomputingservices.com/account/',
  },
  ownledger: {
    name: 'OwnLedger by Legacy Computing',
    fromName: 'OwnLedger — Legacy Computing Services',
    portalUrl: 'https://legacycomputingservices.com/account/',
  },
  speculum: {
    name: 'Speculum Form by Legacy Computing',
    fromName: 'Speculum Form — Legacy Computing Services',
    portalUrl: 'https://legacycomputingservices.com/account/',
  },
};

function clip(value, max) {
  const s = value == null ? '' : String(value).trim();
  return s.length > max ? s.slice(0, max) : s;
}

function normalizeEmail(value) {
  return clip(value, 256).toLowerCase();
}

function normalizeBrand(value) {
  const b = clip(value, 32).toLowerCase();
  return Object.prototype.hasOwnProperty.call(BRAND_META, b) ? b : 'lcs';
}

function bytesToHex(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function constantTimeEqualHex(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function generateSixDigitCode() {
  // Rejection sampling avoids modulo bias across 000000..999999.
  const limit = 4294000000;
  const buf = new Uint32Array(1);
  let num = limit;
  while (num >= limit) {
    crypto.getRandomValues(buf);
    num = buf[0];
  }
  return String(num % 1000000).padStart(6, '0');
}

function generateSaltHex() {
  const buf = new Uint8Array(16);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

async function hashOtp(code, salt, email) {
  const data = textEncoder.encode(`${code}:${salt}:${email}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

function getCustomerSigningSecret(env) {
  // Require a dedicated secret — never fall back to employee portal SESSION_SECRET.
  return clip(env.CUSTOMER_SESSION_SECRET, 1024);
}

function brandKeyFromText(text) {
  const s = String(text || '').toLowerCase();
  if (s.includes('bowling academy') || s.includes('academy') || s.includes('lba')) return 'lba';
  if (s.includes('creation')) return 'creations';
  if (s.includes('sera') || s.includes('ownledger') || s.includes('speculum') || s.includes('prism')) {
    return 'software';
  }
  return 'lcs';
}

function parseMoney(value) {
  if (value === null || value === undefined || value === '') return 0;
  const n = Number(String(value).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function computeDocumentTotal(lines, taxRaw) {
  let subtotal = 0;
  for (const line of lines || []) {
    const qty = line.qty === '' || line.qty == null ? 1 : parseMoney(line.qty);
    const price = parseMoney(line.unitPrice);
    if (price > 0 && qty > 0) subtotal += qty * price;
  }
  const tax = parseMoney(taxRaw);
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    tax: Math.round(tax * 100) / 100,
    total: Math.round((subtotal + tax) * 100) / 100,
  };
}

function safeIsoDate(value) {
  const s = String(value || '').trim();
  if (!s) return '';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toISOString();
}

async function getTableColumns(db, tableName) {
  try {
    const res = await db.prepare(`PRAGMA table_info(${tableName})`).all();
    const cols = new Set();
    for (const row of res.results || []) {
      if (row && row.name) cols.add(String(row.name));
    }
    return cols;
  } catch {
    return new Set();
  }
}

async function sendOtpEmail(env, { to, code, brandKey }) {
  const meta = BRAND_META[brandKey] || BRAND_META.lcs;
  const fromEmail = clip(env.CUSTOMER_FROM_EMAIL, 256) || 'no-reply@legacycomputingservices.com';
  const subject = `Your ${meta.name} sign-in code: ${code}`;
  const textBody = [
    `Hello,`,
    ``,
    `Your one-time sign-in code for ${meta.name} is:`,
    ``,
    `    ${code}`,
    ``,
    `This code expires in 10 minutes and can only be used once.`,
    `If you didn't request this code, you can safely ignore this email.`,
    ``,
    `Manage your account anytime at ${meta.portalUrl}`,
    `— Legacy Computing Services LLC`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family:Inter,system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0B131E;color:#F1F5F9;border-radius:16px;border:1px solid #334155;">
      <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#38BDF8;font-weight:700;">${meta.name}</p>
      <h1 style="margin:0 0 16px;font-size:22px;color:#FFFFFF;">Your one-time sign-in code</h1>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#CBD5E1;">Enter this 6-digit code to open your Legacy account, software licenses, receipts, and history:</p>
      <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:32px;font-weight:700;letter-spacing:0.24em;text-align:center;padding:18px;border-radius:12px;background:#131E2D;border:1px solid #18A2D6;color:#FFFFFF;">${code}</div>
      <p style="margin:20px 0 0;font-size:13px;line-height:1.5;color:#94A3B8;">This code expires in <strong>10 minutes</strong> and works once. If you didn&rsquo;t ask for it, you can ignore this email.</p>
      <hr style="border:none;border-top:1px solid #1E293B;margin:24px 0 16px;" />
      <p style="margin:0;font-size:12px;color:#64748B;">Legacy Computing Services LLC &middot; Bel Air, MD</p>
    </div>
  `.trim();

  // Option 1: Resend HTTPS API (recommended for quick setup)
  const resendKey = clip(env.RESEND_API_KEY, 512);
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: `${meta.fromName} <${fromEmail}>`,
        to: [to],
        subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Resend email delivery failed (${res.status}): ${errText.slice(0, 200)}`);
    }
    return { delivered: true, provider: 'resend' };
  }

  // Option 2: Cloudflare Email Sending binding (if configured)
  if (env.SEND_EMAIL && typeof env.SEND_EMAIL.send === 'function') {
    await env.SEND_EMAIL.send({
      from: { email: fromEmail, name: meta.fromName },
      to: [{ email: to }],
      subject,
      text: textBody,
      html: htmlBody,
    });
    return { delivered: true, provider: 'cloudflare-email' };
  }

  return { delivered: false, provider: 'none' };
}

export async function authenticateCustomerRequest(request, env, verifySessionFn) {
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  const secret = getCustomerSigningSecret(env);
  if (!secret) return null;
  const session = await verifySessionFn(match[1].trim(), secret);
  if (!session || session.typ !== 'customer') return null;
  const email = normalizeEmail(session.email);
  if (!email || !EMAIL_RE.test(email)) return null;
  return { email, brand: normalizeBrand(session.brand) };
}

export async function handleRequestCustomerCode(request, env, jsonResponse) {
  const secret = getCustomerSigningSecret(env);
  if (!secret) {
    return jsonResponse(request, { ok: false, error: 'Account sign-in is not configured yet.' }, 503);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid request body.' }, 400);
  }

  const email = normalizeEmail(body && body.email);
  const brand = normalizeBrand(body && body.brand);
  if (!email || !EMAIL_RE.test(email)) {
    return jsonResponse(request, { ok: false, error: 'Please enter a valid email address.' }, 400);
  }

  const tableCols = await getTableColumns(env.DB, 'customer_auth_codes');
  if (!tableCols.size) {
    return jsonResponse(
      request,
      { ok: false, error: 'Customer account tables are not initialized yet.' },
      503
    );
  }

  const hasEmailProvider = Boolean(
    clip(env.RESEND_API_KEY, 512) || (env.SEND_EMAIL && typeof env.SEND_EMAIL.send === 'function')
  );
  if (!hasEmailProvider) {
    return jsonResponse(
      request,
      {
        ok: false,
        error: 'Email delivery is not configured yet. Try Preview Sample Account below or contact scott@legacycomputingservices.com.',
      },
      503
    );
  }

  // Enforce 60-second resend cooldown and hourly cap (5 codes/hr) per email.
  const latest = await env.DB.prepare(
    'SELECT created_at FROM customer_auth_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1'
  ).bind(email).first();

  if (latest && latest.created_at) {
    const elapsed = Date.now() - Date.parse(String(latest.created_at));
    if (Number.isFinite(elapsed) && elapsed < OTP_COOLDOWN_MS) {
      return jsonResponse(request, {
        ok: true,
        message: 'If an account or history matches that email, we sent a 6-digit sign-in code.',
      });
    }
  }

  const oneHourAgoIso = new Date(Date.now() - 3600 * 1000).toISOString();
  const hourlyCountRow = await env.DB.prepare(
    'SELECT COUNT(*) AS cnt FROM customer_auth_codes WHERE email = ? AND created_at >= ?'
  ).bind(email, oneHourAgoIso).first();
  if (Number((hourlyCountRow && hourlyCountRow.cnt) || 0) >= 5) {
    return jsonResponse(request, {
      ok: true,
      message: 'If an account or history matches that email, we sent a 6-digit sign-in code.',
    });
  }

  const now = new Date();
  const code = generateSixDigitCode();
  const salt = generateSaltHex();
  const codeHash = await hashOtp(code, salt, email);
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS).toISOString();

  await env.DB.prepare(
    `INSERT INTO customer_auth_codes (id, email, code_hash, salt, attempts, expires_at, used_at, created_at, source_brand)
     VALUES (?, ?, ?, ?, 0, ?, '', ?, ?)`
  ).bind(crypto.randomUUID(), email, codeHash, salt, expiresAt, now.toISOString(), brand).run();

  await sendOtpEmail(env, { to: email, code, brandKey: brand });

  return jsonResponse(request, {
    ok: true,
    message: 'If an account or history matches that email, we sent a 6-digit sign-in code.',
  });
}

export async function handleVerifyCustomerCode(request, env, jsonResponse, signSessionFn) {
  const secret = getCustomerSigningSecret(env);
  if (!secret) {
    return jsonResponse(request, { ok: false, error: 'Account sign-in is not configured yet.' }, 503);
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid request body.' }, 400);
  }

  const email = normalizeEmail(body && body.email);
  const code = clip(body && body.code, 12).replace(/\s+/g, '');
  const brand = normalizeBrand(body && body.brand);

  if (!email || !EMAIL_RE.test(email) || !OTP_RE.test(code)) {
    return jsonResponse(request, { ok: false, error: 'Enter your email and the 6-digit code.' }, 400);
  }

  const row = await env.DB.prepare(
    `SELECT id, code_hash, salt, attempts, expires_at, used_at
     FROM customer_auth_codes
     WHERE email = ? AND used_at = ''
     ORDER BY created_at DESC
     LIMIT 1`
  ).bind(email).first();

  if (!row) {
    return jsonResponse(request, { ok: false, error: 'That code is invalid or expired. Request a new one.' }, 401);
  }

  const expiresMs = Date.parse(String(row.expires_at));
  if (!Number.isFinite(expiresMs) || Date.now() > expiresMs) {
    return jsonResponse(request, { ok: false, error: 'That code has expired. Please request a new one.' }, 401);
  }

  // Atomically reserve an attempt slot before verifying to prevent concurrent brute-force races.
  const attemptRes = await env.DB.prepare(
    "UPDATE customer_auth_codes SET attempts = attempts + 1 WHERE id = ? AND used_at = '' AND attempts < ?"
  ).bind(row.id, OTP_MAX_ATTEMPTS).run();
  if (!attemptRes.meta || Number(attemptRes.meta.changes || 0) !== 1) {
    return jsonResponse(request, { ok: false, error: 'Too many attempts. Please request a new code.' }, 429);
  }

  const candidateHash = await hashOtp(code, String(row.salt), email);
  if (!constantTimeEqualHex(candidateHash, String(row.code_hash))) {
    return jsonResponse(request, { ok: false, error: 'That code did not match. Please try again.' }, 401);
  }

  // Atomically redeem the code single-use so concurrent requests cannot mint duplicate sessions.
  const redeemRes = await env.DB.prepare(
    "UPDATE customer_auth_codes SET used_at = ? WHERE id = ? AND used_at = ''"
  ).bind(new Date().toISOString(), row.id).run();
  if (!redeemRes.meta || Number(redeemRes.meta.changes || 0) !== 1) {
    return jsonResponse(request, { ok: false, error: 'That code has already been used. Please request a new one.' }, 401);
  }

  const exp = Date.now() + CUSTOMER_SESSION_TTL_SECONDS * 1000;
  const sessionToken = await signSessionFn({ typ: 'customer', email, brand, exp }, secret);

  return jsonResponse(request, {
    ok: true,
    sessionToken,
    expiresIn: CUSTOMER_SESSION_TTL_SECONDS,
    customer: { email },
  });
}

async function queryCustomerSummary(db, email) {
  const [
    licenseCols,
    speculumCols,
    invoiceCols,
    customersRes,
    studentsRes,
    academyReqRes,
    inquiriesRes,
    proposalsRes,
  ] = await Promise.all([
    getTableColumns(db, 'product_licenses'),
    getTableColumns(db, 'speculum_licenses'),
    getTableColumns(db, 'invoices'),
    db.prepare(
      'SELECT id, name, email, phone, company, town, created FROM customers WHERE lower(email) = ?'
    ).bind(email).all(),
    db.prepare(
      'SELECT id, name, email, phone, ageGroup, guardian, program, coach, status, created, updated FROM academy_students WHERE lower(email) = ?'
    ).bind(email).all(),
    db.prepare(
      'SELECT id, received, form, name, email, ageGroup, program, preferredTimes, goals, message, source, status, sessionId FROM academy_requests WHERE lower(email) = ? ORDER BY received DESC'
    ).bind(email).all(),
    db.prepare(
      'SELECT id, received, name, email, service, budget, details, status, source FROM inquiries WHERE lower(email) = ? ORDER BY received DESC'
    ).bind(email).all(),
    db.prepare(
      'SELECT id, prospectName, business, email, title, status, created, sent, expires, total, docUrl FROM proposals WHERE lower(email) = ? ORDER BY created DESC'
    ).bind(email).all(),
  ]);

  const customers = customersRes.results || [];
  const students = studentsRes.results || [];
  const academyRequests = academyReqRes.results || [];
  const inquiries = inquiriesRes.results || [];
  const proposals = proposalsRes.results || [];

  // Link strictly by verified customer email / verified student IDs — never by unverified display names.
  const studentIds = students.map((s) => s.id).filter(Boolean);
  const customerIds = customers.map((c) => c.id).filter(Boolean);

  // Unified Licenses (`product_licenses` + legacy `speculum_licenses`)
  const licenses = [];
  if (licenseCols.size) {
    const res = await db.prepare(
      `SELECT id, product_sku, product_name, brand, tier, seats, license_key, status,
              provider, provider_ref, amount_cents, currency, download_url, purchased_at, expires_at
       FROM product_licenses
       WHERE lower(customer_email) = ?
       ORDER BY purchased_at DESC`
    ).bind(email).all();
    for (const row of res.results || []) {
      licenses.push({
        id: row.id,
        sku: row.product_sku,
        productName: row.product_name,
        brand: row.brand || 'Legacy Computing Services',
        tier: row.tier || '',
        seats: Number(row.seats || 1),
        licenseKey: row.license_key || '',
        status: row.status || 'active',
        provider: row.provider || '',
        orderRef: row.provider_ref || '',
        amountUsd: row.amount_cents != null ? Number(row.amount_cents) / 100 : null,
        currency: row.currency || 'USD',
        downloadUrl: row.download_url || '',
        purchasedAt: row.purchased_at || '',
        expiresAt: row.expires_at || '',
      });
    }
  }

  if (speculumCols.size) {
    const res = await db.prepare(
      `SELECT order_id, sku, status, amount_usd, currency, license_key, created_at, completed_at
       FROM speculum_licenses
       WHERE (lower(buyer_email) = ? OR lower(payer_email) = ?) AND status = 'completed'
       ORDER BY completed_at DESC, created_at DESC`
    ).bind(email, email).all();
    const existingRefs = new Set(licenses.map((l) => l.orderRef).filter(Boolean));
    for (const row of res.results || []) {
      if (existingRefs.has(row.order_id)) continue;
      licenses.push({
        id: `speculum-${row.order_id}`,
        sku: row.sku || 'speculum_pro',
        productName: 'Speculum Form Pro',
        brand: 'Legacy Computing Services',
        tier: 'Lifetime',
        seats: 1,
        licenseKey: row.license_key || '',
        status: 'active',
        provider: 'paypal',
        orderRef: row.order_id,
        amountUsd: parseMoney(row.amount_usd),
        currency: row.currency || 'USD',
        downloadUrl: 'https://legacycomputingservices.com/speculum-form/',
        purchasedAt: row.completed_at || row.created_at || '',
        expiresAt: '',
      });
    }
  }

  // Academy Sessions matched strictly by verified studentId (no unverified name join).
  let academySessions = [];
  if (studentIds.length) {
    const res = await db.prepare(
      `SELECT id, student, studentId, kind, status, date, start, end, coach, location, program, invoiceId
       FROM academy_sessions
       WHERE studentId IN (${studentIds.map(() => '?').join(', ')})
       ORDER BY date DESC, start DESC`
    ).bind(...studentIds).all();
    academySessions = res.results || [];
  }

  // Tickets & Quotes matched only when verified customerEmail / customerId columns exist (never by name).
  let tickets = [];
  let quotes = [];
  const ticketCols = await getTableColumns(db, 'tickets');
  const quoteCols = await getTableColumns(db, 'quotes');
  if (ticketCols.has('customerEmail')) {
    const tRes = await db.prepare(
      `SELECT id, created, updated, customer, issue, status, priority, openedOn, dueOn
       FROM tickets
       WHERE lower(customerEmail) = ?
       ORDER BY created DESC`
    ).bind(email).all();
    tickets = tRes.results || [];
  } else if (ticketCols.has('customerId') && customerIds.length) {
    const tRes = await db.prepare(
      `SELECT id, created, updated, customer, issue, status, priority, openedOn, dueOn
       FROM tickets
       WHERE customerId IN (${customerIds.map(() => '?').join(', ')})
       ORDER BY created DESC`
    ).bind(...customerIds).all();
    tickets = tRes.results || [];
  }
  if (quoteCols.has('customerEmail')) {
    const qRes = await db.prepare(
      `SELECT id, number, created, customer, status, issuedOn, validUntil, tax
       FROM quotes
       WHERE lower(customerEmail) = ?
       ORDER BY created DESC`
    ).bind(email).all();
    quotes = qRes.results || [];
  } else if (quoteCols.has('customerId') && customerIds.length) {
    const qRes = await db.prepare(
      `SELECT id, number, created, customer, status, issuedOn, validUntil, tax
       FROM quotes
       WHERE customerId IN (${customerIds.map(() => '?').join(', ')})
       ORDER BY created DESC`
    ).bind(...customerIds).all();
    quotes = qRes.results || [];
  }

  // Invoices matched strictly by verified customerEmail (no unverified name join).
  let invoices = [];
  const hasInvoiceEmail = invoiceCols.has('customerEmail');
  if (hasInvoiceEmail) {
    const extraCols = [
      invoiceCols.has('paymentMethod') ? 'paymentMethod' : "'' AS paymentMethod",
      invoiceCols.has('paidOn') ? 'paidOn' : "'' AS paidOn",
    ];
    const invRes = await db.prepare(
      `SELECT id, number, created, customer, status, issuedOn, dueOn, quoteNumber, tax, brand, paymentLink, sessionId, packageName, ${extraCols.join(', ')}
       FROM invoices
       WHERE lower(customerEmail) = ?
       ORDER BY created DESC, issuedOn DESC`
    ).bind(email).all();
    invoices = invRes.results || [];
  }

  // Load line items for matched invoices & quotes
  if (invoices.length) {
    const ids = invoices.map((i) => i.id);
    const itemsRes = await db.prepare(
      `SELECT id, invoiceId, description, qty, unitPrice FROM invoice_items WHERE invoiceId IN (${ids.map(() => '?').join(', ')})`
    ).bind(...ids).all();
    const byId = new Map();
    for (const item of itemsRes.results || []) {
      if (!byId.has(item.invoiceId)) byId.set(item.invoiceId, []);
      byId.get(item.invoiceId).push(item);
    }
    invoices = invoices.map((inv) => {
      const items = byId.get(inv.id) || [];
      const totals = computeDocumentTotal(items, inv.tax);
      return {
        ...inv,
        brandKey: brandKeyFromText(inv.brand || inv.packageName),
        items,
        subtotal: totals.subtotal,
        total: totals.total,
      };
    });
  }

  if (quotes.length) {
    const ids = quotes.map((q) => q.id);
    const itemsRes = await db.prepare(
      `SELECT id, quoteId, description, qty, unitPrice FROM quote_items WHERE quoteId IN (${ids.map(() => '?').join(', ')})`
    ).bind(...ids).all();
    const byId = new Map();
    for (const item of itemsRes.results || []) {
      if (!byId.has(item.quoteId)) byId.set(item.quoteId, []);
      byId.get(item.quoteId).push(item);
    }
    quotes = quotes.map((q) => {
      const items = byId.get(q.id) || [];
      const totals = computeDocumentTotal(items, q.tax);
      return { ...q, items, subtotal: totals.subtotal, total: totals.total };
    });
  }

  // Build unified cross-brand timeline
  const timeline = [];

  for (const lic of licenses) {
    timeline.push({
      id: `lic-${lic.id}`,
      brand: 'software',
      brandLabel: lic.brand || 'Legacy Software',
      type: 'license',
      title: `${lic.productName}${lic.tier ? ` (${lic.tier})` : ''}`,
      summary: lic.status === 'active' ? 'Software license active' : `License status: ${lic.status}`,
      status: lic.status,
      date: safeIsoDate(lic.purchasedAt),
      amountUsd: lic.amountUsd,
    });
  }

  for (const inv of invoices) {
    timeline.push({
      id: `inv-${inv.id}`,
      brand: inv.brandKey,
      brandLabel: inv.brand || 'Legacy Computing Services',
      type: 'invoice',
      title: `Invoice ${inv.number || inv.id}${inv.packageName ? ` — ${inv.packageName}` : ''}`,
      summary: inv.paidOn ? `Paid on ${inv.paidOn}` : inv.dueOn ? `Due ${inv.dueOn}` : 'Billing record',
      status: inv.status,
      date: safeIsoDate(inv.paidOn || inv.issuedOn || inv.created),
      amountUsd: inv.total,
    });
  }

  for (const s of academySessions) {
    timeline.push({
      id: `ses-${s.id}`,
      brand: 'lba',
      brandLabel: 'Legacy Bowling Academy',
      type: 'lesson',
      title: `${s.kind || 'Lesson'}${s.program ? ` — ${s.program}` : ''}`,
      summary: [s.location || 'Forest Hill Lanes', s.coach ? `Coach ${s.coach}` : '', s.start || ''].filter(Boolean).join(' · '),
      status: s.status,
      date: safeIsoDate(s.date ? `${s.date}T${s.start && /^\d{2}:\d{2}/.test(s.start) ? s.start.slice(0, 5) : '12:00'}:00Z` : ''),
      amountUsd: null,
    });
  }

  for (const r of academyRequests) {
    timeline.push({
      id: `areq-${r.id}`,
      brand: 'lba',
      brandLabel: 'Legacy Bowling Academy',
      type: 'request',
      title: r.form === 'booking' ? `Lesson Request${r.program ? ` — ${r.program}` : ''}` : 'Academy Inquiry',
      summary: r.preferredTimes ? `Preferred: ${r.preferredTimes}` : clip(r.message || r.goals, 120),
      status: r.status,
      date: safeIsoDate(r.received),
      amountUsd: null,
    });
  }

  for (const t of tickets) {
    timeline.push({
      id: `tkt-${t.id}`,
      brand: 'lcs',
      brandLabel: 'Legacy Computing Services',
      type: 'ticket',
      title: `Support Ticket: ${clip(t.issue, 80) || 'Service Request'}`,
      summary: t.priority ? `Priority: ${t.priority}` : 'Technical support',
      status: t.status,
      date: safeIsoDate(t.openedOn || t.created),
      amountUsd: null,
    });
  }

  for (const q of quotes) {
    timeline.push({
      id: `qt-${q.id}`,
      brand: 'lcs',
      brandLabel: 'Legacy Computing Services',
      type: 'quote',
      title: `Quote ${q.number || q.id}`,
      summary: q.validUntil ? `Valid until ${q.validUntil}` : 'Estimate',
      status: q.status,
      date: safeIsoDate(q.issuedOn || q.created),
      amountUsd: q.total,
    });
  }

  for (const p of proposals) {
    timeline.push({
      id: `prop-${p.id}`,
      brand: brandKeyFromText(p.business),
      brandLabel: p.business || 'Legacy Computing Services',
      type: 'proposal',
      title: p.title || 'Project Proposal',
      summary: p.expires ? `Expires ${p.expires}` : 'Proposal',
      status: p.status,
      date: safeIsoDate(p.sent || p.created),
      amountUsd: parseMoney(p.total) || null,
    });
  }

  for (const inq of inquiries) {
    timeline.push({
      id: `inq-${inq.id}`,
      brand: 'lcs',
      brandLabel: 'Legacy Computing Services',
      type: 'inquiry',
      title: `Inquiry${inq.service ? `: ${inq.service}` : ''}`,
      summary: clip(inq.details, 120),
      status: inq.status,
      date: safeIsoDate(inq.received),
      amountUsd: null,
    });
  }

  timeline.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const todayStr = new Date().toISOString().slice(0, 10);
  const displayName =
    (customers[0] && customers[0].name) ||
    (students[0] && students[0].name) ||
    (academyRequests[0] && academyRequests[0].name) ||
    (inquiries[0] && inquiries[0].name) ||
    email.split('@')[0];

  const stats = {
    totalLicenses: licenses.length,
    activeLicenses: licenses.filter((l) => l.status === 'active').length,
    totalInvoices: invoices.length,
    openInvoices: invoices.filter((i) => !['paid', 'void'].includes(String(i.status || '').toLowerCase())).length,
    totalPaidUsd: Math.round(
      invoices
        .filter((i) => String(i.status || '').toLowerCase() === 'paid')
        .reduce((sum, i) => sum + Number(i.total || 0), 0) * 100
    ) / 100,
    totalSessions: academySessions.length,
    upcomingSessions: academySessions.filter(
      (s) => s.date >= todayStr && !['cancelled', 'completed'].includes(String(s.status || '').toLowerCase())
    ).length,
    openTickets: tickets.filter((t) => !['done', 'closed'].includes(String(t.status || '').toLowerCase())).length,
    totalInteractions: timeline.length,
  };

  return {
    profile: {
      email,
      displayName,
      town: (customers[0] && customers[0].town) || '',
      company: (customers[0] && customers[0].company) || '',
    },
    stats,
    licenses,
    invoices,
    quotes,
    proposals,
    tickets,
    inquiries,
    academy: {
      students,
      requests: academyRequests,
      sessions: academySessions,
    },
    timeline,
  };
}

export async function handleCustomerSummary(request, env, customer, jsonResponse) {
  const data = await queryCustomerSummary(env.DB, customer.email);
  return jsonResponse(request, { ok: true, customer: { email: customer.email }, data });
}

export async function handlePortalLicenses(request, env, user, jsonResponse) {
  if (user.role !== 'admin') {
    return jsonResponse(request, { ok: false, error: 'Admin access required.' }, 403);
  }

  const cols = await getTableColumns(env.DB, 'product_licenses');
  if (!cols.size) {
    return jsonResponse(request, { ok: false, error: 'product_licenses table not initialized.' }, 503);
  }

  if (request.method === 'GET') {
    const res = await env.DB.prepare(
      `SELECT id, customer_email, product_sku, product_name, brand, tier, seats, license_key,
              status, provider, provider_ref, amount_cents, currency, download_url, purchased_at, expires_at, notes
       FROM product_licenses
       ORDER BY purchased_at DESC`
    ).all();
    return jsonResponse(request, { ok: true, licenses: res.results || [] });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    return jsonResponse(request, { ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const email = normalizeEmail(body && body.customer_email);
  const productSku = clip(body && body.product_sku, 80);
  const productName = clip(body && body.product_name, 160);
  if (!email || !EMAIL_RE.test(email) || !productSku || !productName) {
    return jsonResponse(
      request,
      { ok: false, error: 'customer_email, product_sku, and product_name are required.' },
      400
    );
  }

  const id = clip(body.id, 128) || crypto.randomUUID();
  const status = ['active', 'expired', 'revoked'].includes(String(body.status)) ? String(body.status) : 'active';
  const amountCents = body.amount_cents == null || body.amount_cents === '' ? null : Math.round(Number(body.amount_cents));
  const seats = Math.max(1, Math.min(1000, Number(body.seats || 1) || 1));

  await env.DB.prepare(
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
       license_key = excluded.license_key,
       status = excluded.status,
       provider = excluded.provider,
       provider_ref = excluded.provider_ref,
       amount_cents = excluded.amount_cents,
       currency = excluded.currency,
       download_url = excluded.download_url,
       purchased_at = excluded.purchased_at,
       expires_at = excluded.expires_at,
       notes = excluded.notes`
  ).bind(
    id,
    email,
    productSku,
    productName,
    clip(body.brand, 120) || 'Legacy Computing Services',
    clip(body.tier, 64),
    seats,
    clip(body.license_key, 2048),
    status,
    clip(body.provider, 40) || 'manual',
    clip(body.provider_ref, 128),
    Number.isFinite(amountCents) ? amountCents : null,
    clip(body.currency, 8).toUpperCase() || 'USD',
    (() => {
      const rawUrl = clip(body.download_url, 500);
      if (!rawUrl) return '';
      try {
        const parsed = new URL(rawUrl);
        return parsed.protocol === 'https:' ? parsed.toString() : '';
      } catch {
        return '';
      }
    })(),
    clip(body.purchased_at, 64) || new Date().toISOString(),
    clip(body.expires_at, 64),
    clip(body.notes, 1000)
  ).run();

  return jsonResponse(request, { ok: true, id });
}

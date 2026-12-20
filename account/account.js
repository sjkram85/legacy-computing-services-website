/**
 * Unified Legacy Customer Account Portal (`/account/`)
 * Zero-dependency vanilla JS. Strictly uses DOM builders + `textContent` (no HTML string injection).
 * Session token is stored in `sessionStorage` only (clears automatically when the tab closes).
 */
(function () {
  'use strict';

  const CONFIG = window.LEGACY_ACCOUNT_CONFIG || {};
  const API_BASE = String(CONFIG.apiBaseUrl || '').replace(/\/+$/, '');
  const SESSION_KEY = 'legacy_customer_session';
  const EMAIL_KEY = 'legacy_customer_email';

  const params = new URLSearchParams(window.location.search);
  const host = String(window.location.hostname || '').toLowerCase();
  const inferredBrand = host.includes('bowling') ? 'lba' : 'lcs';
  const bodyBrand = document.body.getAttribute('data-brand') || '';
  const requestedBrand = (params.get('brand') || bodyBrand || inferredBrand).toLowerCase();
  const activeBrandKey = CONFIG.brands && CONFIG.brands[requestedBrand] ? requestedBrand : 'lcs';
  const brand = (CONFIG.brands && CONFIG.brands[activeBrandKey]) || {
    key: 'lcs',
    name: 'Legacy Computing Services',
    portalTitle: 'My Legacy Account',
    subtitle: 'Your licenses, receipts, lessons, and full history across Legacy brands.',
    homeUrl: 'https://legacycomputingservices.com/',
    supportEmail: 'scott@legacycomputingservices.com',
    logoSrc: '../assets/legacy-computing-shield.png',
    defaultTab: 'overview',
    ctaUrl: 'https://legacycomputingservices.com/#contact',
    ctaLabel: 'Contact Support',
  };

  let state = {
    token: sessionStorage.getItem(SESSION_KEY) || '',
    email: sessionStorage.getItem(EMAIL_KEY) || '',
    demo: false,
    activeTab: brand.defaultTab || 'overview',
    brandFilter: 'all',
    data: null,
    revealedKeys: new Set(),
  };

  // ---------- Safe DOM Helpers ----------
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k.startsWith('on') && typeof v === 'function') {
          node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      }
    }
    if (children) {
      const list = Array.isArray(children) ? children : [children];
      for (const child of list) {
        if (child == null || child === false) continue;
        node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
      }
    }
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function formatDate(value) {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatMoney(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '';
    return num.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  }

  function maskKey(key) {
    const s = String(key || '');
    if (!s) return 'Pending assignment';
    if (s.length <= 16) return '••••-••••-••••';
    return `${s.slice(0, 10)}••••••••••••${s.slice(-6)}`;
  }

  function safeExternalUrl(url) {
    try {
      const parsed = new URL(String(url || ''));
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch {
      return '';
    }
    return '';
  }

  function statusBadge(statusRaw) {
    const s = String(statusRaw || '').trim();
    const k = s.toLowerCase();
    let cls = 'border-slate-600/60 bg-slate-800/70 text-slate-200';
    if (['active', 'paid', 'completed', 'confirmed', 'accepted'].includes(k)) {
      cls = 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300';
    } else if (['sent', 'in progress', 'requested', 'scheduled', 'open', 'new'].includes(k)) {
      cls = 'border-cyan-400/35 bg-cyan-500/15 text-cyan-300';
    } else if (['expired', 'revoked', 'cancelled', 'declined', 'void'].includes(k)) {
      cls = 'border-rose-400/35 bg-rose-500/15 text-rose-300';
    } else if (['waiting on customer', 'draft', 'reviewed'].includes(k)) {
      cls = 'border-amber-400/35 bg-amber-500/15 text-amber-200';
    }
    return el('span', {
      className: `inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider shrink-0 ${cls}`,
      text: s || 'Unknown',
    });
  }

  function brandBadge(brandKey, label) {
    const k = String(brandKey || 'lcs').toLowerCase();
    let cls = 'border-sky-400/30 bg-sky-500/10 text-sky-300';
    let defaultLabel = 'Legacy Computing';
    if (k === 'lba') {
      cls = 'border-indigo-400/35 bg-indigo-500/15 text-indigo-200';
      defaultLabel = 'Bowling Academy';
    } else if (k === 'software') {
      cls = 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200';
      defaultLabel = 'Legacy Software';
    } else if (k === 'creations') {
      cls = 'border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-200';
      defaultLabel = 'Legacy Creations';
    }
    return el('span', {
      className: `inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${cls}`,
      text: label || defaultLabel,
    });
  }

  // ---------- Sample Preview Data ----------
  function buildSampleData() {
    return {
      profile: {
        email: 'alex.jordan@example.com',
        displayName: 'Alex Jordan',
        town: 'Bel Air, MD',
        company: '',
      },
      stats: {
        totalLicenses: 3,
        activeLicenses: 3,
        totalInvoices: 3,
        openInvoices: 0,
        totalPaidUsd: 219.98,
        totalSessions: 2,
        upcomingSessions: 1,
        openTickets: 0,
        totalInteractions: 8,
      },
      licenses: [
        {
          id: 'demo-sera',
          sku: 'sera_family',
          productName: 'Sera Family',
          brand: 'Sera by Legacy Computing',
          tier: 'Family · Up to 5',
          seats: 5,
          licenseKey: 'SRFAM-SAMPLE-DEMO-KEY-ONLY-NOT-VALID-FOR-ACTIVATION',
          status: 'active',
          provider: 'stripe',
          orderRef: 'cs_sample_sera_family',
          amountUsd: 40,
          currency: 'USD',
          downloadUrl: 'https://legacycomputingservices.com/sera/',
          purchasedAt: '2026-11-18T14:30:00Z',
          expiresAt: '2027-11-18T14:30:00Z',
        },
        {
          id: 'demo-ol',
          sku: 'ownledger_personal',
          productName: 'OwnLedger Personal',
          brand: 'OwnLedger by Legacy Computing',
          tier: 'Lifetime',
          seats: 1,
          licenseKey: 'OLPER-SAMPLE-DEMO-KEY-ONLY-NOT-VALID',
          status: 'active',
          provider: 'paypal',
          orderRef: 'PAYPAL-DEMO-OL01',
          amountUsd: 39.99,
          currency: 'USD',
          downloadUrl: 'https://legacycomputingservices.com/ownledger/',
          purchasedAt: '2026-10-02T17:12:00Z',
          expiresAt: '',
        },
        {
          id: 'demo-sf',
          sku: 'speculum_pro',
          productName: 'Speculum Form Pro',
          brand: 'Speculum Form by Legacy Computing',
          tier: 'Lifetime',
          seats: 1,
          licenseKey: 'SFPRO-SAMPLE-DEMO.ONLY',
          status: 'active',
          provider: 'paypal',
          orderRef: 'PAYPAL-DEMO-SF01',
          amountUsd: 59.99,
          currency: 'USD',
          downloadUrl: 'https://legacycomputingservices.com/speculum-form/',
          purchasedAt: '2026-09-14T20:05:00Z',
          expiresAt: '',
        },
      ],
      invoices: [
        {
          id: 'inv-demo-1',
          number: 'LCS-2026-1042',
          brand: 'Legacy Bowling Academy',
          brandKey: 'lba',
          status: 'Paid',
          issuedOn: '2026-12-02',
          dueOn: '2026-12-02',
          paidOn: '2026-12-02',
          packageName: '2-Pack Private Coaching Sessions',
          paymentMethod: 'Card',
          subtotal: 120,
          tax: 0,
          total: 120,
          paymentLink: '',
          items: [
            { description: '60-min Private Lesson — Forest Hill Lanes', qty: '2', unitPrice: '60.00' },
          ],
        },
        {
          id: 'inv-demo-2',
          number: 'LCS-2026-1018',
          brand: 'Legacy Computing Services',
          brandKey: 'software',
          status: 'Paid',
          issuedOn: '2026-11-18',
          dueOn: '2026-11-18',
          paidOn: '2026-11-18',
          packageName: 'Sera Family (Annual)',
          paymentMethod: 'Stripe',
          subtotal: 40,
          tax: 0,
          total: 40,
          paymentLink: '',
          items: [
            { description: 'Sera Family Password Manager — Annual Plan (5 members)', qty: '1', unitPrice: '40.00' },
          ],
        },
        {
          id: 'inv-demo-3',
          number: 'SF-20260914-0042',
          brand: 'Legacy Computing Services',
          brandKey: 'software',
          status: 'Paid',
          issuedOn: '2026-09-14',
          dueOn: '2026-09-14',
          paidOn: '2026-09-14',
          packageName: 'Speculum Form Pro — Lifetime License',
          paymentMethod: 'PayPal',
          subtotal: 59.99,
          tax: 0,
          total: 59.99,
          paymentLink: '',
          items: [
            { description: 'Speculum Form Pro — Lifetime License', qty: '1', unitPrice: '59.99' },
          ],
        },
      ],
      quotes: [],
      proposals: [],
      tickets: [
        {
          id: 'tkt-demo-1',
          issue: 'Home laptop SSD upgrade & data transfer',
          status: 'Done',
          priority: 'Normal',
          openedOn: '2026-08-22',
        },
      ],
      inquiries: [],
      academy: {
        students: [
          {
            id: 'stu-demo-1',
            name: 'Alex Jordan',
            ageGroup: 'Adult',
            program: 'Hook Mechanics & Spare Consistency',
            coach: 'Scott Kramer',
            status: 'Active',
          },
        ],
        requests: [
          {
            id: 'req-demo-1',
            form: 'booking',
            received: '2026-12-01T15:20:00Z',
            program: 'Private Coaching',
            preferredTimes: 'Tuesdays after 5:30 PM',
            status: 'Scheduled',
          },
        ],
        sessions: [
          {
            id: 'ses-demo-2',
            student: 'Alex Jordan',
            kind: 'Private lesson',
            status: 'Confirmed',
            date: '2027-01-12',
            start: '18:00',
            end: '19:00',
            coach: 'Scott Kramer',
            location: 'Forest Hill Lanes',
            program: 'Spare Shooting Video Review',
          },
          {
            id: 'ses-demo-1',
            student: 'Alex Jordan',
            kind: 'Private lesson',
            status: 'Completed',
            date: '2026-12-08',
            start: '18:00',
            end: '19:00',
            coach: 'Scott Kramer',
            location: 'Forest Hill Lanes',
            program: 'Timing & Release Fundamentals',
          },
        ],
      },
      timeline: [
        {
          id: 'tl-1',
          brand: 'lba',
          brandLabel: 'Legacy Bowling Academy',
          type: 'lesson',
          title: 'Private lesson — Spare Shooting Video Review',
          summary: 'Forest Hill Lanes · Coach Scott Kramer · 18:00',
          status: 'Confirmed',
          date: '2027-01-12T18:00:00Z',
          amountUsd: null,
        },
        {
          id: 'tl-2',
          brand: 'lba',
          brandLabel: 'Legacy Bowling Academy',
          type: 'lesson',
          title: 'Private lesson — Timing & Release Fundamentals',
          summary: 'Forest Hill Lanes · Coach Scott Kramer · 18:00',
          status: 'Completed',
          date: '2026-12-08T18:00:00Z',
          amountUsd: null,
        },
        {
          id: 'tl-3',
          brand: 'lba',
          brandLabel: 'Legacy Bowling Academy',
          type: 'invoice',
          title: 'Invoice LCS-2026-1042 — 2-Pack Private Coaching Sessions',
          summary: 'Paid on 2026-12-02',
          status: 'Paid',
          date: '2026-12-02T12:00:00Z',
          amountUsd: 120,
        },
        {
          id: 'tl-4',
          brand: 'software',
          brandLabel: 'Sera by Legacy Computing',
          type: 'license',
          title: 'Sera Family (Family · Up to 5)',
          summary: 'Software license active',
          status: 'active',
          date: '2026-11-18T14:30:00Z',
          amountUsd: 40,
        },
        {
          id: 'tl-5',
          brand: 'software',
          brandLabel: 'OwnLedger by Legacy Computing',
          type: 'license',
          title: 'OwnLedger Personal (Lifetime)',
          summary: 'Software license active',
          status: 'active',
          date: '2026-10-02T17:12:00Z',
          amountUsd: 39.99,
        },
        {
          id: 'tl-6',
          brand: 'software',
          brandLabel: 'Speculum Form by Legacy Computing',
          type: 'license',
          title: 'Speculum Form Pro (Lifetime)',
          summary: 'Software license active',
          status: 'active',
          date: '2026-09-14T20:05:00Z',
          amountUsd: 59.99,
        },
        {
          id: 'tl-7',
          brand: 'lcs',
          brandLabel: 'Legacy Computing Services',
          type: 'ticket',
          title: 'Support Ticket: Home laptop SSD upgrade & data transfer',
          summary: 'Priority: Normal',
          status: 'Done',
          date: '2026-08-22T12:00:00Z',
          amountUsd: null,
        },
      ],
    };
  }

  // ---------- Branding Setup ----------
  function applyBrandChrome() {
    document.title = `${brand.portalTitle} — ${brand.name}`;
    const set = (id, fn) => {
      const node = document.getElementById(id);
      if (node) fn(node);
    };
    set('brandHomeLink', (n) => (n.href = brand.homeUrl));
    set('brandLogo', (n) => (n.src = brand.logoSrc));
    set('authLogo', (n) => (n.src = brand.logoSrc));
    set('brandTitle', (n) => (n.textContent = brand.portalTitle));
    set('brandSubtitleShort', (n) => (n.textContent = brand.name));
    set('authHeading', (n) => (n.textContent = brand.portalTitle));
    set('authDesc', (n) => (n.textContent = brand.subtitle));
    set('primaryBrandCta', (n) => {
      n.href = brand.ctaUrl;
      n.textContent = brand.ctaLabel;
    });
    set('switchLcs', (n) => {
      if (activeBrandKey === 'lcs') {
        n.className = 'px-2.5 py-1 rounded-lg font-semibold bg-cyber-cyan text-[#06121E]';
      }
    });
    set('switchLba', (n) => {
      if (activeBrandKey === 'lba') {
        n.className = 'px-2.5 py-1 rounded-lg font-semibold bg-cyber-cyan text-[#06121E]';
      }
    });
  }

  // ---------- Auth UI ----------
  function showAuthMessage(text, kind) {
    const node = document.getElementById('authMessage');
    if (!node) return;
    node.textContent = text;
    node.className = 'mt-4 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ';
    if (kind === 'error') {
      node.className += 'border-rose-400/40 bg-rose-500/10 text-rose-200';
    } else {
      node.className += 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200';
    }
  }

  function hideAuthMessage() {
    const node = document.getElementById('authMessage');
    if (node) node.classList.add('hidden');
  }

  async function apiRequest(path, options) {
    const headers = { 'Content-Type': 'application/json', ...(options && options.headers) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status}).`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async function requestCode(email) {
    hideAuthMessage();
    const btn = document.getElementById('requestCodeBtn');
    btn.disabled = true;
    btn.textContent = 'Sending code…';
    try {
      const res = await apiRequest('/api/account/auth/request-code', {
        method: 'POST',
        body: JSON.stringify({ email, brand: activeBrandKey }),
      });
      state.email = email;
      document.getElementById('verifyEmailLabel').textContent = email;
      document.getElementById('requestCodeForm').classList.add('hidden');
      document.getElementById('verifyCodeForm').classList.remove('hidden');
      document.getElementById('codeInput').focus();
      showAuthMessage(res.message || 'Check your inbox for a 6-digit code.', 'ok');
    } catch (err) {
      showAuthMessage(err.message || 'Could not send a sign-in code right now.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Email Me a 6-Digit Code';
    }
  }

  async function verifyCode(code) {
    hideAuthMessage();
    const btn = document.getElementById('verifyCodeBtn');
    btn.disabled = true;
    btn.textContent = 'Checking code…';
    try {
      const res = await apiRequest('/api/account/auth/verify-code', {
        method: 'POST',
        body: JSON.stringify({ email: state.email, code, brand: activeBrandKey }),
      });
      state.token = res.sessionToken;
      state.demo = false;
      sessionStorage.setItem(SESSION_KEY, state.token);
      sessionStorage.setItem(EMAIL_KEY, state.email);
      await loadPortalData();
    } catch (err) {
      showAuthMessage(err.message || 'That code did not match.', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Verify & Open My Account';
    }
  }

  async function loadPortalData() {
    try {
      const res = await apiRequest('/api/account/summary', { method: 'GET' });
      state.data = res.data;
      showPortalView();
    } catch (err) {
      if (err.status === 401) {
        signOut();
        showAuthMessage('Your session expired. Request a new 6-digit code to continue.', 'error');
      } else {
        showAuthMessage(err.message || 'Could not load your account right now.', 'error');
      }
    }
  }

  function signOut() {
    state.token = '';
    state.data = null;
    state.demo = false;
    state.revealedKeys.clear();
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(EMAIL_KEY);
    document.getElementById('demoBanner').classList.add('hidden');
    document.getElementById('portalView').classList.add('hidden');
    document.getElementById('signOutBtn').classList.add('hidden');
    document.getElementById('authView').classList.remove('hidden');
    document.getElementById('verifyCodeForm').classList.add('hidden');
    document.getElementById('requestCodeForm').classList.remove('hidden');
    hideAuthMessage();
  }

  function showPortalView() {
    document.getElementById('authView').classList.add('hidden');
    document.getElementById('portalView').classList.remove('hidden');
    document.getElementById('signOutBtn').classList.toggle('hidden', state.demo);
    document.getElementById('demoBanner').classList.toggle('hidden', !state.demo);

    const profile = (state.data && state.data.profile) || {};
    document.getElementById('welcomeHeading').textContent = `Welcome back, ${profile.displayName || 'there'}`;
    document.getElementById('welcomeEmail').textContent = profile.email || state.email;

    renderKpis();
    renderOverview();
    renderLicenses();
    renderBilling();
    renderAcademy();
    renderActivity();
    setActiveTab(state.activeTab);
  }

  function setActiveTab(tab) {
    state.activeTab = tab;
    for (const btn of document.querySelectorAll('.tab-btn')) {
      btn.setAttribute('aria-selected', btn.dataset.tab === tab ? 'true' : 'false');
    }
    for (const panel of document.querySelectorAll('.tab-panel')) {
      panel.classList.toggle('hidden', panel.id !== `panel-${tab}`);
    }
  }

  // ---------- Renderers ----------
  function renderKpis() {
    const grid = document.getElementById('kpiGrid');
    clear(grid);
    const s = (state.data && state.data.stats) || {};
    const cards = [
      { label: 'Active Licenses', value: String(s.activeLicenses || 0), sub: `${s.totalLicenses || 0} total software` },
      { label: 'Total Paid', value: formatMoney(s.totalPaidUsd || 0), sub: `${s.totalInvoices || 0} receipts` },
      { label: 'Bowling Lessons', value: String(s.totalSessions || 0), sub: `${s.upcomingSessions || 0} upcoming` },
      { label: 'All History', value: String(s.totalInteractions || 0), sub: 'Across Legacy brands' },
    ];
    for (const c of cards) {
      grid.appendChild(
        el('div', { className: 'portal-card rounded-2xl p-4 sm:p-5' }, [
          el('p', { className: 'font-mono text-[10px] uppercase tracking-wider text-slate-400', text: c.label }),
          el('p', { className: 'font-display text-2xl font-extrabold text-white mt-1.5 print-dark-text', text: c.value }),
          el('p', { className: 'text-xs text-slate-400 mt-0.5', text: c.sub }),
        ])
      );
    }
  }

  function emptyState(title, message, ctaUrl, ctaLabel) {
    const children = [
      el('p', { className: 'font-semibold text-slate-200 text-sm', text: title }),
      el('p', { className: 'text-xs text-slate-400 mt-1 max-w-md mx-auto', text: message }),
    ];
    if (ctaUrl && ctaLabel) {
      children.push(
        el('a', {
          href: ctaUrl,
          className: 'inline-block mt-4 rounded-xl border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-200 transition-colors',
          text: ctaLabel,
        })
      );
    }
    return el('div', { className: 'portal-card rounded-2xl p-8 text-center' }, children);
  }

  function renderLicenseCard(lic) {
    const isRevealed = state.revealedKeys.has(lic.id);
    const keyDisplay = isRevealed ? (lic.licenseKey || 'Pending assignment') : maskKey(lic.licenseKey);

    const copyBtn = el('button', {
      type: 'button',
      className: 'rounded-lg bg-cyber-cyan hover:bg-sky-400 text-[#06121E] px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer no-print',
      text: 'Copy Key',
      onClick: async () => {
        if (!lic.licenseKey) return;
        try {
          await navigator.clipboard.writeText(lic.licenseKey);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => {
            copyBtn.textContent = 'Copy Key';
          }, 2500);
          setTimeout(() => {
            navigator.clipboard.writeText('').catch(() => {});
          }, 30000);
        } catch {
          copyBtn.textContent = 'Select & Copy';
        }
      },
    });

    const toggleBtn = el('button', {
      type: 'button',
      className: 'rounded-lg border border-slate-600/80 bg-slate-800/70 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors cursor-pointer no-print',
      text: isRevealed ? 'Hide' : 'Show',
      onClick: () => {
        if (state.revealedKeys.has(lic.id)) state.revealedKeys.delete(lic.id);
        else state.revealedKeys.add(lic.id);
        renderLicenses();
        renderOverview();
      },
    });

    const dlHref = safeExternalUrl(lic.downloadUrl);
    return el('div', { className: 'portal-card rounded-2xl p-5 space-y-4' }, [
      el('div', { className: 'flex flex-wrap items-start justify-between gap-3' }, [
        el('div', { className: 'min-w-0' }, [
          el('div', { className: 'flex flex-wrap items-center gap-2' }, [
            el('h3', { className: 'font-display text-lg font-bold text-white print-dark-text', text: lic.productName }),
            statusBadge(lic.status),
          ]),
          el('p', {
            className: 'text-xs text-slate-400 mt-1',
            text: [
              lic.tier || 'Standard',
              lic.seats > 1 ? `${lic.seats} seats` : '1 seat',
              lic.purchasedAt ? `Purchased ${formatDate(lic.purchasedAt)}` : '',
              lic.expiresAt ? `Renews ${formatDate(lic.expiresAt)}` : 'Lifetime license',
            ].filter(Boolean).join(' · '),
          }),
        ]),
        lic.amountUsd != null
          ? el('span', { className: 'font-mono text-sm font-semibold text-slate-200 print-dark-text', text: formatMoney(lic.amountUsd) })
          : null,
      ]),
      el('div', { className: 'rounded-xl border border-slate-700/80 bg-[#0B131E] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3' }, [
        el('code', { className: 'font-mono text-xs text-cyan-200 break-all select-all', text: keyDisplay }),
        lic.licenseKey
          ? el('div', { className: 'flex items-center gap-2 shrink-0' }, [toggleBtn, copyBtn])
          : null,
      ]),
      el('div', { className: 'flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400' }, [
        el('span', { text: 'Moving to a new computer? Copy this key and paste it in the app’s License Key box.' }),
        dlHref
          ? el('a', { href: dlHref, target: '_blank', rel: 'noopener noreferrer', className: 'text-cyan-300 hover:text-cyan-200 font-semibold no-print', text: 'Download / Product Page →' })
          : null,
      ]),
    ]);
  }

  function renderTimelineRow(item) {
    return el('div', { className: 'flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-3.5 border-b border-slate-800/80 last:border-b-0' }, [
      el('div', { className: 'min-w-0 space-y-1' }, [
        el('div', { className: 'flex flex-wrap items-center gap-2' }, [
          brandBadge(item.brand, item.brandLabel),
          statusBadge(item.status),
          el('span', { className: 'text-xs text-slate-500 font-mono', text: formatDate(item.date) }),
        ]),
        el('p', { className: 'text-sm font-semibold text-white print-dark-text', text: item.title }),
        item.summary ? el('p', { className: 'text-xs text-slate-400', text: item.summary }) : null,
      ]),
      item.amountUsd != null && item.amountUsd > 0
        ? el('span', { className: 'font-mono text-sm font-semibold text-slate-200 shrink-0 print-dark-text', text: formatMoney(item.amountUsd) })
        : null,
    ]);
  }

  function renderOverview() {
    const panel = document.getElementById('panel-overview');
    clear(panel);
    const data = state.data || {};
    const licenses = data.licenses || [];
    const sessions = (data.academy && data.academy.sessions) || [];
    const timeline = (data.timeline || []).slice(0, 6);

    const todayStr = new Date().toISOString().slice(0, 10);
    const upcoming = sessions.filter(
      (s) => s.date >= todayStr && !['cancelled', 'completed'].includes(String(s.status || '').toLowerCase())
    );

    if (upcoming.length) {
      panel.appendChild(
        el('div', { className: 'portal-card rounded-2xl p-5 border-indigo-400/35' }, [
          el('div', { className: 'flex items-center justify-between gap-2 mb-3' }, [
            el('h2', { className: 'font-display text-base font-bold text-white print-dark-text', text: 'Next Bowling Academy Lesson' }),
            el('button', {
              type: 'button',
              className: 'text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer no-print',
              text: 'View all lessons →',
              onClick: () => setActiveTab('academy'),
            }),
          ]),
          el('div', { className: 'flex flex-wrap items-center justify-between gap-3' }, [
            el('div', null, [
              el('p', { className: 'text-sm font-semibold text-white', text: `${upcoming[0].kind || 'Lesson'}${upcoming[0].program ? ` — ${upcoming[0].program}` : ''}` }),
              el('p', { className: 'text-xs text-slate-300 mt-0.5', text: `${formatDate(upcoming[0].date)} · ${upcoming[0].start || ''}${upcoming[0].location ? ` · ${upcoming[0].location}` : ''}${upcoming[0].coach ? ` · Coach ${upcoming[0].coach}` : ''}` }),
            ]),
            statusBadge(upcoming[0].status),
          ]),
        ])
      );
    }

    if (licenses.length) {
      panel.appendChild(
        el('div', { className: 'space-y-3' }, [
          el('div', { className: 'flex items-center justify-between' }, [
            el('h2', { className: 'font-display text-base font-bold text-white print-dark-text', text: 'Your Software & Licenses' }),
            el('button', {
              type: 'button',
              className: 'text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer no-print',
              text: 'Manage all →',
              onClick: () => setActiveTab('licenses'),
            }),
          ]),
          ...licenses.slice(0, 2).map(renderLicenseCard),
        ])
      );
    }

    const recentCard = el('div', { className: 'portal-card rounded-2xl p-5' }, [
      el('div', { className: 'flex items-center justify-between mb-2' }, [
        el('h2', { className: 'font-display text-base font-bold text-white print-dark-text', text: 'Recent Activity Across Legacy Brands' }),
        el('button', {
          type: 'button',
          className: 'text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer no-print',
          text: 'See full history →',
          onClick: () => setActiveTab('activity'),
        }),
      ]),
      timeline.length
        ? el('div', null, timeline.map(renderTimelineRow))
        : el('p', { className: 'text-xs text-slate-400 py-4', text: 'No purchases, lessons, or support requests are linked to this email yet.' }),
    ]);
    panel.appendChild(recentCard);
  }

  function renderLicenses() {
    const panel = document.getElementById('panel-licenses');
    clear(panel);
    const licenses = (state.data && state.data.licenses) || [];
    if (!licenses.length) {
      panel.appendChild(
        emptyState(
          'No software licenses found',
          'Purchases of Sera, OwnLedger, Speculum Form, or Prism made with this email will appear here automatically.',
          'https://legacycomputingservices.com/#software',
          'Browse Legacy Software'
        )
      );
      return;
    }
    for (const lic of licenses) panel.appendChild(renderLicenseCard(lic));
  }

  function renderBilling() {
    const panel = document.getElementById('panel-billing');
    clear(panel);
    const invoices = (state.data && state.data.invoices) || [];
    if (!invoices.length) {
      panel.appendChild(
        emptyState(
          'No invoices or receipts yet',
          'Receipts from Legacy Computing Services, Legacy Bowling Academy, and Legacy software purchases will show up here.'
        )
      );
      return;
    }
    for (const inv of invoices) {
      const payHref = safeExternalUrl(inv.paymentLink);
      const isPaid = String(inv.status || '').toLowerCase() === 'paid';
      panel.appendChild(
        el('div', { className: 'portal-card rounded-2xl p-5 space-y-3' }, [
          el('div', { className: 'flex flex-wrap items-start justify-between gap-3' }, [
            el('div', { className: 'space-y-1' }, [
              el('div', { className: 'flex flex-wrap items-center gap-2' }, [
                el('h3', { className: 'font-display text-base font-bold text-white print-dark-text', text: `Invoice ${inv.number || inv.id}` }),
                brandBadge(inv.brandKey, inv.brand),
                statusBadge(inv.status),
              ]),
              el('p', {
                className: 'text-xs text-slate-400',
                text: [
                  inv.packageName || '',
                  inv.issuedOn ? `Issued ${formatDate(inv.issuedOn)}` : '',
                  inv.paidOn ? `Paid ${formatDate(inv.paidOn)}` : (inv.dueOn ? `Due ${formatDate(inv.dueOn)}` : ''),
                  inv.paymentMethod ? `via ${inv.paymentMethod}` : '',
                ].filter(Boolean).join(' · '),
              }),
            ]),
            el('div', { className: 'text-right' }, [
              el('p', { className: 'font-mono text-lg font-bold text-white print-dark-text', text: formatMoney(inv.total || 0) }),
              !isPaid && payHref
                ? el('a', { href: payHref, target: '_blank', rel: 'noopener noreferrer', className: 'inline-block mt-1 text-xs font-semibold text-cyan-300 hover:text-cyan-200 no-print', text: 'Pay Online →' })
                : null,
            ]),
          ]),
          inv.items && inv.items.length
            ? el('div', { className: 'rounded-xl border border-slate-800 bg-[#0B131E]/80 divide-y divide-slate-800/80' },
                inv.items.map((it) =>
                  el('div', { className: 'px-3.5 py-2 flex items-center justify-between gap-3 text-xs' }, [
                    el('span', { className: 'text-slate-200', text: `${it.description || 'Item'}${it.qty && it.qty !== '1' ? ` × ${it.qty}` : ''}` }),
                    el('span', { className: 'font-mono text-slate-300 shrink-0', text: formatMoney((Number(it.qty || 1) || 1) * (Number(String(it.unitPrice || 0).replace(/[^0-9.-]/g, '')) || 0)) }),
                  ])
                )
              )
            : null,
        ])
      );
    }
  }

  function renderAcademy() {
    const panel = document.getElementById('panel-academy');
    clear(panel);
    const academy = (state.data && state.data.academy) || { students: [], requests: [], sessions: [] };
    const students = academy.students || [];
    const sessions = academy.sessions || [];
    const requests = academy.requests || [];

    if (!students.length && !sessions.length && !requests.length) {
      panel.appendChild(
        emptyState(
          'No Legacy Bowling Academy history yet',
          'When you book lessons or submit a coaching request with this email, your sessions, coach details, and receipts will appear right here.',
          'https://legacybowlingacademy.com/',
          'Explore Legacy Bowling Academy'
        )
      );
      return;
    }

    if (students.length) {
      panel.appendChild(
        el('div', { className: 'grid grid-cols-1 md:grid-cols-2 gap-4' },
          students.map((st) =>
            el('div', { className: 'portal-card rounded-2xl p-5' }, [
              el('div', { className: 'flex items-center justify-between gap-2' }, [
                el('h3', { className: 'font-display text-base font-bold text-white print-dark-text', text: st.name || 'Student' }),
                statusBadge(st.status || 'Active'),
              ]),
              el('p', {
                className: 'text-xs text-slate-300 mt-1.5',
                text: [st.program || 'Private Coaching', st.ageGroup || '', st.coach ? `Coach ${st.coach}` : ''].filter(Boolean).join(' · '),
              }),
            ])
          )
        )
      );
    }

    const sesCard = el('div', { className: 'portal-card rounded-2xl p-5' }, [
      el('div', { className: 'flex items-center justify-between mb-2' }, [
        el('h2', { className: 'font-display text-base font-bold text-white print-dark-text', text: `Lesson Sessions (${sessions.length})` }),
        el('a', { href: 'https://legacybowlingacademy.com/', target: '_blank', rel: 'noopener noreferrer', className: 'text-xs font-semibold text-cyan-300 hover:text-cyan-200 no-print', text: 'Book another lesson →' }),
      ]),
      sessions.length
        ? el('div', null, sessions.map((s) =>
            el('div', { className: 'flex flex-wrap items-center justify-between gap-3 py-3 border-b border-slate-800/80 last:border-b-0' }, [
              el('div', null, [
                el('p', { className: 'text-sm font-semibold text-white print-dark-text', text: `${s.kind || 'Lesson'}${s.program ? ` — ${s.program}` : ''}` }),
                el('p', { className: 'text-xs text-slate-400 mt-0.5', text: [formatDate(s.date), s.start ? `${s.start}${s.end ? `–${s.end}` : ''}` : '', s.location || 'Forest Hill Lanes', s.coach ? `Coach ${s.coach}` : ''].filter(Boolean).join(' · ') }),
              ]),
              statusBadge(s.status),
            ])
          ))
        : el('p', { className: 'text-xs text-slate-400 py-3', text: 'No scheduled sessions yet.' }),
    ]);
    panel.appendChild(sesCard);

    if (requests.length) {
      panel.appendChild(
        el('div', { className: 'portal-card rounded-2xl p-5' }, [
          el('h2', { className: 'font-display text-base font-bold text-white print-dark-text mb-2', text: `Lesson Requests & Inquiries (${requests.length})` }),
          el('div', null, requests.map((r) =>
            el('div', { className: 'flex flex-wrap items-center justify-between gap-3 py-3 border-b border-slate-800/80 last:border-b-0' }, [
              el('div', null, [
                el('p', { className: 'text-sm font-semibold text-white print-dark-text', text: r.program || (r.form === 'booking' ? 'Booking Request' : 'Academy Inquiry') }),
                el('p', { className: 'text-xs text-slate-400 mt-0.5', text: [formatDate(r.received), r.preferredTimes ? `Preferred: ${r.preferredTimes}` : ''].filter(Boolean).join(' · ') }),
              ]),
              statusBadge(r.status),
            ])
          )),
        ])
      );
    }
  }

  function renderActivity() {
    const panel = document.getElementById('panel-activity');
    clear(panel);
    const allItems = (state.data && state.data.timeline) || [];

    const filters = [
      { key: 'all', label: 'All Brands' },
      { key: 'software', label: 'Software & Licenses' },
      { key: 'lba', label: 'Bowling Academy' },
      { key: 'lcs', label: 'Legacy Computing' },
    ];

    const filterRow = el('div', { className: 'flex flex-wrap gap-2 no-print' },
      filters.map((f) =>
        el('button', {
          type: 'button',
          className: 'filter-pill rounded-full border border-slate-700 bg-slate-900/70 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors cursor-pointer',
          'aria-pressed': state.brandFilter === f.key ? 'true' : 'false',
          text: f.label,
          onClick: () => {
            state.brandFilter = f.key;
            renderActivity();
          },
        })
      )
    );
    panel.appendChild(filterRow);

    const filtered = state.brandFilter === 'all'
      ? allItems
      : allItems.filter((item) => item.brand === state.brandFilter);

    panel.appendChild(
      el('div', { className: 'portal-card rounded-2xl p-5' }, [
        filtered.length
          ? el('div', null, filtered.map(renderTimelineRow))
          : el('p', { className: 'text-xs text-slate-400 py-6 text-center', text: 'No interactions match this brand filter yet.' }),
      ])
    );
  }

  // ---------- Wire Events ----------
  function init() {
    applyBrandChrome();

    document.getElementById('requestCodeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = String(document.getElementById('emailInput').value || '').trim().toLowerCase();
      if (email) requestCode(email);
    });

    document.getElementById('verifyCodeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = String(document.getElementById('codeInput').value || '').trim();
      if (code) verifyCode(code);
    });

    document.getElementById('changeEmailBtn').addEventListener('click', () => {
      document.getElementById('verifyCodeForm').classList.add('hidden');
      document.getElementById('requestCodeForm').classList.remove('hidden');
      hideAuthMessage();
    });

    document.getElementById('resendCodeBtn').addEventListener('click', () => {
      if (state.email) requestCode(state.email);
    });

    document.getElementById('signOutBtn').addEventListener('click', signOut);

    document.getElementById('previewDemoBtn').addEventListener('click', () => {
      state.demo = true;
      state.email = 'alex.jordan@example.com';
      state.data = buildSampleData();
      showPortalView();
    });

    document.getElementById('exitDemoBtn').addEventListener('click', signOut);

    document.getElementById('printSummaryBtn').addEventListener('click', () => window.print());

    for (const btn of document.querySelectorAll('.tab-btn')) {
      btn.addEventListener('click', () => setActiveTab(btn.dataset.tab));
    }

    // Resume tab session if already signed in
    if (state.token) {
      loadPortalData();
    }
  }

  init();
})();

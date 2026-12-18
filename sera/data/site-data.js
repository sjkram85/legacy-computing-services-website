/**
 * SERA — Editable Site Configuration & Staged Product Data
 * Maintained by Legacy Computing Services LLC (Bel Air, Maryland)
 *
 * All copy, demo stage accounts, security architecture stages, platform
 * readiness statuses, roadmap milestones, FAQs, and launch toggles live here.
 * Edit this file to update the website without modifying index.html or script.js.
 */
window.SERA_SITE_DATA = {
  SITE_CONFIG: {
    brandName: "SERA",
    etymology: "Latin: bar, bolt, lock",
    companyName: "Legacy Computing Services LLC",
    companyUrl: "https://legacycomputingservices.com",
    companyLocation: "Bel Air, Maryland",
    buildVersion: "1.0.1",
    stagingMode: true,
    stagingLabel: "In Active Development · Preview",
    siteUrl: "https://legacycomputingservices.com/sera/",
    contactEmail: "scott@legacycomputingservices.com",
    /** Leave blank while in development; populate with live vault URL at launch. */
    launchVaultUrl: "",
    /** Optional override; defaults to Legacy Computing Services inquiry-handoff.js. */
    waitlistEndpoint: "",
    copyrightYear: "2026",
  },

  DEMO_ACCOUNTS: [
    {
      id: "google-personal",
      service: "Google",
      label: "Personal",
      username: "scott@example.com",
      space: "personal",
      spaceName: "My Space",
      hasTotp: true,
      totpBaseSeed: 482917,
      maskedPassword: "••••••••••••••",
      note: "Primary Google account with 6-digit login code.",
    },
    {
      id: "google-abigail",
      service: "Google",
      label: "Abigail",
      username: "abigail@gmail.com",
      space: "family",
      spaceName: "Family Space",
      hasTotp: false,
      totpBaseSeed: 0,
      maskedPassword: "••••••••••••",
      note: "Shared in Family Space for household school & calendar access.",
    },
    {
      id: "google-household",
      service: "Google",
      label: "Household",
      username: "family.bills@gmail.com",
      space: "family",
      spaceName: "Family Space",
      hasTotp: true,
      totpBaseSeed: 731504,
      maskedPassword: "••••••••••••••••",
      note: "Receipts, utility notices, and shared family storage.",
    },
    {
      id: "chase-banking",
      service: "Chase Banking",
      label: "Joint Checking",
      username: "kramer_household",
      space: "family",
      spaceName: "Family Space",
      hasTotp: true,
      totpBaseSeed: 295618,
      maskedPassword: "••••••••••••••••••",
      note: "Monthly mortgage and household bill pay.",
    },
    {
      id: "github",
      service: "GitHub",
      label: "Developer",
      username: "sjkram85",
      space: "personal",
      spaceName: "My Space",
      hasTotp: true,
      totpBaseSeed: 614820,
      maskedPassword: "••••••••••••••••",
      note: "Personal repositories and hardware key backup.",
    },
    {
      id: "harford-electric",
      service: "Harford Electric Utility",
      label: "Home Service",
      username: "acct-8841-kramer",
      space: "family",
      spaceName: "Family Space",
      hasTotp: false,
      totpBaseSeed: 0,
      maskedPassword: "••••••••••••••",
      note: "Auto-pay enabled · paperless statements.",
    },
    {
      id: "netflix",
      service: "Netflix",
      label: "Family Plan",
      username: "family.media@example.com",
      space: "family",
      spaceName: "Family Space",
      hasTotp: false,
      totpBaseSeed: 0,
      maskedPassword: "•••••••••••••",
      note: "Living room and travel streaming.",
    },
  ],

  AUTOFILL_DEMO: {
    origin: "https://accounts.google.com",
    step1Hint: "username_only",
    step2Hint: "password_only",
    email: "abigail@gmail.com",
    accountTitle: "Google (Abigail)",
    spaceName: "Family Space",
    otherAccounts: [
      { title: "Google (Personal)", email: "scott@example.com", spaceName: "My Space" },
      { title: "Google (Household)", email: "family.bills@gmail.com", spaceName: "Family Space" },
    ],
  },

  LEGACY_DEMO: {
    letterTitle: "Important First Steps",
    letterBody:
      "Everything our family needs for the first 30 days is grouped below in order. Start with joint banking and electric service, then work through the cancel checklist whenever you are ready.",
    urgent: [
      {
        id: "leg-chase",
        title: "Chase Banking — Joint Checking",
        detail: "Direct deposit, mortgage auto-pay, and emergency savings.",
        directive: "Pass on to Family",
      },
      {
        id: "leg-electric",
        title: "Harford Electric Utility",
        detail: "Home electric account · auto-pay on the 18th.",
        directive: "Pass on to Family",
      },
    ],
    closeList: [
      {
        id: "close-netflix",
        title: "Netflix Family Plan",
        detail: "Monthly streaming subscription — safe to cancel anytime.",
      },
      {
        id: "close-cloud",
        title: "Unused Dev Cloud Sandbox",
        detail: "Cancel billing profile after archiving project backups.",
      },
      {
        id: "close-gym",
        title: "Regional Fitness Membership",
        detail: "Call front desk with account number saved inside notes.",
      },
    ],
    privateNote:
      "Items tagged Keep Private are encrypted with a separate PrivateVaultKey that is never wrapped for Legacy Contacts — not even after approval.",
  },

  SECURITY_STAGES: [
    {
      numeral: "I",
      id: "stage-2skd",
      shortTitle: "Dual-Secret 2SKD",
      title: "Two secrets unlock your vault — neither leaves your device",
      plainEnglish:
        "Sera combines Your Sera Password, your offline 128-bit Backup Card (formatted SR-XXXXX-...), and your email address inside your browser. Even if someone steals your password elsewhere, they cannot unlock your vault without your physical card.",
      technicalSpec:
        "canonicalSecretKey = SR-XXXXX-XXXXX-XXXXX-XXXXX-XXXXXX (16 CSPRNG bytes, RFC 4648 Base32). combinedSecret = UTF8(canonicalSecretKey) || 0x00 || UTF8(email.trim().toLowerCase()) || 0x00 || UTF8(NFKC(masterPassword)) with a random 16-byte salt.",
      guarantee: "Zero password or Backup Card transmission",
      metrics: [
        { label: "Backup Card Entropy", value: "128 bits" },
        { label: "Format", value: "5-5-5-5-6 Base32" },
        { label: "Sent to Server", value: "Never" },
      ],
    },
    {
      numeral: "II",
      id: "stage-kdf",
      shortTitle: "Argon2id + HKDF",
      title: "Memory-hard derivation separates decryption from sign-in",
      plainEnglish:
        "Your device runs an intentionally slow, memory-intensive math lock locally before splitting the result into two separate keys: one that unlocks your vault and one that proves who you are to the server. The server never sees the unlock key.",
      technicalSpec:
        "hash-wasm Argon2id (64 MiB memory, t=3 iterations, p=1 lane, 32-byte seed), bounded by assertValidKdfParams to prevent downgrade or DoS parameters. HKDF-SHA256 splits seed via domain-separated info strings: 'sera-v1-master-encryption-key' and 'sera-v1-server-auth-hash'.",
      guarantee: "Domain-separated keys prevent server reuse",
      metrics: [
        { label: "Argon2id Memory", value: "64 MiB" },
        { label: "Iterations / Lanes", value: "t=3 · p=1" },
        { label: "Key Separation", value: "HKDF-SHA256" },
      ],
    },
    {
      numeral: "III",
      id: "stage-aes",
      shortTitle: "AES-256-GCM",
      title: "Every login, note, Space name, and Drop link is sealed locally",
      plainEnglish:
        "Before anything is saved locally or synced to a database, Sera seals each login, credit card, identity, Space label, and self-destructing link inside its own tamper-evident envelope. Shared Spaces use dedicated keys wrapped specifically for each member.",
      technicalSpec:
        "AES-256-GCM with strictly validated 12-byte (96-bit) random IVs per record and UTF-8 buffer zeroization after encode/decode. Private RSA keys are unwrapped non-extractable (extractable: false). Spaces generate dedicated 256-bit OrgKeys wrapped per member with RSA-OAEP-256.",
      guarantee: "Authenticated client-side ciphertext only",
      metrics: [
        { label: "Cipher", value: "AES-256-GCM" },
        { label: "IV Length", value: "96-bit unique" },
        { label: "Space Wrapping", value: "RSA-OAEP-256" },
      ],
    },
    {
      numeral: "IV",
      id: "stage-rls",
      shortTitle: "RAM & Fail-Closed RLS",
      title: "Clean memory locks, auto-clearing clipboard, and strict database walls",
      plainEnglish:
        "Decrypted passwords live only in active memory while Sera is open. Locking wipes memory immediately, copied passwords vanish from your clipboard after 30 seconds, and database rules refuse cross-account, Travel Mode, or private Legacy access.",
      technicalSpec:
        "Volatile React/worker RAM only with idle auto-lock (Ctrl/Cmd+Shift+L) and clearClipboardNow() 30s timer. PostgreSQL RLS enabled on every table; SECURITY DEFINER RPCs lock SET search_path = public. Strict CSP, HSTS, X-Frame-Options: DENY, COOP/CORP same-origin, and no-referrer headers.",
      guarantee: "Fail-closed enforcement in UI and PostgreSQL",
      metrics: [
        { label: "Clipboard Clear", value: "30 seconds" },
        { label: "RLS Enforcement", value: "Fail-closed SQL" },
        { label: "Headers", value: "CSP · HSTS · COOP" },
      ],
    },
  ],

  PLATFORMS: [
    {
      name: "Web App & Offline PWA",
      status: "Built · v1.0.1",
      statusKind: "built",
      target: "Modern Browsers (Desktop & Mobile)",
      summary:
        "Runs out of the box in local-first encrypted IndexedDB mode with zero backend required, or pairs with Supabase/PostgreSQL for synced devices and offline read mirroring.",
      highlight: "Local-first IndexedDB + optional sync",
    },
    {
      name: "Browser Extension (MV3)",
      status: "Built · v1.0.1",
      statusKind: "built",
      target: "Chrome, Edge & Brave",
      summary:
        "Inline autofill rendered inside a mode: 'closed' Shadow DOM. Click-only fill (event.isTrusted), strict HTTPS origin and cross-origin iframe checks, least-privilege 2-step sign-in, and encrypted RAM storage.",
      highlight: "Closed Shadow DOM · 2-step fill",
    },
    {
      name: "Windows & macOS Desktop",
      status: "Desktop Build Ready",
      statusKind: "ready",
      target: "Tauri v2 Native WebView",
      summary:
        "Shares 100% of Sera's zero-knowledge cryptography and UI via static export (npm run build:desktop) inside a minimal Rust shell restricted to core:default capabilities.",
      highlight: "Shared crypto · minimal capabilities",
    },
    {
      name: "Self-Hosted Docker & PostgreSQL",
      status: "Built · v1.0.1",
      target: "Your Own Server or Homelab",
      statusKind: "built",
      summary:
        "Single docker compose up stack pairing postgres:16-alpine with a production Next.js container, fail-closed supabase/schema.sql RLS policies, and hash-pinned CSP output (npm run csp:print).",
      highlight: "Full data sovereignty",
    },
    {
      name: "Native iOS & macOS",
      status: "Wire Spec Complete",
      statusKind: "planned",
      target: "Swift · CryptoKit · AutoFill",
      summary:
        "Byte-for-byte SWIFT_CRYPTO_SPEC.md defines CryptoKit and ASCredentialProviderExtension interop so future Apple clients open existing vaults with zero migration.",
      highlight: "Zero-migration wire format",
    },
  ],

  ROADMAP_PHASES: [
    {
      phase: "Phase I",
      label: "Completed · Core Vault v1.0.1",
      state: "complete",
      items: [
        "2SKD dual-secret Argon2id + HKDF-SHA256 + AES-256-GCM engine",
        "Spaces dashboard with A-Z grouped multi-account stacks & Family sharing",
        "Friendly 4-step OOBE, Backup Cards & Chrome/Apple/1Password CSV import",
        "MV3 browser extension with closed Shadow DOM & 2-step sign-in continuity",
        "Zero-knowledge QR phone sign-in (ephemeral X25519 + 4-digit Match Code)",
        "Sera Legacy Mode, Sera Drops (#k= links), Travel Mode & Safety Check",
        "All 16 internal security audit findings remediated across schema, web & extension",
      ],
    },
    {
      phase: "Phase II",
      label: "In Progress · Public Preview",
      state: "current",
      items: [
        "Public product preview live at legacycomputingservices.com/sera",
        "Managed cloud sync onboarding and operational runbooks",
        "Signed Windows (.msi/.nsis) & macOS (.dmg/.app) Tauri v2 installers",
        "Chrome Web Store packaging with production extension build flags",
        "Live interactive beta documentation & migration guides",
      ],
    },
    {
      phase: "Phase III",
      label: "Planned Next",
      state: "planned",
      items: [
        "Native iOS & macOS apps built on CryptoKit + ASCredentialProviderExtension",
        "Commercial Personal, Family & SMB workspace plans",
        "Custom domain launch & public availability announcement",
        "Independent external cryptography & penetration review",
      ],
    },
  ],

  FAQS: [
    {
      id: "faq-zk",
      question: "Can Legacy Computing Services ever read my passwords?",
      answer:
        "No. Your Sera Password and 128-bit Backup Card never leave your device. Every account, Space name, note, card, and Sera Drop is encrypted in your browser with AES-256-GCM before being saved locally or sent to a database.",
    },
    {
      id: "faq-forgot",
      question: "What happens if I forget my Sera Password?",
      answer:
        "Because Sera has zero knowledge of your password, standard email reset links cannot decrypt your vault. Instead, you can opt into a separate 256-bit Recovery Key stored in a safe, or use Family / Trusted Contact Assisted Reset — where an approved Legacy Contact issues a one-time 15-minute Transfer Code after verifying you out of band.",
    },
    {
      id: "faq-legacy",
      question: "If I set up Sera Legacy, can my family see everything right away?",
      answer:
        "No. You choose a 7-, 14-, or 30-day waiting period enforced by fail-closed database RPCs so you can deny unintended requests. Even once approved, items tagged Keep Private are encrypted with a separate PrivateVaultKey that is never wrapped or shared with Legacy Contacts.",
    },
    {
      id: "faq-offline",
      question: "Do I have to use a cloud account, or can I run Sera offline or self-host?",
      answer:
        "Sera works immediately offline using encrypted IndexedDB storage inside your browser with zero backend required. If you want synced access across devices under your own roof, a Docker Compose + PostgreSQL 16 stack with full Row-Level Security ships right inside the repository.",
    },
    {
      id: "faq-extension",
      question: "How does the browser extension protect logins from malicious websites?",
      answer:
        "The inline autofill menu renders inside a closed Shadow DOM so host-page scripts cannot inspect or spoof it. It fills only after a trusted click or keyboard action on an exact HTTPS origin, blocks cross-origin iframes, refuses HTTP pages, and keeps secrets encrypted in volatile RAM until requested.",
    },
    {
      id: "faq-status",
      question: "Is SERA publicly live yet?",
      answer:
        "Not yet — core vault build v1.0.1 is built and actively hardening while signed desktop installers, cloud sync onboarding, and public sign-ups are prepared. Use the Early Access form above to let Legacy Computing Services know you'd like to hear first when beta access opens.",
    },
  ],
};

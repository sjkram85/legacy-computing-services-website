/**
 * SERA — Editable Site Configuration & Staged Product Data
 * Maintained by Legacy Computing Services LLC (Bel Air, Maryland)
 *
 * All copy, demo stage accounts, privacy promises, platform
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
    buildVersion: "1.0.2",
    stagingMode: false,
    stagingLabel: "Desktop Release Live",
    releaseManifestUrl: "https://downloads.legacycomputingservices.com/sera/manifest.json",
    downloads: {
      macArm64: "https://downloads.legacycomputingservices.com/sera/v1.0.2/Sera_1.0.2_aarch64.dmg",
      winSetup: "https://downloads.legacycomputingservices.com/sera/v1.0.2/Sera_1.0.2_x64-setup.exe",
      winArm64: "",
    },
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
    step1Hint: "Email only",
    step2Hint: "Password step",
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
        title: "Old Cloud Storage Account",
        detail: "Cancel monthly storage plan after downloading family photos.",
      },
      {
        id: "close-gym",
        title: "Regional Fitness Membership",
        detail: "Call front desk with account number saved inside notes.",
      },
    ],
    privateNote:
      "Items marked Keep Private use a separate personal lock that is never shared with Legacy Contacts — not even after emergency access is approved.",
  },

  PRIVACY_PROMISES: [
    {
      title: "Two things unlock your vault",
      body:
        "SERA uses both the password you remember and your printable Backup Card. Even if someone ever guesses or steals a password elsewhere, they still cannot get in without your paper card.",
    },
    {
      title: "Locked before it leaves your device",
      body:
        "Every login, credit card, note, and shared family folder is locked right on your phone or computer. Legacy Computing Services can never read your passwords — and can never share what we do not have.",
    },
    {
      title: "Separate locks for family spaces",
      body:
        "Shared household logins stay separate from your private accounts. Invite family members to a shared Space without opening the rest of your personal vault.",
    },
    {
      title: "Cleans up automatically",
      body:
        "Step away from your screen and SERA locks itself. Copy a password to sign in and it clears from your clipboard 30 seconds later so nothing sensitive lingers behind.",
    },
  ],

  PLATFORMS: [
    {
      name: "Web App",
      status: "Built",
      statusKind: "built",
      target: "Desktop & Mobile Browsers",
      summary:
        "Works right away in your browser with private local storage — no account required — or syncs across your devices when you want cloud backup.",
      highlight: "Works offline out of the box",
    },
    {
      name: "Browser Extension",
      status: "Built",
      statusKind: "built",
      target: "Chrome, Edge & Brave",
      summary:
        "Fills logins only when you click, isolates the menu so websites cannot peek at your passwords, handles two-step sign-in pages smoothly, and blocks unsafe non-HTTPS sites.",
      highlight: "Click-only autofill · Protected menu",
    },
    {
      name: "Windows & Mac Desktop",
      status: "Build Ready",
      statusKind: "ready",
      target: "Windows & macOS",
      summary:
        "A dedicated desktop app for Windows and Mac with the same private vault, auto-lock, and clipboard protection built in.",
      highlight: "Native Windows & Mac app",
    },
    {
      name: "Self-Hosted Option",
      status: "Built",
      statusKind: "built",
      target: "Your Own Server or Home Lab",
      summary:
        "Prefer to keep your family's sync server under your own roof? Run SERA on your own hardware using our ready-made self-hosting setup.",
      highlight: "Full control of your data",
    },
    {
      name: "iPhone, iPad & Mac AutoFill",
      status: "Planned",
      statusKind: "planned",
      target: "Apple Devices",
      summary:
        "Native Apple apps with built-in iOS and macOS AutoFill are on the roadmap — designed to open your existing SERA vault seamlessly without starting over.",
      highlight: "Seamless future Apple support",
    },
  ],

  ROADMAP_PHASES: [
    {
      phase: "Phase I",
      label: "Completed · Core Vault",
      state: "complete",
      items: [
        "Private two-key vault engine where passwords never leave your device",
        "Spaces dashboard with grouped multi-account cards & easy Family sharing",
        "4-step setup wizard, printable Backup Cards & Chrome/Apple/1Password import",
        "Browser extension with protected autofill menu & two-step sign-in support",
        "Sign in on new computers using your phone's Face ID / Touch ID QR code",
        "Sera Legacy Mode, self-destructing Sera Drops, Travel Mode & Safety Checkup",
        "Full internal security review completed across app, extension & sync rules",
      ],
    },
    {
      phase: "Phase II",
      label: "In Progress · Early Preview",
      state: "current",
      items: [
        "Public preview live at legacycomputingservices.com/sera",
        "Simple cloud sync setup and everyday user guides",
        "Signed Windows & Mac desktop installers",
        "Chrome Web Store release for the browser extension",
        "Beta testing and migration guides",
      ],
    },
    {
      phase: "Phase III",
      label: "Planned Next",
      state: "planned",
      items: [
        "Native iPhone, iPad & Mac apps with Apple AutoFill",
        "Personal, Family & Small Business plans",
        "Public launch and general availability",
        "Independent third-party security review",
      ],
    },
  ],

  FAQS: [
    {
      id: "faq-zk",
      question: "Can Legacy Computing Services ever read my passwords?",
      answer:
        "No. Your Sera Password and printable Backup Card never leave your device. Every login, Space name, note, credit card, and shared link is locked on your device before it is ever saved or synced.",
    },
    {
      id: "faq-forgot",
      question: "What happens if I forget my Sera Password?",
      answer:
        "Because we never know your password, a normal 'reset password' email cannot unlock your vault. Instead, you can keep an optional paper Recovery Key in a safe, or use Family Assisted Reset — where an approved trusted contact sends you a one-time 15-minute code after confirming it's really you.",
    },
    {
      id: "faq-legacy",
      question: "If I set up Sera Legacy, can my family see everything right away?",
      answer:
        "No. You pick a 7-, 14-, or 30-day waiting period so you can cancel any request you didn't expect. Even after access is approved, anything you marked Keep Private stays behind a separate lock that Legacy Contacts can never open.",
    },
    {
      id: "faq-offline",
      question: "Do I have to use a cloud account, or can I run Sera offline or self-host?",
      answer:
        "Not at all. SERA works completely offline right inside your browser with no account required. If you want syncing across devices under your own roof, we also include a self-hosting option for your own server.",
    },
    {
      id: "faq-extension",
      question: "How does the browser extension protect logins from malicious websites?",
      answer:
        "The autofill menu is isolated from the webpage so malicious sites cannot read your options or trick you into filling. It only fills when you click on a verified HTTPS site, refuses unencrypted HTTP pages, and keeps unlocked logins out of disk storage.",
    },
    {
      id: "faq-status",
      question: "Is SERA publicly live yet?",
      answer:
        "Not yet — the core app is built and being tested while we finish signed desktop installers and early-access onboarding. Use the Early Access form above to hear first when beta access opens.",
    },
  ],
};

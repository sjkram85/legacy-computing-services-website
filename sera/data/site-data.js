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
    buildVersion: "1.0.10",
    stagingMode: false,
    stagingLabel: "Desktop Release Live",
    releaseManifestUrl: "https://downloads.legacycomputingservices.com/sera/manifest.json",
    downloads: {
      macArm64: "https://downloads.legacycomputingservices.com/sera/v1.0.10/Sera_1.0.10_aarch64.dmg",
      winSetup: "https://downloads.legacycomputingservices.com/sera/v1.0.10/Sera_1.0.10_x64-setup.exe",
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
      username: "alex@example.com",
      space: "personal",
      spaceName: "My Space",
      hasTotp: true,
      totpBaseSeed: 482917,
      maskedPassword: "••••••••••••••",
      note: "Primary Google account with 6-digit login code.",
    },
    {
      id: "google-jordan",
      service: "Google",
      label: "Jordan",
      username: "jordan@example.com",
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
      username: "family.bills@example.com",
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
      username: "mercer_household",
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
      username: "alex.dev",
      space: "personal",
      spaceName: "My Space",
      hasTotp: true,
      totpBaseSeed: 614820,
      maskedPassword: "••••••••••••••••",
      note: "Personal repositories and hardware key backup.",
    },
    {
      id: "metro-electric",
      service: "Metro Electric Utility",
      label: "Home Service",
      username: "acct-8841-mercer",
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
    email: "jordan@example.com",
    accountTitle: "Google (Jordan)",
    spaceName: "Family Space",
    otherAccounts: [
      { title: "Google (Personal)", email: "alex@example.com", spaceName: "My Space" },
      { title: "Google (Household)", email: "family.bills@example.com", spaceName: "Family Space" },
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
        title: "Metro Electric Utility",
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
        "Every login, credit card, note, and shared family folder is locked right on your phone or computer before it ever syncs. We can never read your passwords — and we can never hand over what we don't have.",
    },
    {
      title: "Separate locks for family spaces",
      body:
        "Shared household logins stay separate from your private accounts. Invite family members to a shared Space without opening the rest of your vault.",
    },
    {
      title: "Cleans up after itself",
      body:
        "Step away and SERA locks itself. Copy a password and it clears from your clipboard 30 seconds later so nothing sensitive sits around.",
    },
  ],

  PRICING_PLANS: [
    {
      id: "personal",
      name: "Personal",
      price: "$20",
      period: "/yr",
      tagline: "Simple, private password protection for one person across every device.",
      highlighted: false,
      legacyIncluded: false,
      legacyLabel: "Not included",
      legacyDetail: "Upgrade to Family ($40/yr) for Sera Legacy Mode.",
      features: [
        "1 user · Private My Space",
        "Windows, macOS & iOS native apps + browser extension",
        "Unlimited accounts, 6-digit login codes & Safety Check",
        "Password Rotation Reminders & local Smart Organize",
        "QR Sign-In, Travel Mode & self-destructing Send a Link",
        "Offline encrypted vault & 30-day Trash",
      ],
      ctaLabel: "Download & Start 14-Day Trial",
      ctaHref: "#downloads",
    },
    {
      id: "family",
      name: "Family",
      price: "$40",
      period: "/yr",
      tagline: "Shared household security with full Sera Legacy handoffs for loved ones.",
      highlighted: true,
      badge: "Includes Sera Legacy",
      legacyIncluded: true,
      legacyLabel: "Included (Full)",
      legacyDetail: "Up to 5 Legacy Contacts, 5 Sealed Legacy Access Cards & Guided Walkthrough.",
      features: [
        "Up to 5 household members",
        "Shared Family Space + up to 3 shared Spaces",
        "Full Sera Legacy Mode (Space-scoped handoffs)",
        "Up to 5 Legacy Contacts & 5 Sealed Legacy Access Cards",
        "Family Transfer Code password reset support",
        "Everything in Personal",
      ],
      ctaLabel: "Download & Start 14-Day Trial",
      ctaHref: "#downloads",
    },
    {
      id: "smb",
      name: "SMB / Business",
      price: "$40",
      period: "/user/yr",
      tagline: "Shared Team Spaces built for businesses—clean roles, no personal Legacy clutter.",
      highlighted: false,
      mspNote: "Included at $0 with Legacy Computing Services Managed IT",
      legacyIncluded: false,
      legacyLabel: "Not included",
      legacyDetail: "Built around shared Team Spaces & business permissions.",
      features: [
        "Seat-based annual licensing ($40/user/yr)",
        "Unlimited Team Spaces & Owner / Admin / Member roles",
        "Easy offboarding when someone leaves the team",
        "Private locks per team, separate from personal accounts & 30-day Trash",
      ],
      ctaLabel: "Ask About Team / Managed IT",
      ctaHref: "#staging-updates",
    },
  ],

  PLATFORMS: [
    {
      name: "Windows & Mac Desktop",
      status: "Live · v1.0.10",
      statusKind: "built",
      target: "Windows 10/11 & macOS (Apple Silicon)",
      summary:
        "Dedicated desktop apps with Windows Hello and Touch ID unlock, drag-and-drop Spaces, collapsible sidebar, local Smart Organize, and Password Rotation Reminders.",
      highlight: "Native Windows & Mac · Auto-updating",
    },
    {
      name: "Browser Extension",
      status: "Live · v1.0.10",
      statusKind: "built",
      target: "Chrome, Edge & Brave",
      summary:
        "Fills logins only when you click, remembers which sign-in button (Google, Apple, Microsoft) you used, handles two-step pages smoothly, unlocks with your Desktop app, and blocks unsafe sites.",
      highlight: "Click-only autofill · Protected menu",
    },
    {
      name: "iPhone & iPad (iOS)",
      status: "TestFlight",
      statusKind: "ready",
      target: "iOS 17+ with System AutoFill",
      summary:
        "Native iPhone & iPad app with Face ID unlock, built-in Codes (Authenticator) tab, quick-copy swipe actions, Remember SSO badges, and 1-tap QR pairing with your computer.",
      highlight: "Native iOS app + AutoFill",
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
      name: "Safari, Android & Linux",
      status: "In Progress / Planned",
      statusKind: "planned",
      target: "Safari · Android · Chromebooks",
      summary:
        "A native Safari extension is in active development, with an Android app and standalone extension support for Chromebooks and Linux planned next.",
      highlight: "Same private vault, no extra setup",
    },
  ],

  ROADMAP_PHASES: [
    {
      phase: "Phase I",
      label: "Completed · Core & Desktop",
      state: "complete",
      items: [
        "Two-key vault where your password and Backup Card never leave your device",
        "Windows & macOS Desktop apps (v1.0.10) with Windows Hello & Touch ID",
        "Browser extension for Chrome, Edge & Brave with Remember SSO & Desktop unlock",
        "Spaces with drag-and-drop, Move to…, collapsible sidebar & local Smart Organize",
        "Sera Legacy Mode, self-destructing links, Travel Mode & Rotation Reminders",
        "Hands-on security scans & fixes across desktop, extension & sync rules",
      ],
    },
    {
      phase: "Phase II",
      label: "In Progress · Mobile & Launch Polish",
      state: "current",
      items: [
        "iPhone & iPad TestFlight (built-in Codes tab, AutoFill & 1-tap QR pairing)",
        "Safari extension for macOS & iOS",
        "Official Apple notarization & Windows publisher signing (removes first-run warnings)",
        "Self-serve checkout & customer portal licensing",
      ],
    },
    {
      phase: "Phase III",
      label: "Planned Next",
      state: "planned",
      items: [
        "Public App Store release for iOS & Mac native AutoFill",
        "Android app & Windows 11 passkey support",
        "Chrome Web Store listing for one-click extension install",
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
      id: "faq-why",
      question: "Why build SERA when other password managers already exist?",
      answer:
        "Most password managers have gotten clunky and bloated with pop-ups, upsells, and features people never asked for. We could bore you with buzzwords about state-of-the-art encryption and security by design—and yes, a Certified Ethical Hacker leads the build with hands-on code scans at every major milestone. But the honest truth is simpler: we use SERA ourselves every day. We built it, we know how it works, and we wouldn't put our own families' passwords in it if we didn't trust it completely.",
    },
    {
      id: "faq-pricing",
      question: "Why is Sera Legacy included with Family ($40/yr)?",
      answer:
        "Sera Legacy is built for passing accounts and instructions to loved ones, so keeping it inside the Family plan keeps the lineup simple: Personal ($20/yr) is just for you, and Family ($40/yr) covers up to 5 people plus full Legacy handoffs. Even if you live alone and only want one trusted adult child or sibling covered for emergencies, Family is $40/yr total — less than most single-user password managers.",
    },
    {
      id: "faq-trial",
      question: "What happens if my 14-day trial ends or I cancel?",
      answer:
        "Your passwords are never held hostage. Sera switches to Read-Only Mode so every existing login stays readable, copyable, and exportable. Creating or editing new items simply requires an active yearly plan.",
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
      id: "faq-extension",
      question: "How does the browser extension stop shady websites from stealing logins?",
      answer:
        "The autofill menu stays walled off from the webpage, so a shady site can't read your options or trick you into filling. It only fills when you click on a real, secure HTTPS site—and keeps your unlocked logins strictly in memory, never saved loose on your drive.",
    },
    {
      id: "faq-status",
      question: "Can I try SERA today?",
      answer:
        "Yes. Windows and Mac (Apple Silicon) desktop apps and the browser extension are ready in the Downloads section above, and the iPhone app is rolling out in TestFlight. We're finishing official Apple notarization, Windows publisher signing, and self-serve checkout before opening the doors wide.",
    },
  ],
};

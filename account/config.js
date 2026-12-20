/**
 * Public configuration for the Unified Legacy Customer Account Portal (`/account/`).
 * Safe to publish — contains NO secrets, API keys, or customer records.
 *
 * Works on both:
 *   - https://legacycomputingservices.com/account/
 *   - https://legacybowlingacademy.com/account/   (set data-brand="lba" or ?brand=lba)
 */
window.LEGACY_ACCOUNT_CONFIG = {
  apiBaseUrl: 'https://legacy-control-center-api.legacycomputing.workers.dev',
  brands: {
    lcs: {
      key: 'lcs',
      name: 'Legacy Computing Services',
      portalTitle: 'My Legacy Account',
      subtitle: 'Your software licenses, receipts, support tickets, and full history across Legacy brands.',
      homeUrl: 'https://legacycomputingservices.com/',
      homeLabel: 'Back to Legacy Computing',
      supportEmail: 'scott@legacycomputingservices.com',
      logoSrc: '../assets/legacy-computing-shield.png',
      accent: '#18A2D6',
      defaultTab: 'overview',
      ctaUrl: 'https://legacycomputingservices.com/#contact',
      ctaLabel: 'Contact Support',
    },
    lba: {
      key: 'lba',
      name: 'Legacy Bowling Academy',
      portalTitle: 'My Academy & Legacy Account',
      subtitle: 'Your lessons, coaching requests, receipts, and purchases across the Legacy family.',
      homeUrl: 'https://legacybowlingacademy.com/',
      homeLabel: 'Back to Bowling Academy',
      supportEmail: 'scott@legacycomputingservices.com',
      logoSrc: '../assets/legacy-bowling-academy-logo.jpg',
      accent: '#0EA5E9',
      defaultTab: 'academy',
      ctaUrl: 'https://legacybowlingacademy.com/',
      ctaLabel: 'Book a Lesson',
    },
  },
};

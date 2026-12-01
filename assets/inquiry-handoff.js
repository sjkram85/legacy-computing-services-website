/* Public inquiry endpoint helper for Legacy Computing Services & Prism forms.
   Contains only public endpoint configuration — no secrets or private IDs. */
(function (root) {
  'use strict';

  var INQUIRY_URL = 'https://legacy-control-center-api.legacycomputing.workers.dev/api/public/inquiry';

  root.LCS_PORTAL = {
    inquiriesWebhookUrl: INQUIRY_URL
  };

  root.LCSPortal = {
    inquiryEndpoint: function (config) {
      var raw = config && config.inquiriesWebhookUrl ? String(config.inquiriesWebhookUrl).trim() : '';
      if (!raw || raw.indexOf('YOUR_') === 0) return { url: '', problem: '' };
      if (/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(raw)) {
        return { url: raw, problem: '' };
      }
      if (/^https:\/\/(?:[a-z0-9-]+\.)?legacycomputing\.workers\.dev\/api\/[a-z0-9/_-]+$/i.test(raw)
        || /^https:\/\/api\.legacycomputingservices\.com\/api\/[a-z0-9/_-]+$/i.test(raw)) {
        return { url: raw, problem: '' };
      }
      return {
        url: '',
        problem: 'The inquiry address in assets/inquiry-handoff.js must be a Cloudflare Worker API URL or Google Apps Script /exec URL.'
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

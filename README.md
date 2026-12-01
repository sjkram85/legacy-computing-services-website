# Legacy Computing Services

Static website for **Legacy Computing Services LLC** (Bel Air / Harford County, Maryland), owned by Scott.

The page is plain HTML, Tailwind from a CDN, and vanilla JavaScript. There is no framework, build step, or backend. `index.html` is one page with hash-routed views (`#services`, `#estimator`, `#about`, `#contact`). Copy and prices live in `js/site-data.js`.

## Preview locally

Open `index.html` in a browser, or serve this folder:

```bash
python3 -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

How to edit prices, services, and the other lists is in [docs/editing.md](docs/editing.md).

## Timeless Command Center

Internal staff operations have moved to the **Timeless Command Center** (`https://timeless.legacycomputingservices.com/`). Public inquiry forms on this static site submit via [assets/inquiry-handoff.js](assets/inquiry-handoff.js). Do not change the `CNAME` file.

## Homepage chat

A shield button at the bottom right can open a short assistant for questions about the company’s services. The Gemini API key is not in this repository. It stays in a Google Apps Script web app, and the homepage only stores that app’s public `/exec` URL in `window.LCS_CHAT_ENDPOINT` near the top of `index.html`. While that value is empty, the button is hidden. Setup is in [docs/chatbot-setup.md](docs/chatbot-setup.md).

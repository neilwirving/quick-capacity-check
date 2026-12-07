# Quick Capacity Check

A free, browser-local construction workflow diagnostic: **See whether faster drafting gets more work approved or just moves the queue.**

## Features (v1.0)

- **Instant Illustrative Queue Example:** Opens straight into the **AI Surge (Overload)** scenario (*10 drawings/week doubled to 20 with fixed reviewer hours*) showing **Drawings approved per week** and **Drawings still unfinished at week 12** side by side (stacked on mobile), with a one-click idempotent **Add 10 checking hours per week** lever and **Reset example** — no sign-in, email, or file upload required.
- **Full Workflow & Constraint Simulator (`Adjust assumptions`):** Collapsible controls exposing 5 construction workflow presets (Design Drawings, AI Surge, Submittals & RFIs, RAMS, Commercial CEs), 1-click **Intervention Recipes**, 12 plain-language workflow and intervention sliders (including **Reallocate / Add Weekly Checking Hours** and an explicit **Admission Cap**), optional user-supplied hourly rates (`GBP / USD / AUD`), shareable `#scenario=` links, 3 vector SVG flow charts, and a 5-step Theory of Constraints diagnosis.
- **Deterministic Mathematical Core:** Finite-window occupancy accounting (Little’s Law), scoped Kingman VUT ($\rho < 1$), transient overload conservation ($\rho \ge 1$), and a seeded deterministic discrete-event simulator (28 replications).
- **Visual Executive Capacity Brief:** Read-only live preview with embedded vector SVG charts and browser-local title customisation before collecting work email, role, and organisation type (with silent honeypot anti-spam protection and privacy-safe UTM/referrer attribution) to unlock Print/PDF, Markdown, JSON, and CSV templates.
- **Reversible Trace Analyser Module:** The local CSV/XLSX trace analyser components, parsers, CDE profiles, fixtures, and unit tests remain intact in the codebase behind the internal `SHOW_TRACE_ANALYSER` flag in `src/features.ts` (set to `false` for v1.0).

## Running locally

```bash
npm install
npm run dev
```

## Verification

```bash
npm run test       # Vitest unit tests (18 tests: analytical parity, DES invariants, trace metrics)
npm run typecheck  # Strict TypeScript check
npm run lint       # oxlint check
npm run build      # Production static bundle (xlsx remains lazy-chunked)
```

## V1.0 Deployment — Cloudflare Workers Static Assets (`capacity.bldgcertainty.com`)

This repository is configured with `wrangler.jsonc` and `worker/index.ts` for **Cloudflare Workers Static Assets** (`assets.directory: "./dist"` with `run_worker_first: ["/api/*"]` and custom domain `capacity.bldgcertainty.com`), matching the main `bldgcertainty.com` portfolio Worker.

1. **Cloudflare Workers Builds settings** (Cloudflare Dashboard → **Compute (Workers) → Workers & Pages → Create → Workers → Import a repository**):
   - **Repository:** `neilwirving/quick-capacity-check`
   - **Production branch:** `main`
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - **Node version:** `22` (via `NODE_VERSION=22` if needed)
2. **Custom domain & DNS:**
   - `wrangler.jsonc` declares `"routes": [{ "pattern": "capacity.bldgcertainty.com", "custom_domain": true }]`.
   - On first deploy, Cloudflare automatically provisions the DNS record and TLS certificate for `capacity.bldgcertainty.com` on the `bldgcertainty.com` zone.
3. **Production security, portfolio link & social metadata included in `dist/`:**
   - `public/_headers` (Workers Static Assets security headers + immutable caching for `/assets/*`)
   - `public/robots.txt`
   - `public/og-card.png` (1200×630 V1.0 architectural preview card referenced via `https://capacity.bldgcertainty.com/og-card.png` in `index.html`)
   - `.env.production` (defaults `VITE_PORTFOLIO_URL=https://bldgcertainty.com` and `VITE_PORTFOLIO_LABEL=bldgcertainty.com`; override in Workers Builds variables if needed)

### Email Lead Capture — Option A (Built-in Worker `/api/lead` with Resend)
Leave `VITE_LEAD_WEBHOOK_URL` blank and set runtime secrets/variables on the `quick-capacity-check` Worker (`npx wrangler secret put <NAME>` or **Worker → Settings → Variables and Secrets**):
```env
RESEND_API_KEY=re_xxxxxxxxxxxxx
LEAD_NOTIFY_EMAIL=you@bldgcertainty.com
LEAD_FROM_EMAIL=Quick Capacity Check <noreply@bldgcertainty.com>
# Optional CRM/Make/Zapier forwarder:
LEAD_FORWARD_WEBHOOK_URL=https://hook.eu2.make.com/xxxxxxxxxxxxx
# Optional booking link for automated user confirmation email (LEAD_BRAND_NAME defaults in wrangler.jsonc):
LEAD_CONSULT_URL=https://cal.com/your-booking-link
```
> **DNS note for `bldgcertainty.com`:** Before sending via Resend from an `@bldgcertainty.com` address, add Resend's verified DKIM/SPF DNS records (or use a dedicated sending subdomain such as `mail.bldgcertainty.com`) because the root zone uses strict SPF (`v=spf1 -all`) and DMARC (`p=reject`).

### Email Lead Capture — Option B (External Webhook: Formspree / Make / HubSpot)
```env
VITE_LEAD_WEBHOOK_URL=https://formspree.io/f/your-form-id
```

### Optional Portfolio, Walkthrough & Analytics Variables (Build-Time)
```env
VITE_CONSULT_URL=https://cal.com/your-booking-link
VITE_PORTFOLIO_URL=https://bldgcertainty.com
VITE_PORTFOLIO_LABEL=bldgcertainty.com
VITE_WALKTHROUGH_VIDEO_URL=https://www.loom.com/share/your-video-id
VITE_CF_ANALYTICS_TOKEN=your-cloudflare-web-analytics-token
```

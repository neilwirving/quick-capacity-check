# Quick Capacity Check

A free, browser-local construction workflow diagnostic: **see whether faster drafting gets more work approved or just moves the queue.**

**Live app:** [capacity.bldgcertainty.com](https://capacity.bldgcertainty.com) · **Version:** `v1.0.0` · **Portfolio:** [bldgcertainty.com](https://bldgcertainty.com)

[![Quick Capacity Check — Illustrative 12-Week Queue Comparison](public/og-card.png)](https://capacity.bldgcertainty.com/)

---

## Why This Exists

Before investing in AI drafting tools, construction and infrastructure leaders need an honest answer to one practical operational question:

> **Will speeding up drafting actually get usable drawings, submittals, RFIs, RAMS, or commercial claims approved sooner—or will it simply pile work onto busy reviewers and rework loops?**

Quick Capacity Check models that trade-off directly in the browser using **time-and-flow metrics** (hours, working days at p50 and p90, accepted throughput per week, and reviewer utilisation)—with zero fabricated ROI percentages and zero project data leaving the user's device. Optional hourly rates (`GBP / USD / AUD`) remain strictly user-supplied.

---

## What’s Included in V1.0

- **Instant Illustrative Opening Simulation:** Fresh visits to [capacity.bldgcertainty.com](https://capacity.bldgcertainty.com) open straight into the **AI Surge (Overload)** scenario (*10 drawings/week doubled to 20 with fixed reviewer hours*), comparing **Drawings approved per week** and **Drawings still unfinished at week 12** side by side (stacked on mobile). Includes one-click **Add 10 checking hours per week** and **Reset example** controls—no sign-in, email, or file upload required.
- **Full Workflow & Constraint Simulator (`Adjust assumptions`):**
  - **5 construction workflow presets:** *Design Drawings*, *AI Surge (Overload)*, *Submittals & RFIs*, *RAMS / Method Statements*, and *Commercial CEs*.
  - **One-click Intervention Recipes:** *AI Drafting Only (−50%)*, *AI + Volume Surge (+50%)*, *AI + Pre-Screen & Triage*, *Reinvest Saved Hours in Checking*, and *Baseline Only* reset.
  - **12 plain-language sliders + explicit Admission Cap:** Weekly arrivals, drafting hours, hands-on review hours, authorised reviewers, dedicated checking hours per reviewer, first-pass acceptance rate, workload volatility, AI drafting time saved, extra drafts/options submitted, pre-submission checks, smart routing/review assistance, reallocated/added weekly checking hours, and an optional weekly admission cap (openly reporting held-back items as displaced external backlog).
  - **Visual & shareable outputs:** Optional user-supplied hourly rates (`GBP / USD / AUD`), shareable `#scenario=` links, 3 dependency-free vector SVG charts (*Stage Waterfall*, *12-Week Backlog Trajectory*, and *Utilisation Knee*), and a 5-step Theory of Constraints diagnosis.
- **Visual Executive Capacity Brief:** Live read-only preview with embedded vector SVG charts and browser-local title/team customisation. Entering a work email, role, and organisation type (with silent honeypot anti-spam protection, UK GDPR consent, privacy-safe UTM/referrer attribution, and graceful offline fallback) unlocks:
  - **Print / Save as PDF** (dedicated A4/Letter `@media print` brief with vector charts)
  - **Markdown memo (`.md`)** and **JSON snapshot (`.json`)**
  - **CDE & Event CSV Templates** (`case-register-template.csv` and `timestamped-event-log-template.csv`)
- **Deterministic Mathematical Core:**
  - Always separates three distinct outcomes: *(1) local authoring effort saved*, *(2) elapsed working days to usable release (p50 & p90)*, and *(3) accepted throughput per week*.
  - Finite-window occupancy accounting (Little’s Law), retaining partial residence of open/right-censored cases rather than dropping unfinished items.
  - Scoped Kingman VUT wait approximation (`ρ < 1` only), switching to transient backlog-growth conservation arithmetic when offered load reaches or exceeds capacity (`ρ ≥ 1`) while reporting offered load separately from actual reviewer busy fraction (capped at 100%).
  - Seeded deterministic discrete-event simulator (`Mulberry32` + Gamma distributions, 28 common-random-number replications, multi-server review pool, rework loops, and explicit displaced backlog under WIP caps).
- **Reversible Local Trace Analyser (Hidden in V1.0):** The client-side CSV/XLSX workflow trace analyser—including Aconex, Procore, Autodesk ACC, and Viewpoint CDE profiles, UK/US date-order detection, lazy-loaded SheetJS Excel parsing, mass-balance auditing, and simulator calibration—remains intact and unit-tested behind the internal `SHOW_TRACE_ANALYSER = false` flag in [`src/features.ts`](src/features.ts).

---

## Privacy & Browser-Local Architecture

- **100% browser-local calculations:** Queueing maths, discrete-event simulation, scenario encoding, and PDF/Markdown/JSON brief generation execute client-side in TypeScript with zero LLM calls.
- **Zero project data transmitted:** Custom brief titles, simulator parameters, and any local register/CSV inputs are never sent to `/api/lead` or analytics endpoints. Only the user-submitted contact fields, selected workflow label, diagnosed constraint summary, and optional UTM/referrer host are sent when unlocking the Executive Brief.

---

## Repository Structure

```text
quick-capacity-check/
├── index.html                  # Canonical & Open Graph metadata for capacity.bldgcertainty.com
├── wrangler.jsonc              # Cloudflare Workers Static Assets & custom domain config
├── vite.config.ts              # Vite build config (base: './' for subdomain & subpath portability)
├── .env.example                # Documented lead-capture, portfolio & analytics variables
├── .env.production             # Public production defaults (links to bldgcertainty.com)
├── public/
│   ├── _headers                # Security headers & immutable /assets/* cache rules
│   ├── og-card.png             # 1200×630 architectural preview card
│   ├── favicon.svg             # Branded bar-gauge SVG icon
│   └── robots.txt              # Search crawler policy
├── worker/
│   ├── index.ts                # Cloudflare Worker entrypoint (ASSETS + POST /api/lead)
│   └── __tests__/index.test.ts # Worker routing, validation, honeypot & Resend tests
├── src/
│   ├── features.ts             # Internal V1.0 feature flag (SHOW_TRACE_ANALYSER = false)
│   ├── engine/                 # Analytical maths, deterministic DES, presets & TOC diagnosis
│   ├── trace/                  # Local CSV/XLSX parser, CDE profiles & mass-balance metrics
│   ├── components/             # Simulator UI, vector SVG charts, print brief & export modals
│   ├── utils/                  # Lead adapter, Markdown exporter, URL state & safe analytics
│   └── styles/                 # Design tokens, base typography, layout & @media print CSS
├── functions/api/lead.ts       # Legacy Cloudflare Pages Function adapter
└── api/lead.ts                 # Legacy Vercel Serverless Function adapter
```

---

## Local Development

Requires **Node.js 22+**.

```bash
npm install
npm run dev
```

Additional development commands:

```bash
npm run preview     # Preview the production Vite build locally
npm run cf-typegen  # Regenerate worker-configuration.d.ts after editing wrangler.jsonc
```

## Verification

Run all four checks before committing:

```bash
npm run test       # Vitest unit tests (23 tests: analytical, DES, trace metrics & Worker API)
npm run typecheck  # Strict TypeScript check (tsc -b --noEmit)
npm run lint       # oxlint check (0 warnings, 0 errors)
npm run build      # Production static bundle (verifies xlsx remains lazy-chunked)
```

---

## V1.0 Deployment — Cloudflare Workers Static Assets

The production site at **[https://capacity.bldgcertainty.com](https://capacity.bldgcertainty.com)** is deployed via **Cloudflare Workers Static Assets** using [`wrangler.jsonc`](wrangler.jsonc) and [`worker/index.ts`](worker/index.ts) (`assets.directory: "./dist"` with `run_worker_first: ["/api/*"]`), matching the main [bldgcertainty.com](https://bldgcertainty.com) portfolio Worker.

1. **Cloudflare Workers Builds settings** (Cloudflare Dashboard → **Compute (Workers) → Workers & Pages → Create → Workers → Import a repository**):
   - **Repository:** `neilwirving/quick-capacity-check`
   - **Production branch:** `main`
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
   - **Node version:** `22` (`NODE_VERSION=22`)
2. **Custom domain & DNS:**
   - `wrangler.jsonc` declares `"routes": [{ "pattern": "capacity.bldgcertainty.com", "custom_domain": true }]`.
   - Cloudflare automatically provisions the DNS record and TLS certificate for `capacity.bldgcertainty.com` on the `bldgcertainty.com` zone on deploy.
3. **Production metadata & caching bundled in `dist/`:**
   - `public/_headers` — security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) and immutable caching for `/assets/*`.
   - `public/robots.txt` — crawler rules.
   - `public/og-card.png` — 1200×630 V1.0 preview card referenced via `https://capacity.bldgcertainty.com/og-card.png` in `index.html`.
   - `.env.production` — sets `VITE_PORTFOLIO_URL=https://bldgcertainty.com` and `VITE_PORTFOLIO_LABEL=bldgcertainty.com` by default (overridable in Workers Builds variables).

---

## Configuration & Environment Variables

See [`.env.example`](.env.example) for the full template.

### Lead Capture — Option A: Built-in Worker `POST /api/lead` (Recommended)

Leave `VITE_LEAD_WEBHOOK_URL` unset and configure runtime secrets/variables on the `quick-capacity-check` Worker (`npx wrangler secret put <NAME>` or **Worker → Settings → Variables and Secrets**). `LEAD_BRAND_NAME` defaults to `"Quick Capacity Check"` in `wrangler.jsonc`.

```env
RESEND_API_KEY=re_xxxxxxxxxxxxx
LEAD_NOTIFY_EMAIL=you@bldgcertainty.com
LEAD_FROM_EMAIL=Quick Capacity Check <noreply@bldgcertainty.com>

# Optional CRM / Make / Zapier JSON forwarder:
LEAD_FORWARD_WEBHOOK_URL=https://hook.eu2.make.com/xxxxxxxxxxxxx

# Optional consultation link & confirmation email toggle (defaults to enabled with verified sender):
LEAD_CONSULT_URL=https://cal.com/your-booking-link
LEAD_SEND_USER_CONFIRMATION=true
```

> **DNS note for `bldgcertainty.com`:** Before sending via Resend from an `@bldgcertainty.com` address, add Resend's verified DKIM/SPF DNS records (or use a dedicated sending subdomain such as `mail.bldgcertainty.com`) because the root zone enforces strict SPF (`v=spf1 -all`) and DMARC (`p=reject`).

### Lead Capture — Option B: External Form Endpoint

To bypass `/api/lead` and post directly to Formspree, Make, Zapier, or HubSpot, set this build-time variable:

```env
VITE_LEAD_WEBHOOK_URL=https://formspree.io/f/your-form-id
```

### Optional Build-Time Branding, Portfolio, Walkthrough & Analytics

```env
VITE_PORTFOLIO_URL=https://bldgcertainty.com
VITE_PORTFOLIO_LABEL=bldgcertainty.com
VITE_BRAND_NAME=Quick Capacity Check
VITE_CONSULT_URL=https://cal.com/your-booking-link
VITE_WALKTHROUGH_VIDEO_URL=https://www.loom.com/share/your-video-id
VITE_CF_ANALYTICS_TOKEN=your-cloudflare-web-analytics-token
VITE_FUNNEL_WEBHOOK_URL=https://your-funnel-endpoint.example/events
```

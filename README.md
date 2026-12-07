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

## V1.0 Deployment — Cloudflare Pages (`capacity.bldgcertainty.com`)

1. **Cloudflare Pages build settings:**
   - **Repository:** `neilwirving/quick-capacity-check`
   - **Production branch:** `main`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Node version:** `22` (via `NODE_VERSION=22` if needed)
2. **Custom domain & DNS:**
   - Add custom domain `capacity.bldgcertainty.com` in the Cloudflare Pages project (**Custom domains**).
   - Cloudflare creates/validates the proxied `CNAME` record pointing `capacity` → `<project>.pages.dev` on the `bldgcertainty.com` zone.
3. **Production security & social metadata included in `dist/`:**
   - `public/_headers` (Cloudflare Pages security headers + immutable caching for `/assets/*`)
   - `public/robots.txt`
   - `public/og-card.png` (1200×630 V1.0 architectural preview card referenced via `https://capacity.bldgcertainty.com/og-card.png` in `index.html`)

### Email Lead Capture — Option A (Built-in Cloudflare Pages Function `/api/lead` with Resend)
Leave `VITE_LEAD_WEBHOOK_URL` blank and set server-side environment variables in Cloudflare Pages:
```env
RESEND_API_KEY=re_xxxxxxxxxxxxx
LEAD_NOTIFY_EMAIL=you@bldgcertainty.com
LEAD_FROM_EMAIL=Quick Capacity Check <noreply@bldgcertainty.com>
# Optional CRM/Make/Zapier forwarder:
LEAD_FORWARD_WEBHOOK_URL=https://hook.eu2.make.com/xxxxxxxxxxxxx
# Optional branding & booking link for automated user confirmation email:
LEAD_BRAND_NAME=Quick Capacity Check
LEAD_CONSULT_URL=https://cal.com/your-booking-link
```

### Email Lead Capture — Option B (External Webhook: Formspree / Make / HubSpot)
```env
VITE_LEAD_WEBHOOK_URL=https://formspree.io/f/your-form-id
```

### Optional Portfolio, Walkthrough & Analytics Variables
```env
VITE_CONSULT_URL=https://cal.com/your-booking-link
VITE_PORTFOLIO_URL=https://bldgcertainty.com
VITE_PORTFOLIO_LABEL=bldgcertainty.com
VITE_WALKTHROUGH_VIDEO_URL=https://www.loom.com/share/your-video-id
VITE_CF_ANALYTICS_TOKEN=your-cloudflare-web-analytics-token
```

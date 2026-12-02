# Quick Capacity Check

A free, browser-local construction workflow diagnostic that helps delivery, technical, commercial and digital leaders see **where their real capacity constraint sits** before investing in AI drafting or automation tools.

## Features (v0.2)

- **Mode A — Queue & Constraint Simulator:** Compares *local authoring effort saved*, *elapsed days to usable release (p50/p90)*, and *accepted throughput/week*. Includes 1-click **Intervention Recipes** (AI Drafting Only, AI + Volume Surge, AI + Pre-Screen & Triage, Reinvest Saved Hours in Checking), a **reallocate / add weekly review hours** lever, sticky outcome KPIs, finite-window occupancy accounting (Little’s Law), scoped Kingman VUT ($\rho < 1$), transient backlog conservation ($\rho \ge 1$), and a seeded deterministic discrete-event simulator.
- **Mode B — 20–30 Case Workflow Trace Analyser:** Parses anonymised CSV/XLSX project registers or timestamped event logs **100% locally in the browser**—zero project data is ever uploaded. Includes one-click **CDE export profiles** (**Aconex**, **Procore**, **Autodesk Construction Cloud**, **Viewpoint**), automatic **UK/US date order detection** (`DD/MM/YYYY` vs `MM/DD/YYYY`), multi-sheet Excel selection, vector SVG stage & cycle-time charts, trace-derived constraint diagnosis, and transparent reviewer calibration into Mode A.
- **Visual Executive Capacity Brief & Day-One Email Capture:** Offers a **read-only live preview** with embedded vector SVG charts and browser-local title customisation before collecting work email, role, and organisation type (with silent honeypot anti-spam protection and privacy-safe UTM/referrer attribution) to unlock Print/PDF, Markdown, JSON, and CSV templates.
- **Launch & Portfolio Polish:** Compact above-the-fold layout, env-driven 60-second walkthrough video modal (Loom/YouTube/Vimeo/MP4 with visual fallback), configurable "Back to Portfolio" link, 1200×630 architectural Open Graph social preview card (`public/og-card.png`), and zero-cookie Cloudflare Web Analytics + privacy-safe funnel event hooks.

## Running locally

```bash
npm install
npm run dev
```

## Verification

```bash
npm run test       # Vitest unit tests (queueing parity, DES invariants, CDE/date/trace metrics)
npm run typecheck  # Strict TypeScript check
npm run lint       # oxlint check
npm run build      # Production static bundle (xlsx lazy-loaded)
```

## Deployment & Environment Setup (Cloudflare Pages / Vercel)

Deploy straight to **Cloudflare Pages** or **Vercel** (`npm run build`, output directory `dist`). See `.env.example` for every optional setting:

### Email Lead Capture — Option A (Fastest: Formspree / Make / HubSpot)
```env
VITE_LEAD_WEBHOOK_URL=https://formspree.io/f/your-form-id
```

### Email Lead Capture — Option B (Built-in Serverless `/api/lead` with Resend)
Leave `VITE_LEAD_WEBHOOK_URL` blank and set server-side environment variables in your host dashboard:
```env
RESEND_API_KEY=re_xxxxxxxxxxxxx
LEAD_NOTIFY_EMAIL=you@yourdomain.co.uk
LEAD_FROM_EMAIL=Quick Capacity Check <noreply@yourdomain.co.uk>
# Optional CRM/Make/Zapier forwarder:
LEAD_FORWARD_WEBHOOK_URL=https://hook.eu2.make.com/xxxxxxxxxxxxx
# Optional branding & booking link for automated user confirmation email:
LEAD_BRAND_NAME=Quick Capacity Check
LEAD_CONSULT_URL=https://cal.com/your-booking-link
```

### Optional Portfolio, Walkthrough & Analytics Variables
```env
VITE_CONSULT_URL=https://cal.com/your-booking-link
VITE_PORTFOLIO_URL=https://your-portfolio-domain.co.uk
VITE_PORTFOLIO_LABEL=Back to Portfolio
VITE_WALKTHROUGH_VIDEO_URL=https://www.loom.com/share/your-video-id
VITE_CF_ANALYTICS_TOKEN=your-cloudflare-web-analytics-token
```

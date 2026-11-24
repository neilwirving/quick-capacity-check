# Quick Capacity Check

A free, browser-local construction workflow diagnostic that helps delivery, technical, commercial and digital leaders see **where their real capacity constraint sits** before investing in AI drafting or automation tools.

## Features

- **Mode A — Queue & Constraint Simulator:** Compares *local authoring effort saved*, *elapsed days to usable release (p50/p90)*, and *accepted throughput/week*. Uses finite-window occupancy accounting (Little’s Law), scoped Kingman VUT ($\rho < 1$), transient backlog conservation ($\rho \ge 1$), and a seeded deterministic discrete-event simulator supporting multi-reviewer pools, rework loops, admission caps (explicitly tracking displaced external backlog), pre-screen quality lifts, and review triage.
- **Mode B — 20–30 Case Workflow Trace Analyser:** Parses anonymised CSV/XLSX project registers (Aconex, Procore, Autodesk Construction Cloud, Viewpoint, Excel) or timestamped event logs **100% locally in the browser**—zero project data is ever uploaded. Computes flow conservation, finite-window Little check, open-case ageing, rework loops, discipline breakdowns, and one-click simulator seeding.
- **Executive Capacity Brief & Day-One Email Capture:** Collects work email, role, and organisation type via an inline capture card and export modal to unlock a printable A4/Letter PDF brief, Markdown memo, JSON snapshot, and downloadable CSV templates.

## Running locally

```bash
npm install
npm run dev
```

## Verification

```bash
npm run test       # Vitest unit tests (queueing parity, DES invariants, CSV/event-log metrics)
npm run typecheck  # Strict TypeScript check
npm run lint       # oxlint check
npm run build      # Production static bundle (xlsx lazy-loaded)
```

## Collecting Emails from Day One (Deployment Setup)

Deploy straight to **Cloudflare Pages** or **Vercel** (`npm run build`, output directory `dist`). Choose either email-capture option below (see `.env.example`):

### Option A — Fastest (Zero Backend: Formspree / Make / HubSpot)
Set one build environment variable in Cloudflare Pages or Vercel:
```env
VITE_LEAD_WEBHOOK_URL=https://formspree.io/f/your-form-id
```

### Option B — Built-in Serverless Endpoint (`/api/lead`)
Both `functions/api/lead.ts` (Cloudflare Pages) and `api/lead.ts` (Vercel) are included out of the box. Leave `VITE_LEAD_WEBHOOK_URL` blank and set these server-side environment variables in your host dashboard:
```env
RESEND_API_KEY=re_xxxxxxxxxxxxx
LEAD_NOTIFY_EMAIL=you@yourdomain.co.uk
LEAD_FROM_EMAIL=Quick Capacity Check <noreply@yourdomain.co.uk>
# Optional CRM/Make/Zapier forwarder:
LEAD_FORWARD_WEBHOOK_URL=https://hook.eu2.make.com/xxxxxxxxxxxxx
```

Optional CTA link in the unlocked Executive Brief modal:
```env
VITE_CONSULT_URL=https://cal.com/your-booking-link
```

# Project Context — Quick Capacity Check

*Seed document for the standalone **Quick Capacity Check** Antigravity project.*

## 1. Strategic Context & Target Audience

**Quick Capacity Check** is the flagship free web lead magnet supporting a construction advisory / **Capacity Company** proposition: helping construction and infrastructure firms expand real delivery capacity through workflow design, governed context, proportionate assurance, and bounded AI—rather than chasing hype or buying unmeasured software licences.

- **Primary users:** Operations Directors, Technical/Design Directors, Commercial/QS Directors, Managing Directors/Partners, and BIM/Digital/Information Management Leads across main contractors, engineering consultancies, specialist subcontractors, and infrastructure clients (UK, US, Australia/NZ).
- **Commercial job of the tool:**
  1. Deliver genuine, immediate standalone operational value (ungated Mode A simulator + ungated Mode B local CSV/XLSX trace).
  2. Demonstrate system-level rigour that separates the brand from generic AI vendors.
  3. Capture qualified work emails, roles, organisation types, and diagnosed constraints when users unlock their **Executive Capacity Brief (Print/PDF + Markdown + JSON)** and **CDE 30-Case CSV Templates**.
  4. Bridge naturally into a paid live workflow baseline, bottleneck intervention, or capacity-operating-model engagement.

---

## 2. Current Implementation Architecture

```text
quick-capacity-check/
├── AGENTS.md                         # Project operating rules (auto-loaded in Antigravity)
├── README.md                         # Setup & Cloudflare/Vercel deployment guide
├── .env.example                      # Lead-capture & CTA environment variables
├── index.html                        # SEO metadata, Google Fonts, branded SVG favicon
├── vite.config.ts                    # base: './', allowedHosts: true for dev/preview
├── public/
│   └── favicon.svg                   # Architectural teal/amber/slate bar-gauge icon
├── functions/api/lead.ts             # Cloudflare Pages Function: POST /api/lead
├── api/lead.ts                       # Vercel Serverless Function: POST /api/lead
├── docs/
│   └── PROJECT-CONTEXT.md            # This hand-off & roadmap document
└── src/
    ├── App.tsx                       # Masthead, plain-language intro, Mode A/B shell
    ├── styles/
    │   ├── tokens.css                # Architectural paper & slate design tokens
    │   ├── base.css                  # Typography, reset, custom range sliders
    │   ├── components.css            # Layout, charts, How-To strip, inline lead card
    │   └── print.css                 # A4/Letter @media print Executive Brief styles
    ├── engine/
    │   ├── types.ts                  # Simulator, analytical, and diagnosis types
    │   ├── analytical.ts             # Little occupancy area, scoped Kingman VUT, overload conservation
    │   ├── desSimulator.ts           # Seeded Mulberry32 + Gamma DES (28 reps, CRN, multi-server, rework, WIP cap)
    │   ├── presets.ts                # 5 construction presets (Drawings, AI Surge, RFIs, RAMS, Commercial CEs)
    │   ├── tocDiagnosis.ts           # 7 constraint classes + Goldratt 5 focusing steps + falsifier checks
    │   └── __tests__/                # Analytical parity & DES invariant Vitest suites
    ├── trace/
    │   ├── schema.ts                 # Normalised trace case, mass-balance, and audit types
    │   ├── parser.ts                 # Client-side CSV (PapaParse) + lazy-loaded XLSX (SheetJS) + column mapper
    │   ├── metrics.ts                # Mass balance, Little finite-window check, quantiles, ageing, simulator seeding
    │   ├── syntheticFixture.ts       # Sample 28-case submittal register + blank CSV templates
    │   └── __tests__/                # Trace parser & metrics Vitest suite
    ├── components/
    │   ├── HowToStrip.tsx            # Collapsible 3-step onboarding strip (Mode A & Mode B)
    │   ├── SimulatorView.tsx         # Mode A workspace (12 plain-language sliders, 3 outcomes, charts, TOC)
    │   ├── Charts.tsx                # Custom vector SVG charts (Waterfall, 12-Wk Backlog, Utilisation Knee)
    │   ├── TraceAnalyserView.tsx     # Mode B workspace (Why/What-to-export guide, dropzone, audit tables)
    │   ├── ColumnMapperModal.tsx     # Interactive header matcher with 4-row local preview
    │   ├── InlineLeadCard.tsx        # Inline email capture card below diagnosis (with GDPR consent)
    │   ├── BriefExportModal.tsx      # Gated export modal (PDF print, Markdown, JSON, CSV template pack)
    │   ├── PrintableBrief.tsx        # Dedicated print-only Executive Capacity Brief layout
    │   └── MethodologyDrawer.tsx     # Slide-over explaining equations, counter-cases & privacy
    └── utils/
        ├── leadAdapter.ts            # Posts to VITE_LEAD_WEBHOOK_URL or /api/lead with graceful fallback
        ├── briefExporter.ts          # Markdown brief generator & browser file download helper
        └── urlState.ts               # Encodes Mode A parameters in URL hash (excludes uploaded trace data)
```

---

## 3. Cloudflare Pages Deployment Plan

The tool is intended to be hosted on **Cloudflare Pages**, linked from the author's separate portfolio site (also on Cloudflare).

- **Recommended URL:** Dedicated subdomain such as `https://capacity.<portfolio-domain>` (allows `/api/lead` Cloudflare Pages Function to work automatically with zero CORS friction).
- **Cloudflare Pages build settings:**
  - Repository: `neilwirving/quick-capacity-check`
  - Production branch: `main`
  - Build command: `npm run build`
  - Output directory: `dist`
- **Environment variables to set in Cloudflare Pages:**
  - **Path A (built-in serverless `/api/lead` — recommended):**
    - `RESEND_API_KEY` (server-side secret)
    - `LEAD_NOTIFY_EMAIL` (your destination inbox)
    - `LEAD_FROM_EMAIL` (verified Resend sender domain)
    - `LEAD_FORWARD_WEBHOOK_URL` *(optional — forward JSON leads into Make / HubSpot / Airtable / Notion)*
  - **Path B (external form endpoint):**
    - `VITE_LEAD_WEBHOOK_URL` *(e.g. Formspree URL)*
  - **Optional CTA link:**
    - `VITE_CONSULT_URL` *(booking link rendered inside the unlocked Executive Brief modal)*

---

## 4. Current Baseline & Verification Status (v0.2)

As of v0.2 release:
- **Tests:** 18/18 Vitest unit tests passing (`analytical.test.ts`, `desSimulator.test.ts`, `metrics.test.ts` — including review-hour reallocation, CDE header profiles, UK/US date detection, trace diagnosis, and Mode B→A calibration).
- **Static checks:** `tsc -b --noEmit` (0 errors) and `oxlint` (0 warnings, 0 errors).
- **Bundle:** `dist/assets/index-*.js` ~124 kB gzipped; `xlsx` lazy-loaded in a separate ~141 kB gzipped chunk only when a user drops an Excel file.
- **Delivered in v0.2:**
  - Compact above-the-fold editorial header, collapsed 3-step guide with 60-second walkthrough video modal (`WalkthroughModal.tsx`), sticky Mode A 3-outcome KPIs, and 1-click Intervention Recipes.
  - Plain construction language across Mode A/B UI and charts, plus new **Reallocate / Add Weekly Checking Hours** intervention lever (`extraReviewHoursPerWeek`).
  - One-click **CDE column-mapping profiles** (Aconex, Procore, Autodesk ACC, Viewpoint), automatic **UK/US date order detection**, multi-sheet Excel picker, Mode B SVG visualisations (`TraceStageBreakdownChart`, `TraceCycleDistributionChart`), real trace-derived constraint diagnosis, and transparent Mode B→A reviewer calibration.
  - **Visual Executive Brief** with embedded vector SVG charts in `PrintableBrief.tsx`, live read-only preview before email gating, browser-local title/team customisation, synced unlock state, silent anti-spam honeypot, privacy-safe UTM/referrer attribution, and automated Resend user confirmation email.
  - Portfolio link (`VITE_PORTFOLIO_URL`), 1200×630 architectural Open Graph social preview card (`public/og-card.png`), and env-driven Cloudflare Web Analytics + zero-project-data funnel event dispatcher (`src/utils/analytics.ts`).

---

## 5. V1.0 Release Baseline (`capacity.bldgcertainty.com`)

Prepared for production deployment on **Cloudflare Pages** as `https://capacity.bldgcertainty.com/`:
- **Single-simulator public experience:** Internal flag `SHOW_TRACE_ANALYSER = false` (`src/features.ts`) hides the Mode B tab, file-upload entry points, and all Mode A / Mode B public copy while preserving every Mode B component, parser, fixture, and unit test intact.
- **Immediate value above the fold:** Fresh visits (no saved `#scenario=` link) open directly on the `AI Surge (Overload)` preset with the illustrative 10 → 20 drawings setup, two headline results first (*Drawings approved per week* and *Drawings still unfinished at week 12*), an idempotent *Add 10 checking hours per week* button, *Reset example*, and all other inputs tucked under collapsible *Adjust assumptions*. Incoming valid `#scenario=` links remain preserved.
- **Subdomain production assets:** Added `public/_headers` (Cloudflare Pages security & immutable `/assets/*` caching), `public/robots.txt`, canonical + absolute `https://capacity.bldgcertainty.com/og-card.png` metadata in `index.html`, and a regenerated V1.0 1200×630 `public/og-card.png`.
- **Verification:** 18/18 Vitest unit tests, `tsc -b --noEmit` (0 errors), `oxlint` (0 warnings/errors), `npm run build` (`xlsx` lazy-chunked at ~141 kB gzip), and clean `390px` mobile + `1280px` desktop browser QA all passing.

---

## 6. Recommended Next Roadmap (v1.1+)

1. **Live Cloudflare Pages & Lead Verification:** Push `main` to deploy on `capacity.bldgcertainty.com`, configure `RESEND_API_KEY`, `LEAD_NOTIFY_EMAIL`, `LEAD_FROM_EMAIL`, `VITE_PORTFOLIO_URL=https://bldgcertainty.com`, `VITE_CONSULT_URL`, and `VITE_CF_ANALYTICS_TOKEN`, and verify end-to-end `/api/lead` delivery.
2. **Record & Wire Walkthrough Video:** Record the 60–75s launch walkthrough and set `VITE_WALKTHROUGH_VIDEO_URL` in Cloudflare Pages to activate the embedded video player inside `WalkthroughModal.tsx`.
3. **Optional Mode B Re-Activation:** Flip `SHOW_TRACE_ANALYSER = true` in `src/features.ts` whenever ready to expose the local CSV/XLSX workflow trace analyser publicly.
4. **Lead-Magnet Suite Expansion (Future):** Reuse the shared architectural design tokens, SVG chart primitives, and lead adapter if expanding into companion diagnostics (*Automation Decision Matrix*, *Whole-Handover Economics Calculator*, *Shadow IT Governance Compass*).



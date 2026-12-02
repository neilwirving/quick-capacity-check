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

## 4. Current Baseline & Verification Status

As of hand-off (2026-12-02):
- **Tests:** 14/14 Vitest unit tests passing (`analytical.test.ts`, `desSimulator.test.ts`, `metrics.test.ts`).
- **Static checks:** `tsc -b --noEmit` (0 errors) and `oxlint` (0 warnings, 0 errors).
- **Bundle:** `dist/assets/index-*.js` ~115 kB gzipped; `xlsx` lazy-loaded in a separate ~141 kB gzipped chunk only when a user drops an Excel file.
- **Launch promotion:** A companion ~500-word launch article (*“Test Your Bottleneck First”*) with a 75-second video walkthrough beat sheet has been drafted separately to drive initial traffic to the hosted URL.

---

## 5. Recommended Next Roadmap (V1.1+)

1. **Live Cloudflare Pages & Lead Verification:** Deploy to Cloudflare Pages, test end-to-end `/api/lead` delivery into Resend / CRM, verify custom subdomain SSL, and confirm `VITE_CONSULT_URL` CTA behaviour.
2. **Privacy-First Analytics:** Add Cloudflare Web Analytics (zero cookies, GDPR-friendly) and lightweight client-side funnel events (preset clicks, Mode B sample loads, CSV drops, brief unlocks—never logging project data).
3. **CDE One-Click Export Presets:** Add pre-configured column-mapping profiles for standard **Aconex**, **Procore**, **Autodesk Construction Cloud (ACC)**, and **Viewpoint** CSV/XLSX exports in `ColumnMapperModal.tsx`.
4. **Portfolio & Substack Integration:** Add a clean “Back to Portfolio” header link (configurable via `VITE_PORTFOLIO_URL`) and social preview image (`og:image` in `public/og-card.png`) for rich LinkedIn and Substack link cards.
5. **Interactive Walkthrough / Video Embed Option:** Optionally add a compact “Watch 60-Second Walkthrough” link inside the How-To strip once the launch video is recorded.
6. **Lead-Magnet Suite Expansion (Future):** Reuse the shared architectural design tokens and lead adapter if expanding into companion diagnostics (*Automation Decision Matrix*, *Whole-Handover Economics Calculator*, *Shadow IT Governance Compass*).

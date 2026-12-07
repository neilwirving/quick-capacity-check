# AGENTS.md — Quick Capacity Check

## Purpose

**Quick Capacity Check** is a free, browser-local construction workflow diagnostic web application designed as a high-trust lead magnet hosted on **Cloudflare Pages** (as a subdomain or linked from the author's portfolio site).

Its job is to help construction and infrastructure leaders answer one practical question before buying AI tools:

> **Will speeding up drafting actually get usable construction work approved sooner, or will it simply move the queue onto busy reviewers and rework loops?**

Read `docs/PROJECT-CONTEXT.md` at the start of any substantial feature, copy, or deployment task.

---

## Core Product & Epistemic Rules

1. **Zero hype, zero fabricated ROI:** Never invent generic “30% cost savings” claims or default project delay losses. Keep the tool **time-and-flow-first** (hours, working days, accepted throughput/week, reviewer utilisation). Any hourly-rate inputs must remain optional and user-supplied (`GBP / USD / AUD`).
2. **100% browser-local privacy for project data:** All CSV/XLSX parsing, flow accounting, queueing simulation, and PDF/Markdown generation must run client-side in the browser. **Never** upload, log, or encode uploaded project files or case rows into URLs or analytics/lead payloads.
3. **Deterministic core before AI:** Keep queueing maths, discrete-event simulation, CSV/XLSX normalisation, and constraint classification deterministic in TypeScript. Do not add unnecessary LLM calls.
4. **No originating article or private repository references in user-facing UI:** Never reference internal research codes (e.g. `SS-01`, `H5`, `wave-ss-01`), private knowledge-base names, or source blog articles in user-facing copy, presets, exports, or error messages.
5. **Plain construction language everywhere:** Use UK English. Every control label and helper note must read naturally to an Operations Director, Technical Director, Commercial Manager, or BIM Lead—with concrete construction examples (e.g. design drawings, RFIs, technical submittals, RAMS, compensation events) instead of unexplained Greek notation.

---

## Mathematical & Modelling Guardrails

When modifying `src/engine/` or `src/trace/`, preserve these non-negotiable invariants:

- **Three distinct outcomes:** Always separate (1) *local authoring effort saved*, (2) *elapsed working days to usable release (p50 & p90)*, and (3) *accepted throughput per week*.
- **Finite-window occupancy (Little’s Law):** Calculate exact occupancy area $A = \sum_i \max(0, \min(d_i, T) - \max(a_i, 0))$ over the observation window, retaining partial residence of open/right-censored cases rather than dropping unfinished items.
- **Scoped Kingman VUT ($\rho < 1$ only):** Never substitute $\rho \ge 1$ into $\frac{\rho}{1 - \rho}$. When offered load reaches or exceeds 100%, switch to transient backlog-growth conservation arithmetic and report offered load ($\rho$) separately from actual reviewer busy fraction (capped at 100%).
- **Explicit displaced demand:** When a WIP/admission cap is enabled, track and display held-back items openly as displaced external backlog. Never claim lower cycle times by hiding deferred requests.
- **Counter-cases preserved:** Keep pre-submission quality checks and smart routing/review triage levers active so users can test when automation *does* relieve assurance queues.
- **Resubmissions are visits, not new cases:** In Mode B, keep repeat reviews linked to the same `case_id`, preserve open/returned/cancelled exits for mass-balance conservation (`open_end = open_start + admitted − exits`), and report union-of-intervals active elapsed time separately from summed active labour minutes.

---

## Visual & UX Standards

- **Aesthetic:** Architectural drawing paper & technical ink (`src/styles/tokens.css` — warm paper `#F5F3EE`, white sheet surfaces, deep slate `#14191F`, structural teal `#0E6B6B`, amber caution `#9A4D06`, overload crimson `#B42318`; `Newsreader` + `IBM Plex Sans` + `IBM Plex Mono`).
- **Styling:** Vanilla CSS with semantic design tokens (`src/styles/`). Avoid introducing Tailwind unless explicitly requested. Avoid dark-purple gradients, glowing borders, pulsing badges, or over-nested cards.
- **Print / PDF Brief:** Preserve dedicated A4/Letter `@media print` formatting in `src/styles/print.css` and `src/components/PrintableBrief.tsx`.
- **Charts:** Prefer crisp, dependency-free vector SVG charts (`src/components/Charts.tsx`) so they scale cleanly on screen and in PDF printouts.

---

## Email Lead Capture & Deployment

- Hosted on **Cloudflare Workers Static Assets** via `wrangler.jsonc` (`capacity.bldgcertainty.com`) and `worker/index.ts`.
- Lead capture runs via `src/utils/leadAdapter.ts` (triggered by both `InlineLeadCard.tsx` and `BriefExportModal.tsx`).
- Priority order:
  1. `VITE_LEAD_WEBHOOK_URL` (direct Formspree / Make / HubSpot endpoint),
  2. Built-in Cloudflare Worker route `POST /api/lead` in `worker/index.ts` (legacy Pages/Vercel handlers also remain in `functions/api/lead.ts` and `api/lead.ts`), supporting `RESEND_API_KEY` + `LEAD_NOTIFY_EMAIL` and/or `LEAD_FORWARD_WEBHOOK_URL`.
- Run `npm run cf-typegen` (`wrangler types`) after changing bindings or vars in `wrangler.jsonc`.
- Always retain the UK GDPR consent line beneath email submit controls and never block the user from downloading their brief if a network request fails.
- Keep `base: './'` in `vite.config.ts` so the static bundle works on both Cloudflare Workers subdomains and portfolio subpaths.

---

## Required Verification Before Committing

Run all four checks after any code or CSS change:

```bash
npm run test       # Vitest (analytical parity, DES invariants, CSV/event-log metrics)
npm run typecheck  # tsc -b --noEmit
npm run lint       # oxlint (0 warnings, 0 errors)
npm run build      # Production Vite static bundle (verify xlsx remains lazy-chunked)
```

Keep commits focused, clean, and verified before pushing to `main`.

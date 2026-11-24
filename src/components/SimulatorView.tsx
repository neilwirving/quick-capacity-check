import { useState } from 'react';
import { Check, FileText, Link2, RotateCcw } from 'lucide-react';
import { WORKFLOW_PRESETS } from '../engine/presets';
import type {
  CurrencyCode,
  SimulationComparison,
  SimulatorInputs,
  TocDiagnosis,
} from '../engine/types';
import { formatCurrency } from '../utils/briefExporter';
import { encodeScenarioToHash } from '../utils/urlState';
import {
  BacklogTrajectoryChart,
  StageWaterfallChart,
  UtilisationCurveChart,
} from './Charts';
import { HowToStrip, type HowToStep } from './HowToStrip';
import { InlineLeadCard } from './InlineLeadCard';

const MODE_A_STEPS: HowToStep[] = [
  {
    number: '01',
    title: 'Pick a workflow or set your weekly workload',
    body: 'Choose a construction preset below, then adjust weekly requests, active drafting hours, reviewer count, dedicated checking hours, and first-pass acceptance rate.',
  },
  {
    number: '02',
    title: 'Test AI drafting vs review & quality levers',
    body: 'Move AI drafting speed-up and induced volume sliders to test whether faster creation speeds up usable release—or builds a review backlog. Then test pre-screening and triage.',
  },
  {
    number: '03',
    title: 'Act on the binding constraint (or check real data)',
    body: 'Read the 5-step constraint plan, export a board-ready Executive Capacity Brief, or switch to Mode B to trace 20–30 real cases from your own project register.',
  },
];

interface Props {
  inputs: SimulatorInputs;
  onChange: (next: SimulatorInputs) => void;
  onSelectPreset: (presetId: string) => void;
  comparison: SimulationComparison;
  diagnosis: TocDiagnosis;
  onOpenExport: () => void;
}

export function SimulatorView({
  inputs,
  onChange,
  onSelectPreset,
  comparison,
  diagnosis,
  onOpenExport,
}: Props) {
  const [copiedLink, setCopiedLink] = useState(false);

  const { baseline, intervention, deltas } = comparison;
  const activePreset = WORKFLOW_PRESETS.find((p) => p.id === inputs.presetId);

  const patch = <K extends keyof SimulatorInputs>(key: K, value: SimulatorInputs[K]) => {
    onChange({ ...inputs, [key]: value });
  };

  const handleCopyShareLink = async () => {
    const hash = encodeScenarioToHash(inputs);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const resetInterventions = () => {
    onChange({
      ...inputs,
      aiDraftingReductionPct: 0,
      aiInducedVolumePct: 0,
      preScreenReworkReductionPct: 0,
      triageReviewReductionPct: 0,
      admissionCapPerWeek: null,
    });
  };

  const formatDeltaBadge = (val: number, invertGood = false) => {
    const abs = Math.abs(val);
    if (abs < 1) return { cls: 'delta-neutral', text: '0% change' };
    const isGood = invertGood ? val < 0 : val > 0;
    const sign = val > 0 ? '+' : '';
    return {
      cls: isGood ? 'delta-good' : 'delta-bad',
      text: `${sign}${val.toFixed(0)}%`,
    };
  };

  const p50Badge = formatDeltaBadge(deltas.elapsedP50ChangePct, true);
  const throughputBadge = formatDeltaBadge(deltas.acceptedThroughputChangePct, false);

  return (
    <div>
      <HowToStrip title="How to use Quick Capacity Check (3 steps)" steps={MODE_A_STEPS} />

      {/* Preset Selector Strip */}
      <div className="preset-bar" aria-label="Workflow presets">
        <span className="preset-label">Presets:</span>
        {WORKFLOW_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`preset-btn ${inputs.presetId === preset.id ? 'active' : ''}`}
            onClick={() => onSelectPreset(preset.id)}
          >
            {preset.shortLabel}
          </button>
        ))}
        {inputs.presetId === 'custom-trace' && (
          <span className="preset-btn active">Seeded from Your Trace</span>
        )}
      </div>

      {activePreset && (
        <div
          className="sheet"
          style={{
            padding: '12px 16px',
            marginBottom: 18,
            background: 'var(--bg-inset)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)', maxWidth: 820 }}>
            <strong style={{ color: 'var(--ink-primary)' }}>{activePreset.label}:</strong>{' '}
            {activePreset.description}{' '}
            <span className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
              [{activePreset.syntheticNote}]
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={handleCopyShareLink}>
              {copiedLink ? <Check size={14} /> : <Link2 size={14} />}
              {copiedLink ? 'Scenario link copied' : 'Copy scenario link'}
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={onOpenExport}>
              <FileText size={14} />
              Export Executive Brief
            </button>
          </div>
        </div>
      )}

      {!activePreset && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginBottom: 14 }}>
          <button type="button" className="btn btn-sm" onClick={handleCopyShareLink}>
            {copiedLink ? <Check size={14} /> : <Link2 size={14} />}
            {copiedLink ? 'Scenario link copied' : 'Copy scenario link'}
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={onOpenExport}>
            <FileText size={14} />
            Export Executive Brief
          </button>
        </div>
      )}

      <div className="sim-grid">
        {/* LEFT RAIL: Controls */}
        <aside className="sheet" aria-label="Workflow and AI intervention parameters">
          <div className="control-section-title">1. Your Current Workflow (Rough Weekly Numbers)</div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-arrivals" className="control-label">
                New requests arriving each week
              </label>
              <span className="control-value">{inputs.arrivalRatePerWeek.toFixed(1)}/wk</span>
            </div>
            <input
              id="ctrl-arrivals"
              type="range"
              min={2}
              max={60}
              step={1}
              value={inputs.arrivalRatePerWeek}
              onChange={(e) => patch('arrivalRatePerWeek', Number(e.target.value))}
            />
            <div className="control-hint">
              How many new items land on your team per week — e.g. 10 design drawings, 24 site RFIs,
              or 6 compensation events.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-prod-hrs" className="control-label">
                Drafting &amp; preparation hours per item
              </label>
              <span className="control-value">{inputs.productionHoursPerItem.toFixed(1)} hrs</span>
            </div>
            <input
              id="ctrl-prod-hrs"
              type="range"
              min={0.5}
              max={20}
              step={0.5}
              value={inputs.productionHoursPerItem}
              onChange={(e) => patch('productionHoursPerItem', Number(e.target.value))}
            />
            <div className="control-hint">
              Hands-on time to produce one first draft before submitting — e.g. 6 hrs for a drawing
              package or 3 hrs for an RFI response.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-rev-hrs" className="control-label">
                Hands-on review hours per check
              </label>
              <span className="control-value">{inputs.reviewHoursPerItem.toFixed(2)} hrs</span>
            </div>
            <input
              id="ctrl-rev-hrs"
              type="range"
              min={0.25}
              max={6}
              step={0.05}
              value={inputs.reviewHoursPerItem}
              onChange={(e) => patch('reviewHoursPerItem', Number(e.target.value))}
            />
            <div className="control-hint">
              Actual focused checking time per submission — e.g. 1.5 hrs to check a drawing,
              excluding the days it sits waiting in an inbox.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-reviewers" className="control-label">
                People authorised to check &amp; sign off
              </label>
              <span className="control-value">{inputs.reviewerCount}</span>
            </div>
            <input
              id="ctrl-reviewers"
              type="range"
              min={1}
              max={8}
              step={1}
              value={inputs.reviewerCount}
              onChange={(e) => patch('reviewerCount', Number(e.target.value))}
            />
            <div className="control-hint">
              Competent leads or signatories who actually review this work — e.g. 1 principal
              engineer or 3 package managers.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-avail-hrs" className="control-label">
                Dedicated checking hrs / reviewer / wk
              </label>
              <span className="control-value">{inputs.availableReviewHoursPerWeek} hrs</span>
            </div>
            <input
              id="ctrl-avail-hrs"
              type="range"
              min={4}
              max={36}
              step={1}
              value={inputs.availableReviewHoursPerWeek}
              onChange={(e) => patch('availableReviewHoursPerWeek', Number(e.target.value))}
            />
            <div className="control-hint">
              Realistic weekly checking time left after meetings, site walks and other projects —
              e.g. 10–20 hrs out of a 40-hr week. Total pool:{' '}
              <span className="mono">
                {inputs.reviewerCount * inputs.availableReviewHoursPerWeek} hrs/wk
              </span>
              .
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-first-pass" className="control-label">
                Approved first time (no rework)
              </label>
              <span className="control-value">
                {(inputs.firstPassAcceptanceRate * 100).toFixed(0)}%
              </span>
            </div>
            <input
              id="ctrl-first-pass"
              type="range"
              min={0.4}
              max={1.0}
              step={0.01}
              value={inputs.firstPassAcceptanceRate}
              onChange={(e) => patch('firstPassAcceptanceRate', Number(e.target.value))}
            />
            <div className="control-hint">
              Share approved without comments or corrections — e.g. 80% means 2 in 10 items get
              returned ({((1 - inputs.firstPassAcceptanceRate) * 100).toFixed(0)}%) and come back
              through the same reviewers.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-cv" className="control-label">
                How uneven the workload arrives
              </label>
              <span className="control-value">
                {inputs.arrivalCv <= 0.5
                  ? `Steady (${inputs.arrivalCv.toFixed(1)})`
                  : inputs.arrivalCv <= 1.1
                    ? `Typical (${inputs.arrivalCv.toFixed(1)})`
                    : `Bursty (${inputs.arrivalCv.toFixed(1)})`}
              </span>
            </div>
            <input
              id="ctrl-cv"
              type="range"
              min={0.3}
              max={1.6}
              step={0.1}
              value={inputs.arrivalCv}
              onChange={(e) => {
                const v = Number(e.target.value);
                onChange({ ...inputs, arrivalCv: v, serviceCv: v });
              }}
            />
            <div className="control-hint">
              0.3 = smooth daily flow; 1.0 = typical unpredictable project week; 1.5 = Friday
              afternoon batch dumps and complex outlier packages.
            </div>
          </div>

          {/* SECTION 2: AI & Flow Interventions */}
          <div
            className="control-section-title"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span>2. Test AI &amp; Process Changes</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={resetInterventions}
              title="Reset all interventions to zero"
            >
              <RotateCcw size={12} /> Reset
            </button>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-ai-draft" className="control-label">
                AI drafting time saved
              </label>
              <span className="control-value">−{inputs.aiDraftingReductionPct}%</span>
            </div>
            <input
              id="ctrl-ai-draft"
              type="range"
              min={0}
              max={80}
              step={5}
              value={inputs.aiDraftingReductionPct}
              onChange={(e) => patch('aiDraftingReductionPct', Number(e.target.value))}
            />
            <div className="control-hint">
              How much faster AI produces the first draft — e.g. −50% cuts a 6-hr method statement
              or RFI draft down to 3 hrs.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-ai-vol" className="control-label">
                Extra drafts / options submitted
              </label>
              <span className="control-value">+{inputs.aiInducedVolumePct}%</span>
            </div>
            <input
              id="ctrl-ai-vol"
              type="range"
              min={0}
              max={150}
              step={5}
              value={inputs.aiInducedVolumePct}
              onChange={(e) => patch('aiInducedVolumePct', Number(e.target.value))}
            />
            <div className="control-hint">
              When drafting gets cheap, teams often submit more early drafts or design options —
              e.g. +50% turns 10 items/wk into 15 hitting the same checkers.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-prescreen" className="control-label">
                Pre-submission checks (catch errors early)
              </label>
              <span className="control-value">−{inputs.preScreenReworkReductionPct}% returns</span>
            </div>
            <input
              id="ctrl-prescreen"
              type="range"
              min={0}
              max={75}
              step={5}
              value={inputs.preScreenReworkReductionPct}
              onChange={(e) => patch('preScreenReworkReductionPct', Number(e.target.value))}
            />
            <div className="control-hint">
              Checklists, rules or AI used before submitting to catch missing specs or wrong
              revisions — e.g. −50% cuts a 20% return rate down to 10%.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-triage" className="control-label">
                Smart routing or review assistance
              </label>
              <span className="control-value">−{inputs.triageReviewReductionPct}% review time</span>
            </div>
            <input
              id="ctrl-triage"
              type="range"
              min={0}
              max={50}
              step={5}
              value={inputs.triageReviewReductionPct}
              onChange={(e) => patch('triageReviewReductionPct', Number(e.target.value))}
            />
            <div className="control-hint">
              Routing routine items away from senior signatories or highlighting changes
              automatically — e.g. trimming average review time by 25% without cutting safety
              checks.
            </div>
          </div>

          <div className="inline-toggle">
            <label htmlFor="ctrl-cap-toggle">
              <input
                id="ctrl-cap-toggle"
                type="checkbox"
                checked={inputs.admissionCapPerWeek !== null}
                onChange={(e) =>
                  patch(
                    'admissionCapPerWeek',
                    e.target.checked
                      ? Math.max(2, Math.floor(baseline.analytical.reviewCapacityCasesPerWeek * 0.85))
                      : null,
                  )
                }
              />
              Cap weekly items entering review
            </label>
            {inputs.admissionCapPerWeek !== null && (
              <span className="mono" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>
                Max {inputs.admissionCapPerWeek}/wk
              </span>
            )}
          </div>

          {inputs.admissionCapPerWeek !== null && (
            <div className="control-row">
              <input
                aria-label="Weekly admission cap"
                type="range"
                min={2}
                max={Math.max(30, Math.round(inputs.arrivalRatePerWeek * 2))}
                step={1}
                value={inputs.admissionCapPerWeek}
                onChange={(e) => patch('admissionCapPerWeek', Number(e.target.value))}
              />
              <div className="control-hint">
                Limits weekly submissions entering review (e.g. 8/wk max) while tracking held-back
                items openly as an external waiting list.
              </div>
            </div>
          )}

          {/* Optional user-supplied hourly rates */}
          <details className="rate-accordion">
            <summary>Optional: Local Effort-Cost Sensitivity (User-Supplied)</summary>
            <p className="control-hint" style={{ marginTop: 8 }}>
              No default rates are invented. Supply your own internal rates to inspect direct effort
              cost per accepted output (excludes project delay value).
            </p>
            <div className="form-field" style={{ marginTop: 10 }}>
              <label htmlFor="ctrl-currency">Currency</label>
              <select
                id="ctrl-currency"
                className="field-select"
                value={inputs.currency}
                onChange={(e) => patch('currency', e.target.value as CurrencyCode)}
              >
                <option value="GBP">GBP (£)</option>
                <option value="USD">USD ($)</option>
                <option value="AUD">AUD (A$)</option>
              </select>
            </div>
            <div className="rate-grid">
              <div className="form-field">
                <label htmlFor="ctrl-prod-rate">Producer / hr</label>
                <input
                  id="ctrl-prod-rate"
                  type="number"
                  min={0}
                  placeholder="e.g. 65"
                  className="field-input"
                  value={inputs.producerHourlyRate ?? ''}
                  onChange={(e) =>
                    patch('producerHourlyRate', e.target.value ? Number(e.target.value) : null)
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="ctrl-rev-rate">Reviewer / hr</label>
                <input
                  id="ctrl-rev-rate"
                  type="number"
                  min={0}
                  placeholder="e.g. 115"
                  className="field-input"
                  value={inputs.reviewerHourlyRate ?? ''}
                  onChange={(e) =>
                    patch('reviewerHourlyRate', e.target.value ? Number(e.target.value) : null)
                  }
                />
              </div>
            </div>
          </details>
        </aside>

        {/* RIGHT CANVAS: Diagnosis & Charts */}
        <div>
          {/* Three-Outcome Divergence Strip */}
          <div className="outcome-strip" aria-label="Three distinct workflow outcomes">
            <div className="outcome-card">
              <div className="outcome-card-top">
                <span className="outcome-kicker">1. Authoring Effort Saved</span>
                <span
                  className={`delta-pill ${deltas.authoringEffortSavedPct >= 5 ? 'delta-good' : deltas.authoringEffortSavedPct < -5 ? 'delta-warn' : 'delta-neutral'}`}
                >
                  {deltas.authoringEffortSavedPct >= 0
                    ? `−${deltas.authoringEffortSavedPct.toFixed(0)}% hrs`
                    : `+${Math.abs(deltas.authoringEffortSavedPct).toFixed(0)}% hrs`}
                </span>
              </div>
              <div className="outcome-number">
                {intervention.authoringHoursPerWeek.toFixed(1)} hrs/wk
              </div>
              <div className="outcome-sub">
                Baseline: {baseline.authoringHoursPerWeek.toFixed(1)} hrs/wk drafting (+
                {intervention.reworkLabourHoursPerWeek.toFixed(1)} hrs/wk rework)
              </div>
            </div>

            <div className="outcome-card">
              <div className="outcome-card-top">
                <span className="outcome-kicker">2. Elapsed Release (p50 / p90)</span>
                <span className={`delta-pill ${p50Badge.cls}`}>{p50Badge.text} p50</span>
              </div>
              <div className="outcome-number">
                {intervention.elapsedDaysP50.toFixed(1)}d{' '}
                <span style={{ fontSize: '0.95rem', color: 'var(--ink-muted)', fontWeight: 500 }}>
                  / {intervention.elapsedDaysP90.toFixed(1)}d
                </span>
              </div>
              <div className="outcome-sub">
                Baseline: {baseline.elapsedDaysP50.toFixed(1)}d p50 · {baseline.elapsedDaysP90.toFixed(1)}
                d p90 (working days)
              </div>
            </div>

            <div className="outcome-card">
              <div className="outcome-card-top">
                <span className="outcome-kicker">3. Accepted Throughput</span>
                <span className={`delta-pill ${throughputBadge.cls}`}>{throughputBadge.text}</span>
              </div>
              <div className="outcome-number">
                {intervention.totalAcceptedThroughputPerWeek.toFixed(1)}/wk
              </div>
              <div className="outcome-sub">
                Baseline: {baseline.totalAcceptedThroughputPerWeek.toFixed(1)}/wk · Flow eff:{' '}
                {intervention.flowEfficiencyPct.toFixed(0)}%
                {intervention.effortCostPerAcceptedOutput !== null && (
                  <>
                    {' '}
                    · Effort/item:{' '}
                    <strong>
                      {formatCurrency(intervention.effortCostPerAcceptedOutput, inputs.currency)}
                    </strong>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Regime & Offered Load Banner */}
          <div className={`regime-banner ${diagnosis.severity}`}>
            <div>
              <div className="regime-title">{diagnosis.headline}</div>
              <p className="regime-desc">{diagnosis.summary}</p>
            </div>
            <div className="regime-metrics">
              <div>
                <div className="regime-stat-label">Offered Load (ρ)</div>
                <div className="regime-stat-val">
                  {(intervention.analytical.offeredLoadRho * 100).toFixed(0)}%
                </div>
              </div>
              <div>
                <div className="regime-stat-label">Reviewer Busy</div>
                <div className="regime-stat-val">{intervention.reviewerBusyPct.toFixed(0)}%</div>
              </div>
              <div>
                <div className="regime-stat-label">Unfinished @ W{inputs.horizonWeeks}</div>
                <div className="regime-stat-val">
                  {intervention.unfinishedEndCases.toFixed(1)}
                  {intervention.deferredEndCases > 0.2 &&
                    ` (+${intervention.deferredEndCases.toFixed(0)} deferred)`}
                </div>
              </div>
            </div>
          </div>

          {/* Visualisations Grid */}
          <div className="charts-two-col">
            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Elapsed Time Decomposition</div>
                  <h3>Where Each Working Day Goes</h3>
                </div>
              </div>
              <StageWaterfallChart comparison={comparison} />
            </section>

            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Conservation &amp; Queue Dynamics</div>
                  <h3>{inputs.horizonWeeks}-Week Backlog Trajectory</h3>
                </div>
              </div>
              <BacklogTrajectoryChart
                baselineSeries={baseline.weeklySeries}
                interventionSeries={intervention.weeklySeries}
              />
            </section>
          </div>

          {/* Utilisation Knee & Analytical Scope */}
          <section className="sheet">
            <div className="sheet-header">
              <div>
                <div className="sheet-kicker">Queueing Mechanism (Kingman VUT vs Overload Conservation)</div>
                <h3>Why Small Volume Gains Create Non-Linear Wait Near Saturation</h3>
              </div>
              <span className="mono" style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                {intervention.analytical.kingmanMeanQueueWaitDays !== null
                  ? `Scoped VUT wait: ${intervention.analytical.kingmanMeanQueueWaitDays.toFixed(1)}d`
                  : `Overload growth: +${intervention.analytical.weeklyBacklogGrowthCases.toFixed(1)}/wk`}
              </span>
            </div>
            <UtilisationCurveChart
              baselineRho={baseline.analytical.offeredLoadRho}
              interventionRho={intervention.analytical.offeredLoadRho}
            />
            <p className="control-hint" style={{ marginTop: 10 }}>
              {intervention.analytical.kingmanScopeNote}
            </p>
          </section>

          {/* Theory of Constraints 5 Focusing Steps */}
          <section className="sheet">
            <div className="sheet-header">
              <div>
                <div className="sheet-kicker">
                  Theory of Constraints Diagnosis · Dominant Capacity: {diagnosis.dominantCapacity}
                </div>
                <h2>Five Focusing Steps Before Buying More AI Production</h2>
              </div>
              <button type="button" className="btn btn-ink btn-sm" onClick={onOpenExport}>
                <FileText size={14} /> Export Board Brief
              </button>
            </div>

            <div className="toc-steps">
              {diagnosis.focusingSteps.map((s) => (
                <div key={s.step} className="toc-step">
                  <div className="toc-step-label">{s.step}</div>
                  <p>{s.guidance}</p>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 16 }}>
              <h3>Checks Before Acting</h3>
              <ul className="counter-list">
                {diagnosis.counterEvidenceChecks.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="epistemic-note">{diagnosis.epistemicBoundary}</div>
          </section>

          <InlineLeadCard
            activeMode="simulator"
            diagnosedConstraint={diagnosis.constraintClass}
            workflowName={inputs.workflowName}
            onUnlocked={onOpenExport}
          />
        </div>
      </div>
    </div>
  );
}

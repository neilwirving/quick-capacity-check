import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Link2,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { WORKFLOW_PRESETS } from '../engine/presets';
import type {
  CurrencyCode,
  SimulationComparison,
  SimulatorInputs,
  TocDiagnosis,
} from '../engine/types';
import { SHOW_TRACE_ANALYSER } from '../features';
import { trackEvent } from '../utils/analytics';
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
    body: 'Open Adjust assumptions to choose a construction preset or adjust weekly requests, active drafting hours, reviewer count, dedicated checking hours, and first-pass acceptance rate.',
  },
  {
    number: '02',
    title: 'Compare drafting speed vs. review & quality levers',
    body: 'Try adding checking hours above, or open Adjust assumptions to test Intervention Recipes and sliders against queue waiting and unfinished work.',
  },
  {
    number: '03',
    title: SHOW_TRACE_ANALYSER
      ? 'Act on the bottleneck (or verify on real data)'
      : 'Act on the bottleneck and share the brief',
    body: SHOW_TRACE_ANALYSER
      ? 'Review the 5-step constraint plan, preview and export a visual Executive Capacity Brief, or switch to Mode B to trace 20–30 real cases from your own register.'
      : 'Review the 5-step constraint plan, copy a shareable scenario link, or preview and export a visual Executive Capacity Brief.',
  },
];

interface Props {
  inputs: SimulatorInputs;
  onChange: (next: SimulatorInputs) => void;
  onSelectPreset: (presetId: string) => void;
  onResetExample: () => void;
  loadedFromScenarioLink?: boolean;
  comparison: SimulationComparison;
  diagnosis: TocDiagnosis;
  briefUnlocked: boolean;
  onBriefUnlocked: () => void;
  onOpenExport: () => void;
  onOpenWalkthrough: () => void;
}

export function SimulatorView({
  inputs,
  onChange,
  onSelectPreset,
  onResetExample,
  loadedFromScenarioLink = false,
  comparison,
  diagnosis,
  briefUnlocked,
  onBriefUnlocked,
  onOpenExport,
  onOpenWalkthrough,
}: Props) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);

  const { baseline, intervention, deltas } = comparison;
  const activePreset = WORKFLOW_PRESETS.find((p) => p.id === inputs.presetId);

  const patch = <K extends keyof SimulatorInputs>(key: K, value: SimulatorInputs[K]) => {
    onChange({ ...inputs, [key]: value });
  };

  const handleAddTenCheckingHours = () => {
    onChange({
      ...inputs,
      extraReviewHoursPerWeek: 10,
    });
  };

  const handleCopyShareLink = async () => {
    const hash = encodeScenarioToHash(inputs);
    const fullUrl = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, '', hash);
    trackEvent('scenario_link_copied', { preset: inputs.presetId ?? 'custom' });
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
    trackEvent('recipe_applied', { recipe: 'baseline_reset' });
    onChange({
      ...inputs,
      aiDraftingReductionPct: 0,
      aiInducedVolumePct: 0,
      preScreenReworkReductionPct: 0,
      triageReviewReductionPct: 0,
      extraReviewHoursPerWeek: 0,
      admissionCapPerWeek: null,
    });
  };

  const baselinePoolHours = inputs.reviewerCount * inputs.availableReviewHoursPerWeek;
  const savedDraftingHoursPerWeek = Math.max(
    0,
    baseline.authoringHoursPerWeek - intervention.authoringHoursPerWeek,
  );
  const recommendedReinvestHours = Math.min(
    24,
    Math.max(4, Math.round(baseline.authoringHoursPerWeek * 0.2)),
  );

  const applyRecipe = (
    id: 'drafting-only' | 'volume-surge' | 'prescreen-triage' | 'reinvest-hours',
  ) => {
    trackEvent('recipe_applied', { recipe: id });
    if (id === 'drafting-only') {
      onChange({
        ...inputs,
        aiDraftingReductionPct: 50,
        aiInducedVolumePct: 0,
        preScreenReworkReductionPct: 0,
        triageReviewReductionPct: 0,
        extraReviewHoursPerWeek: 0,
        admissionCapPerWeek: null,
      });
    } else if (id === 'volume-surge') {
      onChange({
        ...inputs,
        aiDraftingReductionPct: 50,
        aiInducedVolumePct: 50,
        preScreenReworkReductionPct: 0,
        triageReviewReductionPct: 0,
        extraReviewHoursPerWeek: 0,
        admissionCapPerWeek: null,
      });
    } else if (id === 'prescreen-triage') {
      onChange({
        ...inputs,
        aiDraftingReductionPct: 50,
        aiInducedVolumePct: 20,
        preScreenReworkReductionPct: 50,
        triageReviewReductionPct: 25,
        extraReviewHoursPerWeek: 0,
        admissionCapPerWeek: null,
      });
    } else {
      onChange({
        ...inputs,
        aiDraftingReductionPct: 50,
        aiInducedVolumePct: 20,
        preScreenReworkReductionPct: 25,
        triageReviewReductionPct: 0,
        extraReviewHoursPerWeek: recommendedReinvestHours,
        admissionCapPerWeek: null,
      });
    }
  };

  const activeRecipe =
    inputs.aiDraftingReductionPct === 0 &&
    inputs.aiInducedVolumePct === 0 &&
    inputs.preScreenReworkReductionPct === 0 &&
    inputs.triageReviewReductionPct === 0 &&
    inputs.extraReviewHoursPerWeek === 0 &&
    inputs.admissionCapPerWeek === null
      ? 'reset'
      : inputs.aiDraftingReductionPct === 50 &&
          inputs.aiInducedVolumePct === 0 &&
          inputs.preScreenReworkReductionPct === 0 &&
          inputs.triageReviewReductionPct === 0 &&
          inputs.extraReviewHoursPerWeek === 0
        ? 'drafting-only'
        : inputs.aiDraftingReductionPct === 50 &&
            inputs.aiInducedVolumePct === 50 &&
            inputs.preScreenReworkReductionPct === 0 &&
            inputs.triageReviewReductionPct === 0 &&
            inputs.extraReviewHoursPerWeek === 0
          ? 'volume-surge'
          : inputs.preScreenReworkReductionPct >= 40 && inputs.triageReviewReductionPct >= 20
            ? 'prescreen-triage'
            : inputs.extraReviewHoursPerWeek > 0
              ? 'reinvest-hours'
              : null;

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

  const interventionPoolHours = baselinePoolHours + inputs.extraReviewHoursPerWeek;
  const offeredArrivalsPerWeek = inputs.arrivalRatePerWeek * (1 + inputs.aiInducedVolumePct / 100);
  const tenHoursApplied = inputs.extraReviewHoursPerWeek === 10;
  const isDoubledScenario = inputs.aiInducedVolumePct === 100;
  const isOpeningPresetMatch =
    !loadedFromScenarioLink &&
    inputs.presetId === 'ai-surge-overload' &&
    inputs.arrivalRatePerWeek === 10 &&
    inputs.aiInducedVolumePct === 100 &&
    inputs.reviewerCount === 1 &&
    inputs.availableReviewHoursPerWeek === 20;
  const unfinishedDelta = intervention.unfinishedEndCases - baseline.unfinishedEndCases;
  const scenarioToneClass =
    inputs.extraReviewHoursPerWeek > 0 && unfinishedDelta < 60
      ? 'scenario-improved'
      : intervention.analytical.regime === 'overload'
        ? 'scenario-overload'
        : '';

  return (
    <div>
      {/* Opening Illustrative Simulation: Setup + Two Primary Results First */}
      <section className="sheet opening-example" aria-label="Illustrative simulation">
        <div className="opening-example-head">
          <div className="opening-badge-row">
            <span className="illustrative-badge">Illustrative simulation</span>
            {loadedFromScenarioLink && (
              <span className="delta-pill delta-neutral">Loaded from saved scenario link</span>
            )}
          </div>
          <p className="opening-setup">
            A team goes from submitting 10 drawings a week to 20. The reviewers have the same hours.
            What happens to the queue?
          </p>
          {!isOpeningPresetMatch && (
            <p className="opening-custom-note">
              Currently showing <strong>{inputs.workflowName}</strong> (
              {inputs.arrivalRatePerWeek.toFixed(0)} → {offeredArrivalsPerWeek.toFixed(0)}{' '}
              submitted/wk · {baselinePoolHours} → {interventionPoolHours} checking hrs/wk). Click{' '}
              <strong>Reset example</strong> to return to the opening preset.
            </p>
          )}
        </div>

        <div
          className="opening-compare-grid"
          aria-label="Baseline versus doubled submissions results"
        >
          {/* Baseline column */}
          <div className="opening-scenario-col">
            <div className="opening-scenario-head">
              <div>
                <div className="opening-scenario-title">Baseline</div>
                <div className="opening-scenario-meta">
                  {inputs.arrivalRatePerWeek.toFixed(0)} submitted/wk · {baselinePoolHours} checking
                  hrs/wk
                </div>
              </div>
              <span className="delta-pill delta-neutral">Starting point</span>
            </div>

            <div className="opening-metrics-pair">
              <div className="opening-metric">
                <span className="opening-metric-label">Drawings approved per week</span>
                <div className="opening-metric-value">
                  {baseline.totalAcceptedThroughputPerWeek.toFixed(1)}
                  <span className="opening-metric-unit">/wk</span>
                </div>
              </div>

              <div className="opening-metric">
                <span className="opening-metric-label">
                  Drawings still unfinished at week {inputs.horizonWeeks}
                </span>
                <div className="opening-metric-value">{baseline.unfinishedEndCases.toFixed(1)}</div>
              </div>
            </div>
          </div>

          {/* Doubled-submission / intervention column */}
          <div className={`opening-scenario-col ${scenarioToneClass}`}>
            <div className="opening-scenario-head">
              <div>
                <div className="opening-scenario-title">
                  {isDoubledScenario ? 'Doubled submissions' : 'Current scenario'}
                </div>
                <div className="opening-scenario-meta">
                  {offeredArrivalsPerWeek.toFixed(0)} submitted/wk · {interventionPoolHours} checking
                  hrs/wk
                </div>
              </div>
              <span
                className={`delta-pill ${
                  inputs.extraReviewHoursPerWeek > 0
                    ? 'delta-good'
                    : intervention.analytical.regime === 'overload'
                      ? 'delta-bad'
                      : 'delta-neutral'
                }`}
              >
                {inputs.extraReviewHoursPerWeek > 0
                  ? `+${inputs.extraReviewHoursPerWeek} checking hrs/wk`
                  : 'Same checking hours'}
              </span>
            </div>

            <div className="opening-metrics-pair">
              <div className="opening-metric">
                <span className="opening-metric-label">Drawings approved per week</span>
                <div className="opening-metric-value">
                  {intervention.totalAcceptedThroughputPerWeek.toFixed(1)}
                  <span className="opening-metric-unit">/wk</span>
                </div>
                <span className="opening-metric-delta">{throughputBadge.text} vs baseline</span>
              </div>

              <div className="opening-metric">
                <span className="opening-metric-label">
                  Drawings still unfinished at week {inputs.horizonWeeks}
                </span>
                <div
                  className={`opening-metric-value ${
                    inputs.extraReviewHoursPerWeek > 0 && unfinishedDelta < 60
                      ? 'metric-improved'
                      : intervention.analytical.regime === 'overload'
                        ? 'metric-critical'
                        : ''
                  }`}
                >
                  {intervention.unfinishedEndCases.toFixed(1)}
                  {intervention.deferredEndCases > 0.2 && (
                    <span className="opening-metric-unit">
                      (+{intervention.deferredEndCases.toFixed(0)} deferred)
                    </span>
                  )}
                </div>
                <span className="opening-metric-delta">
                  {unfinishedDelta >= 0 ? '+' : ''}
                  {unfinishedDelta.toFixed(1)} vs baseline
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="opening-actions">
          <button
            type="button"
            className={`btn btn-primary${tenHoursApplied ? ' active-applied' : ''}`}
            aria-pressed={tenHoursApplied}
            onClick={handleAddTenCheckingHours}
          >
            {tenHoursApplied ? <Check size={14} /> : <Plus size={14} />}
            Add 10 checking hours per week
          </button>

          <button type="button" className="btn" onClick={onResetExample}>
            <RotateCcw size={14} />
            Reset example
          </button>

          {tenHoursApplied && (
            <span className="opening-action-status">
              Extra checking hours set to +10 hrs/wk ({baselinePoolHours} → {interventionPoolHours}{' '}
              hrs/wk).
            </span>
          )}
        </div>
      </section>

      {/* Collapsible Adjust Assumptions Panel */}
      <section className="sheet assumptions-panel" aria-label="Adjust assumptions">
        <button
          type="button"
          className="assumptions-toggle"
          aria-expanded={assumptionsOpen}
          onClick={() => setAssumptionsOpen((v) => !v)}
        >
          <div className="assumptions-toggle-copy">
            <div className="assumptions-toggle-title">
              <SlidersHorizontal size={15} />
              <span>Adjust assumptions</span>
            </div>
            <span className="assumptions-toggle-sub">
              Switch workflow presets, test intervention recipes, or change arrivals, checking
              hours, rework, and optional hourly rates
            </span>
          </div>
          <span className="btn btn-sm">
            {assumptionsOpen ? (
              <>
                Hide controls <ChevronUp size={13} />
              </>
            ) : (
              <>
                Show controls <ChevronDown size={13} />
              </>
            )}
          </span>
        </button>

        {assumptionsOpen && (
          <div className="assumptions-body">
            {/* Preset Selector Strip + Quick Actions */}
            <div className="toolbar-row">
              <div className="preset-bar" aria-label="Workflow presets" style={{ marginBottom: 0 }}>
                <span className="preset-label">Workflow:</span>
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
                {SHOW_TRACE_ANALYSER && inputs.presetId === 'custom-trace' && (
                  <span className="preset-btn active">Seeded from Your Trace</span>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-sm" onClick={handleCopyShareLink}>
                  {copiedLink ? <Check size={14} /> : <Link2 size={14} />}
                  {copiedLink ? 'Link copied' : 'Copy scenario link'}
                </button>
                <button type="button" className="btn btn-sm btn-primary" onClick={onOpenExport}>
                  <FileText size={14} />
                  Executive Brief
                </button>
              </div>
            </div>

            {activePreset && (
              <div className="preset-context-bar">
                <strong style={{ color: 'var(--ink-primary)' }}>{activePreset.label}:</strong>{' '}
                {activePreset.description}{' '}
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                  [{activePreset.syntheticNote}]
                </span>
              </div>
            )}

            {/* 1-Click Intervention Recipes */}
            <div className="recipe-bar" aria-label="One-click intervention recipes">
              <span className="recipe-label">
                <Sparkles size={13} /> Try an intervention:
              </span>
              <button
                type="button"
                className={`recipe-chip ${activeRecipe === 'drafting-only' ? 'active' : ''}`}
                onClick={() => applyRecipe('drafting-only')}
              >
                AI Drafting Only (−50%)
              </button>
              <button
                type="button"
                className={`recipe-chip ${activeRecipe === 'volume-surge' ? 'active' : ''}`}
                onClick={() => applyRecipe('volume-surge')}
              >
                AI + Volume Surge (+50%)
              </button>
              <button
                type="button"
                className={`recipe-chip ${activeRecipe === 'prescreen-triage' ? 'active' : ''}`}
                onClick={() => applyRecipe('prescreen-triage')}
              >
                AI + Pre-Screen &amp; Triage
              </button>
              <button
                type="button"
                className={`recipe-chip ${activeRecipe === 'reinvest-hours' ? 'active' : ''}`}
                onClick={() => applyRecipe('reinvest-hours')}
              >
                Reinvest Saved Hours in Checking (+{recommendedReinvestHours}h/wk)
              </button>
              <button
                type="button"
                className={`recipe-chip ${activeRecipe === 'reset' ? 'active' : ''}`}
                onClick={resetInterventions}
              >
                <RotateCcw size={11} /> Baseline Only
              </button>
            </div>

            <div className="assumptions-controls-grid" aria-label="Workflow and AI intervention parameters">
              <div className="assumptions-controls-col">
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
              baseline pool: <span className="mono">{baselinePoolHours} hrs/wk</span>.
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
              Share approved without comments or corrections — e.g. 80% means{' '}
              {((1 - inputs.firstPassAcceptanceRate) * 100).toFixed(0)}% return through the same
              reviewers.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-cv" className="control-label">
                Workload volatility (uneven batches)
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
              0.3 = smooth daily flow; 1.0 = typical project week; 1.5 = Friday afternoon batch
              dumps and complex outlier packages.
            </div>
          </div>

              </div>

              <div className="assumptions-controls-col">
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
              automatically — without cutting safety checks.
            </div>
          </div>

          <div className="control-row">
            <div className="control-label-line">
              <label htmlFor="ctrl-extra-rev" className="control-label">
                Reallocate / add weekly checking hours
              </label>
              <span className="control-value">+{inputs.extraReviewHoursPerWeek} hrs/wk</span>
            </div>
            <input
              id="ctrl-extra-rev"
              type="range"
              min={0}
              max={30}
              step={1}
              value={inputs.extraReviewHoursPerWeek}
              onChange={(e) => patch('extraReviewHoursPerWeek', Number(e.target.value))}
            />
            <div className="control-hint">
              Shift saved drafting hours into structured peer checking or protect extra review
              blocks. New review pool:{' '}
              <span className="mono">
                {baselinePoolHours + inputs.extraReviewHoursPerWeek} hrs/wk
              </span>
              {savedDraftingHoursPerWeek >= 2 && (
                <> (drafting freed ~{savedDraftingHoursPerWeek.toFixed(0)} hrs/wk)</>
              )}
              .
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
                Limits weekly submissions entering review while tracking held-back items openly as
                an external waiting list.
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
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Detailed Diagnosis, Three-Outcome Breakdown & Charts */}
      <div>
        {/* Sticky Three-Outcome Divergence Strip */}
          <div className="outcome-strip sticky-outcomes" aria-label="Three distinct workflow outcomes">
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
                <div className="regime-stat-label">Offered Review Load</div>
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
                <div className="sheet-kicker">Queueing Mechanics (Wait Curve vs. Overload)</div>
                <h3>Why Small Volume Gains Create Steep Wait Times Near Full Load</h3>
              </div>
              <span className="mono" style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                {intervention.analytical.kingmanMeanQueueWaitDays !== null
                  ? `Steady-state queue est: ${intervention.analytical.kingmanMeanQueueWaitDays.toFixed(1)}d`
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
                <FileText size={14} /> Preview &amp; Export Brief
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

          <HowToStrip
            title={
              SHOW_TRACE_ANALYSER
                ? 'How to use Mode A (3 steps)'
                : 'How to use Quick Capacity Check (3 steps)'
            }
            steps={MODE_A_STEPS}
            defaultOpen={false}
            onOpenWalkthrough={onOpenWalkthrough}
          />

          <InlineLeadCard
            activeMode="simulator"
            diagnosedConstraint={diagnosis.constraintClass}
            diagnosedHeadline={diagnosis.headline}
            workflowName={inputs.workflowName}
            unlocked={briefUnlocked}
            onUnlocked={onBriefUnlocked}
            onOpenExport={onOpenExport}
          />
      </div>
    </div>
  );
}

import { useState } from 'react';
import type { SimulationComparison, SimulatorInputs, TocDiagnosis } from '../engine/types';
import type { TraceAnalysisResult } from '../trace/schema';
import { formatCurrency, type BriefCustomization } from '../utils/briefExporter';
import {
  BacklogTrajectoryChart,
  StageWaterfallChart,
  TraceCycleDistributionChart,
  TraceStageBreakdownChart,
  UtilisationCurveChart,
} from './Charts';

interface Props {
  activeMode: 'simulator' | 'trace';
  inputs: SimulatorInputs;
  comparison: SimulationComparison;
  diagnosis: TocDiagnosis;
  trace: TraceAnalysisResult | null;
  customization?: BriefCustomization;
  /** When true, renders visibly inline inside the read-only modal preview rather than print-only */
  previewMode?: boolean;
}

export function PrintableBrief({
  activeMode,
  inputs,
  comparison,
  diagnosis,
  trace,
  customization,
  previewMode = false,
}: Props) {
  const { baseline, intervention, deltas } = comparison;
  const [dateStr] = useState(() => new Date().toISOString().slice(0, 10));
  const brandName = (import.meta.env.VITE_BRAND_NAME as string | undefined)?.trim() || 'Quick Capacity Check';

  const displayTitle =
    customization?.customTitle.trim() ||
    (activeMode === 'trace' && trace ? trace.sourceLabel : inputs.workflowName);
  const preparedFor = customization?.preparedFor.trim();

  const provenance =
    activeMode === 'trace' && trace
      ? trace.isSynthetic
        ? 'DATA BASIS: SAMPLE 28-CASE REGISTER — illustrative demonstration, not live project data.'
        : `DATA BASIS: LOCAL WORKFLOW TRACE (${trace.sourceLabel}, ${trace.totalCases} cases, ${trace.massBalance.windowStartIso} to ${trace.massBalance.windowEndIso}) — processed locally in-browser.`
      : inputs.presetId === 'custom-trace'
        ? `DATA BASIS: CONDITIONAL SIMULATION SEEDED FROM LOCAL TRACE (${inputs.workflowName}).`
        : `DATA BASIS: CONDITIONAL SIMULATION (${inputs.workflowName}) — based on user-supplied parameters, not observed project data.`;

  const activeLevers: string[] = [];
  if (inputs.aiDraftingReductionPct > 0) activeLevers.push(`AI drafting −${inputs.aiDraftingReductionPct}%`);
  if (inputs.aiInducedVolumePct > 0) activeLevers.push(`Extra volume +${inputs.aiInducedVolumePct}%`);
  if (inputs.preScreenReworkReductionPct > 0) activeLevers.push(`Pre-screen −${inputs.preScreenReworkReductionPct}% returns`);
  if (inputs.triageReviewReductionPct > 0) activeLevers.push(`Triage −${inputs.triageReviewReductionPct}% review time`);
  if (inputs.extraReviewHoursPerWeek > 0) activeLevers.push(`Reallocated checking +${inputs.extraReviewHoursPerWeek}h/wk`);
  if (inputs.admissionCapPerWeek !== null) activeLevers.push(`Admission cap ${inputs.admissionCapPerWeek}/wk`);

  return (
    <article
      className={previewMode ? 'print-brief-preview' : 'print-brief-root'}
      aria-hidden={previewMode ? undefined : true}
    >
      <header className="print-header">
        <div>
          <div className="print-kicker">Executive Capacity Brief · {brandName}</div>
          <h1 className="print-title">{displayTitle}</h1>
          {preparedFor && (
            <div style={{ fontSize: '8.5pt', color: '#434d56', marginTop: 3 }}>
              Prepared for: <strong>{preparedFor}</strong>
            </div>
          )}
        </div>
        <div className="print-meta">
          <div>Date: {dateStr}</div>
          <div>
            Constraint:{' '}
            {activeMode === 'trace' && trace
              ? trace.diagnosis.dominantStage
              : diagnosis.dominantCapacity}
          </div>
          <div>
            Offered Load: {(intervention.analytical.offeredLoadRho * 100).toFixed(0)}%
          </div>
        </div>
      </header>

      <div className="print-provenance-bar">{provenance}</div>

      <section className="print-section">
        <h2>1. Primary Constraint Finding</h2>
        <p style={{ fontWeight: 600, marginBottom: 4 }}>
          {activeMode === 'trace' && trace ? trace.diagnosis.headline : diagnosis.headline}
        </p>
        <p>{activeMode === 'trace' && trace ? trace.diagnosis.summary : diagnosis.summary}</p>
        {activeMode === 'simulator' && (
          <p style={{ fontSize: '8pt', color: '#434d56', marginTop: 5 }}>
            <strong>Candidate levers tested:</strong>{' '}
            {activeLevers.length > 0 ? activeLevers.join(' · ') : 'Baseline only (no active levers)'}
          </p>
        )}
      </section>

      {activeMode === 'trace' && trace ? (
        <section className="print-section">
          <h2>2. Local Workflow Trace Visuals &amp; Conservation Accounting</h2>
          <div className="print-charts-grid">
            <div className="print-chart-box">
              <div className="print-kpi-label" style={{ marginBottom: 6 }}>
                Where Calendar Days Sat
              </div>
              <TraceStageBreakdownChart trace={trace} />
            </div>
            <div className="print-chart-box">
              <div className="print-kpi-label" style={{ marginBottom: 6 }}>
                Cycle-Time Tail &amp; Window Average
              </div>
              <TraceCycleDistributionChart trace={trace} />
            </div>
          </div>

          <table className="print-table" style={{ marginTop: 10 }}>
            <tbody>
              <tr>
                <td>Window &amp; Sample</td>
                <td>
                  {trace.massBalance.windowStartIso} to {trace.massBalance.windowEndIso} (
                  {trace.totalCases} total: {trace.acceptedCases} accepted, {trace.openCases} open,{' '}
                  {trace.cancelledCases} cancelled)
                </td>
              </tr>
              <tr>
                <td>Finite-Window Little’s Law Check</td>
                <td>
                  Area = {trace.littleAreaItemDays.toFixed(1)} item-days · Avg open work ={' '}
                  {trace.littleMeanWip.toFixed(1)} · Arrivals ={' '}
                  {trace.littleArrivalRatePerWeek.toFixed(1)}/wk · Avg residence ={' '}
                  {trace.littleMeanResidenceDays.toFixed(1)}d (vs completed-only mean{' '}
                  {trace.naiveCompletedMeanDays.toFixed(1)}d)
                </td>
              </tr>
              <tr>
                <td>First-Pass Acceptance &amp; Visits</td>
                <td>
                  {trace.firstPassAcceptancePct.toFixed(0)}% first-pass ·{' '}
                  {trace.meanVisitsPerAcceptedCase.toFixed(2)} avg visits per accepted case
                </td>
              </tr>
            </tbody>
          </table>
        </section>
      ) : (
        <section className="print-section">
          <h2>2. Three-Outcome Divergence &amp; Flow Visuals</h2>
          <div className="print-kpi-grid">
            <div className="print-kpi-box">
              <div className="print-kpi-label">Authoring Effort</div>
              <div className="print-kpi-val">
                {intervention.authoringHoursPerWeek.toFixed(1)} hrs/wk
              </div>
              <div style={{ fontSize: '8pt', color: '#434d56' }}>
                Baseline: {baseline.authoringHoursPerWeek.toFixed(1)} hrs/wk (
                {deltas.authoringEffortSavedPct >= 0
                  ? `−${deltas.authoringEffortSavedPct.toFixed(0)}%`
                  : `+${Math.abs(deltas.authoringEffortSavedPct).toFixed(0)}%`}
                )
              </div>
            </div>

            <div className="print-kpi-box">
              <div className="print-kpi-label">Elapsed Release (p50 / p90)</div>
              <div className="print-kpi-val">
                {intervention.elapsedDaysP50.toFixed(1)}d / {intervention.elapsedDaysP90.toFixed(1)}d
              </div>
              <div style={{ fontSize: '8pt', color: '#434d56' }}>
                Baseline: {baseline.elapsedDaysP50.toFixed(1)}d / {baseline.elapsedDaysP90.toFixed(1)}d
              </div>
            </div>

            <div className="print-kpi-box">
              <div className="print-kpi-label">Accepted Throughput</div>
              <div className="print-kpi-val">
                {intervention.totalAcceptedThroughputPerWeek.toFixed(1)} / wk
              </div>
              <div style={{ fontSize: '8pt', color: '#434d56' }}>
                Baseline: {baseline.totalAcceptedThroughputPerWeek.toFixed(1)}/wk · Flow eff:{' '}
                {intervention.flowEfficiencyPct.toFixed(0)}%
              </div>
            </div>
          </div>

          {/* Embedded Vector SVG Charts */}
          <div className="print-charts-grid">
            <div className="print-chart-box">
              <div className="print-kpi-label" style={{ marginBottom: 4 }}>
                Elapsed Working Days by Stage
              </div>
              <StageWaterfallChart comparison={comparison} />
            </div>
            <div className="print-chart-box">
              <div className="print-kpi-label" style={{ marginBottom: 4 }}>
                {inputs.horizonWeeks}-Week Unfinished Backlog
              </div>
              <BacklogTrajectoryChart
                baselineSeries={baseline.weeklySeries}
                interventionSeries={intervention.weeklySeries}
              />
            </div>
          </div>

          <div className="print-chart-box" style={{ marginTop: 10 }}>
            <div className="print-kpi-label" style={{ marginBottom: 4 }}>
              Review Load vs. Queue Wait Multiplier
            </div>
            <UtilisationCurveChart
              baselineRho={baseline.analytical.offeredLoadRho}
              interventionRho={intervention.analytical.offeredLoadRho}
            />
          </div>

          <table className="print-table" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Stage / Metric (Working Days Basis: 5d/wk, 8h/d)</th>
                <th>Baseline</th>
                <th>With Intervention</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Drafting / preparation elapsed</td>
                <td>{baseline.stageBreakdown.productionDays.toFixed(1)} d</td>
                <td>{intervention.stageBreakdown.productionDays.toFixed(1)} d</td>
              </tr>
              <tr>
                <td>Review queue wait</td>
                <td>{baseline.stageBreakdown.queueWaitDays.toFixed(1)} d</td>
                <td>{intervention.stageBreakdown.queueWaitDays.toFixed(1)} d</td>
              </tr>
              <tr>
                <td>Active review &amp; rework turnaround</td>
                <td>
                  {(
                    baseline.stageBreakdown.activeReviewDays + baseline.stageBreakdown.reworkDays
                  ).toFixed(1)}{' '}
                  d
                </td>
                <td>
                  {(
                    intervention.stageBreakdown.activeReviewDays +
                    intervention.stageBreakdown.reworkDays
                  ).toFixed(1)}{' '}
                  d
                </td>
              </tr>
              <tr>
                <td>Unfinished internal backlog at week {inputs.horizonWeeks}</td>
                <td>{baseline.unfinishedEndCases.toFixed(1)} cases</td>
                <td>
                  {intervention.unfinishedEndCases.toFixed(1)} cases
                  {intervention.deferredEndCases > 0.2
                    ? ` (+${intervention.deferredEndCases.toFixed(0)} deferred)`
                    : ''}
                </td>
              </tr>
              {baseline.effortCostPerAcceptedOutput !== null &&
                intervention.effortCostPerAcceptedOutput !== null && (
                  <tr>
                    <td>Optional direct effort cost / accepted output ({inputs.currency})*</td>
                    <td>{formatCurrency(baseline.effortCostPerAcceptedOutput, inputs.currency)}</td>
                    <td>
                      {formatCurrency(intervention.effortCostPerAcceptedOutput, inputs.currency)}
                    </td>
                  </tr>
                )}
            </tbody>
          </table>
        </section>
      )}

      <section className="print-section">
        <h2>3. Theory of Constraints — Five Focusing Steps</h2>
        <ul className="print-toc-list">
          {diagnosis.focusingSteps.map((s) => (
            <li key={s.step}>
              <strong>{s.step}:</strong> {s.guidance}
            </li>
          ))}
        </ul>
      </section>

      <section className="print-section">
        <h2>4. Checks Before Acting &amp; Model Boundaries</h2>
        <ul className="print-toc-list">
          {diagnosis.counterEvidenceChecks.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <p style={{ marginTop: 8, fontSize: '8.5pt', color: '#434d56' }}>
          <strong>Model Boundary:</strong> {diagnosis.epistemicBoundary}
        </p>
      </section>

      <footer className="print-footer">
        <span>{brandName} — Construction AI &amp; Workflow Diagnostic</span>
        <span>Browser-Local Analysis · Little’s Law, Scoped Queueing &amp; Theory of Constraints</span>
      </footer>
    </article>
  );
}

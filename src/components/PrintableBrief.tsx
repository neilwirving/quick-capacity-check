import { useState } from 'react';
import type { SimulationComparison, SimulatorInputs, TocDiagnosis } from '../engine/types';
import type { TraceAnalysisResult } from '../trace/schema';
import { formatCurrency } from '../utils/briefExporter';

interface Props {
  activeMode: 'simulator' | 'trace';
  inputs: SimulatorInputs;
  comparison: SimulationComparison;
  diagnosis: TocDiagnosis;
  trace: TraceAnalysisResult | null;
}

export function PrintableBrief({ activeMode, inputs, comparison, diagnosis, trace }: Props) {
  const { baseline, intervention, deltas } = comparison;
  const [dateStr] = useState(() => new Date().toISOString().slice(0, 10));

  const provenance =
    activeMode === 'trace' && trace
      ? trace.isSynthetic
        ? 'DATA BASIS: SAMPLE 28-CASE REGISTER — illustrative demonstration, not live project data.'
        : `DATA BASIS: LOCAL WORKFLOW TRACE (${trace.sourceLabel}, ${trace.totalCases} cases, ${trace.massBalance.windowStartIso} to ${trace.massBalance.windowEndIso}) — processed locally in-browser.`
      : inputs.presetId === 'custom-trace'
        ? `DATA BASIS: CONDITIONAL SIMULATION SEEDED FROM LOCAL TRACE (${inputs.workflowName}).`
        : `DATA BASIS: CONDITIONAL SIMULATION (${inputs.workflowName}) — based on user-supplied parameters, not observed project data.`;

  return (
    <article className="print-brief-root" aria-hidden="true">
      <header className="print-header">
        <div>
          <div className="print-kicker">Executive Capacity Brief · Quick Capacity Check</div>
          <h1 className="print-title">{inputs.workflowName}</h1>
        </div>
        <div className="print-meta">
          <div>Date: {dateStr}</div>
          <div>Constraint: {diagnosis.dominantCapacity}</div>
          <div>Offered Load ρ: {(intervention.analytical.offeredLoadRho * 100).toFixed(0)}%</div>
        </div>
      </header>

      <div className="print-provenance-bar">{provenance}</div>

      <section className="print-section">
        <h2>1. Primary Constraint Finding</h2>
        <p style={{ fontWeight: 600, marginBottom: 4 }}>{diagnosis.headline}</p>
        <p>{diagnosis.summary}</p>
      </section>

      <section className="print-section">
        <h2>2. Three-Outcome Divergence (Baseline vs Candidate Intervention)</h2>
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

        <table className="print-table">
          <thead>
            <tr>
              <th>Stage / Metric (Working Days Basis: 5d/wk, 8h/d)</th>
              <th>Baseline</th>
              <th>With Intervention</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Production / drafting elapsed</td>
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

      {trace && (
        <section className="print-section">
          <h2>3. Local Workflow Trace Accounting</h2>
          <table className="print-table">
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
                  Area = {trace.littleAreaItemDays.toFixed(1)} item-days · L ={' '}
                  {trace.littleMeanWip.toFixed(1)} · λ = {trace.littleArrivalRatePerWeek.toFixed(1)}
                  /wk · W = {trace.littleMeanResidenceDays.toFixed(1)}d (vs completed-only mean{' '}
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
      )}

      <section className="print-section">
        <h2>{trace ? '4' : '3'}. Theory of Constraints — Five Focusing Steps</h2>
        <ul className="print-toc-list">
          {diagnosis.focusingSteps.map((s) => (
            <li key={s.step}>
              <strong>{s.step}:</strong> {s.guidance}
            </li>
          ))}
        </ul>
      </section>

      <section className="print-section">
        <h2>{trace ? '5' : '4'}. Checks Before Acting &amp; Model Boundaries</h2>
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
        <span>Quick Capacity Check — Construction AI &amp; Workflow Diagnostic</span>
        <span>Browser-Local Analysis · Little’s Law, Kingman VUT &amp; Theory of Constraints</span>
      </footer>
    </article>
  );
}

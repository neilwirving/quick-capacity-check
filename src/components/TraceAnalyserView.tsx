import { useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import type { CdeProfileId } from '../trace/cdeProfiles';
import {
  analyzeTraceCases,
  estimateTraceReviewerCalibration,
  type TraceReviewerCalibration,
} from '../trace/metrics';
import {
  normalizeCaseRegisterRows,
  normalizeEventLogRows,
  parseCsvText,
  parseUploadedFile,
  type ParsedRawTable,
  type ParsedSheetTable,
} from '../trace/parser';
import type {
  CaseRegisterColumnMapping,
  DateOrderPreference,
  TraceAnalysisResult,
} from '../trace/schema';
import {
  BLANK_CASE_REGISTER_TEMPLATE_CSV,
  EVENT_LOG_TEMPLATE_CSV,
  SYNTHETIC_28_CASE_REGISTER_CSV,
} from '../trace/syntheticFixture';
import { trackEvent } from '../utils/analytics';
import { triggerTextDownload } from '../utils/briefExporter';
import { TraceCycleDistributionChart, TraceStageBreakdownChart } from './Charts';
import { ColumnMapperModal } from './ColumnMapperModal';
import { HowToStrip, type HowToStep } from './HowToStrip';
import { InlineLeadCard } from './InlineLeadCard';

const MODE_B_STEPS: HowToStep[] = [
  {
    number: '01',
    title: 'Export 20–30 consecutive cases from your register',
    body: 'Pull an anonymised CSV or Excel sheet from Aconex, Procore, Autodesk Construction Cloud, Viewpoint or Excel. Include open, returned and cancelled items—not just closed ones.',
  },
  {
    number: '02',
    title: 'Drop your file & pick a CDE preset locally',
    body: 'Nothing is uploaded—parsing runs inside your browser. Choose a 1-click CDE mapping profile and UK/US date order, or click “Load Sample 28-Case Register” to explore first.',
  },
  {
    number: '03',
    title: 'See where calendar days sit & seed Mode A',
    body: 'Inspect observed stage splits and open-case ageing, confirm your reviewer headcount and weekly checking hours, and stress-test AI levers directly on your own rates.',
  },
];

interface Props {
  trace: TraceAnalysisResult | null;
  onTraceLoaded: (result: TraceAnalysisResult) => void;
  onSeedSimulator: (result: TraceAnalysisResult, calibration: TraceReviewerCalibration) => void;
  briefUnlocked: boolean;
  onBriefUnlocked: () => void;
  onOpenExport: () => void;
  onOpenWalkthrough: () => void;
}

export function TraceAnalyserView({
  trace,
  onTraceLoaded,
  onSeedSimulator,
  briefUnlocked,
  onBriefUnlocked,
  onOpenExport,
  onOpenWalkthrough,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [pendingUpload, setPendingUpload] = useState<{
    fileName: string;
    parsed: ParsedRawTable;
  } | null>(null);

  // Transparent reviewer calibration state (synced whenever a new trace is loaded)
  const [calibration, setCalibration] = useState<TraceReviewerCalibration>({
    reviewerCount: 1,
    availableReviewHoursPerWeek: 16,
    reviewHoursPerItem: 1.5,
  });

  const applyLoadedTrace = (result: TraceAnalysisResult) => {
    setCalibration(estimateTraceReviewerCalibration(result));
    onTraceLoaded(result);
  };

  const loadSyntheticExample = () => {
    setParseError(null);
    const parsed = parseCsvText(SYNTHETIC_28_CASE_REGISTER_CSV);
    const { cases, issues } = normalizeCaseRegisterRows(parsed.rows, parsed.suggestedMapping);
    const result = analyzeTraceCases(cases, issues, {
      sourceLabel: 'Sample 28-Case Submittal Register',
      isSynthetic: true,
      detectedFormat: 'case-register',
    });
    trackEvent('trace_sample_loaded', { cases: result.totalCases });
    applyLoadedTrace(result);
  };

  const handleFile = async (file: File) => {
    setParseError(null);
    try {
      const parsed = await parseUploadedFile(file);
      if (parsed.rows.length === 0) {
        setParseError('The file contained no data rows. Check the header row and try again.');
        return;
      }
      if (parsed.detectedFormat === 'timestamped-event-log') {
        const { cases, issues } = normalizeEventLogRows(parsed.rows);
        const result = analyzeTraceCases(cases, issues, {
          sourceLabel: file.name,
          isSynthetic: false,
          detectedFormat: 'timestamped-event-log',
        });
        trackEvent('trace_file_parsed', { format: 'event_log', cases: result.totalCases });
        applyLoadedTrace(result);
      } else {
        setPendingUpload({ fileName: file.name, parsed });
      }
    } catch (err) {
      setParseError(
        err instanceof Error
          ? `Could not parse file locally: ${err.message}`
          : 'Could not parse file locally.',
      );
    }
  };

  const handleMappingConfirmed = (payload: {
    sheet: ParsedSheetTable;
    mapping: CaseRegisterColumnMapping;
    dateOrder: DateOrderPreference;
    profileId: CdeProfileId;
  }) => {
    if (!pendingUpload) return;
    const { cases, issues } = normalizeCaseRegisterRows(
      payload.sheet.rows,
      payload.mapping,
      payload.dateOrder,
    );
    const labelSuffix =
      pendingUpload.parsed.sheetNames.length > 1 ? ` · ${payload.sheet.sheetName}` : '';
    const result = analyzeTraceCases(cases, issues, {
      sourceLabel: `${pendingUpload.fileName}${labelSuffix}`,
      isSynthetic: false,
      detectedFormat: 'case-register',
    });
    trackEvent('trace_cde_profile_applied', { profile: payload.profileId });
    trackEvent('trace_file_parsed', { format: 'case_register', cases: result.totalCases });
    applyLoadedTrace(result);
    setPendingUpload(null);
  };

  return (
    <div>
      <HowToStrip
        title="How to run a 20–30 case local trace (3 steps)"
        steps={MODE_B_STEPS}
        defaultOpen={false}
        onOpenWalkthrough={onOpenWalkthrough}
      />

      {/* Upload & Templates Strip (above the fold!) */}
      <section
        className={`dropzone ${dragOver ? 'drag-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files[0];
          if (f) void handleFile(f);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
        />
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: 'var(--teal)' }}>
          <ShieldCheck size={18} />
          <span className="mono" style={{ fontSize: 'var(--text-xs)', fontWeight: 600 }}>
            100% LOCAL BROWSER PROCESSING — ZERO PROJECT DATA UPLOADED
          </span>
        </div>
        <h2 style={{ marginTop: 8 }}>Trace 20–30 Consecutive Construction Cases</h2>
        <p style={{ marginTop: 6, color: 'var(--ink-secondary)', maxWidth: 690, marginInline: 'auto' }}>
          Drop an anonymised CSV or Excel export from Aconex, Procore, Autodesk Construction Cloud,
          Viewpoint or a timestamped event log. Include open, returned and cancelled items so stuck
          work is never hidden.
        </p>

        <div className="dropzone-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Select CSV / XLSX File
          </button>
          <button type="button" className="btn btn-ink" onClick={loadSyntheticExample}>
            <FileSpreadsheet size={15} /> Load Sample 28-Case Register
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              triggerTextDownload(
                'case-register-template.csv',
                BLANK_CASE_REGISTER_TEMPLATE_CSV,
                'text/csv;charset=utf-8',
              )
            }
          >
            <Download size={14} /> Case Register Template
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() =>
              triggerTextDownload(
                'timestamped-event-log-template.csv',
                EVENT_LOG_TEMPLATE_CSV,
                'text/csv;charset=utf-8',
              )
            }
          >
            <Download size={14} /> Event-Log Template
          </button>
        </div>

        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="text-link-btn"
            onClick={() => setGuideOpen((v) => !v)}
            aria-expanded={guideOpen}
          >
            {guideOpen ? (
              <>
                Hide export checklist &amp; column tips <ChevronUp size={13} />
              </>
            ) : (
              <>
                What columns to export from Aconex / Procore / ACC / Viewpoint?{' '}
                <ChevronDown size={13} />
              </>
            )}
          </button>
        </div>

        {parseError && (
          <div className="issue-item error" style={{ marginTop: 14, textAlign: 'left' }}>
            {parseError}
          </div>
        )}
      </section>

      {guideOpen && (
        <section
          className="sheet export-guide-card"
          style={{ marginTop: 14 }}
          aria-label="What to export for Mode B"
        >
          <div className="export-guide-grid">
            <div>
              <div className="sheet-kicker" style={{ color: 'var(--teal)' }}>
                Why Trace Real Cases First
              </div>
              <h3 style={{ marginBottom: 6 }}>Separate Hands-On Work from Inbox Waiting</h3>
              <p className="export-guide-text">
                Teams routinely underestimate how long drawings, RFIs, and submittals sit waiting
                before review or bounce back through rework loops. Tracing{' '}
                <strong>20–30 consecutive real items</strong> locates the true bottleneck before you
                buy AI tools.
              </p>
              <p className="export-guide-text" style={{ marginTop: 8 }}>
                <strong>Important:</strong> Keep{' '}
                <strong>open, returned, and cancelled cases in the sheet</strong>. Filtering to
                “closed only” hides stuck work and makes turnaround look artificially fast.
              </p>
            </div>

            <div className="export-checklist-box">
              <div className="sheet-kicker">What to Include in Your CSV or Excel Export</div>
              <ul className="export-checklist">
                <li>
                  <strong>Essential columns:</strong> An anonymised Reference/ID (e.g.{' '}
                  <span className="mono">RFI-104</span>), Date Raised/Created, Date Submitted, Date
                  Approved/Closed (blank if still open), and Status (Accepted, Open, Returned,
                  Cancelled).
                </li>
                <li>
                  <strong>Helpful optional columns:</strong> Review Started Date (separates inbox
                  wait from active checking), Revision/Rework Cycles, Discipline/Package, and rough
                  Author/Reviewer minutes.
                </li>
                <li>
                  <strong>What to strip out:</strong> Delete client names, project titles,
                  descriptions, and commercial figures before exporting. Everything runs locally in
                  your browser.
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}

      {pendingUpload && (
        <ColumnMapperModal
          fileName={pendingUpload.fileName}
          parsed={pendingUpload.parsed}
          onConfirm={handleMappingConfirmed}
          onCancel={() => setPendingUpload(null)}
        />
      )}

      {trace && (
        <div style={{ marginTop: 20 }}>
          {trace.isSynthetic && (
            <div className="synthetic-watermark">
              <div>
                <strong>SAMPLE EXAMPLE DATA:</strong> Showing a preloaded 28-case submittal register
                (including 4 open cases, 1 returned case and 1 cancelled case) so you can inspect
                flow accounting before dropping your own export.
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => fileInputRef.current?.click()}
              >
                Replace with your CSV
              </button>
            </div>
          )}

          {/* Trace Diagnosis Banner */}
          <div className={`regime-banner ${trace.diagnosis.severity}`}>
            <div>
              <div className="sheet-kicker" style={{ color: 'var(--ink-secondary)' }}>
                {trace.sourceLabel} ·{' '}
                {trace.detectedFormat === 'timestamped-event-log'
                  ? 'Timestamped Event Log'
                  : 'Case Register'}{' '}
                · Window {trace.massBalance.windowStartIso} → {trace.massBalance.windowEndIso} (
                {trace.massBalance.windowDays.toFixed(0)} calendar days)
              </div>
              <div className="regime-title" style={{ marginTop: 2 }}>
                {trace.diagnosis.headline}
              </div>
              <p className="regime-desc">{trace.diagnosis.summary}</p>
            </div>
            <div className="regime-metrics">
              <div>
                <div className="regime-stat-label">Dominant Stage</div>
                <div className="regime-stat-val">{trace.diagnosis.dominantStage}</div>
              </div>
              <div>
                <div className="regime-stat-label">Open at Close</div>
                <div className="regime-stat-val">
                  {trace.openCases}/{trace.totalCases}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <button type="button" className="btn btn-sm btn-ink" onClick={onOpenExport}>
                  <FileText size={14} /> Preview &amp; Export Brief
                </button>
              </div>
            </div>
          </div>

          {/* Transparent Mode B -> Mode A Calibration Card */}
          <section className="sheet calibration-bar" aria-label="Calibrate Mode A simulator from trace">
            <div className="calibration-copy">
              <div className="sheet-kicker" style={{ color: 'var(--teal)' }}>
                <SlidersHorizontal size={12} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                Stress-Test AI &amp; Review Fixes on These Real Numbers
              </div>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-secondary)', marginTop: 2 }}>
                Observed from trace:{' '}
                <strong className="mono">{trace.littleArrivalRatePerWeek.toFixed(1)} items/wk</strong>
                , <strong className="mono">{trace.firstPassAcceptancePct.toFixed(0)}%</strong>{' '}
                first-pass. Confirm your checking team capacity below before opening Mode A:
              </p>
            </div>

            <div className="calibration-inputs">
              <div className="form-field">
                <label htmlFor="cal-reviewers">Reviewers</label>
                <input
                  id="cal-reviewers"
                  type="number"
                  min={1}
                  max={8}
                  className="field-input"
                  value={calibration.reviewerCount}
                  onChange={(e) =>
                    setCalibration((prev) => ({
                      ...prev,
                      reviewerCount: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                    }))
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="cal-hours">Checking hrs / reviewer / wk</label>
                <input
                  id="cal-hours"
                  type="number"
                  min={4}
                  max={36}
                  className="field-input"
                  value={calibration.availableReviewHoursPerWeek}
                  onChange={(e) =>
                    setCalibration((prev) => ({
                      ...prev,
                      availableReviewHoursPerWeek: Math.min(
                        36,
                        Math.max(4, Number(e.target.value) || 4),
                      ),
                    }))
                  }
                />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  trackEvent('trace_seeded_simulator', {
                    reviewers: calibration.reviewerCount,
                  });
                  onSeedSimulator(trace, calibration);
                }}
              >
                Simulate AI Fixes <ArrowRight size={15} />
              </button>
            </div>
          </section>

          {/* 4-KPI Summary Grid (plain construction labels) */}
          <div className="trace-kpi-grid">
            <div className="outcome-card">
              <div className="outcome-kicker">Accepted Release (p50 / p90)</div>
              <div className="outcome-number">
                {trace.elapsedDaysP50.toFixed(1)}d{' '}
                <span style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>
                  / {trace.elapsedDaysP90.toFixed(1)}d
                </span>
              </div>
              <div className="outcome-sub">
                Calendar days request → usable release (p75: {trace.elapsedDaysP75.toFixed(1)}d)
              </div>
            </div>

            <div className="outcome-card">
              <div className="outcome-kicker">Avg Open Work in Window</div>
              <div className="outcome-number">{trace.littleMeanWip.toFixed(1)} items</div>
              <div className="outcome-sub">
                Arrivals: {trace.littleArrivalRatePerWeek.toFixed(1)}/wk · Avg residence:{' '}
                {trace.littleMeanResidenceDays.toFixed(1)}d (Little’s Law check)
              </div>
            </div>

            <div className="outcome-card">
              <div className="outcome-kicker">First-Pass Acceptance</div>
              <div className="outcome-number">{trace.firstPassAcceptancePct.toFixed(0)}%</div>
              <div className="outcome-sub">
                {trace.meanVisitsPerAcceptedCase.toFixed(2)} avg visits/accepted ·{' '}
                {trace.reworkCaseSharePct.toFixed(0)}% of all cases hit rework
              </div>
            </div>

            <div className="outcome-card">
              <div className="outcome-kicker">Flow Efficiency vs. Labour</div>
              <div className="outcome-number">
                {trace.activeCaseFlowEfficiencyPct !== null
                  ? `${trace.activeCaseFlowEfficiencyPct.toFixed(1)}%`
                  : 'N/A'}
              </div>
              <div className="outcome-sub">
                {trace.meanAuthorMinutes !== null || trace.meanReviewerMinutes !== null
                  ? `Active labour: ${Math.round(trace.meanAuthorMinutes ?? 0)}m prep + ${Math.round(trace.meanReviewerMinutes ?? 0)}m review`
                  : 'Add active minutes to separate touch time from waiting'}
              </div>
            </div>
          </div>

          {/* Mode B Visual SVG Charts */}
          <div className="charts-two-col">
            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Observed Stage Share</div>
                  <h3>Where Calendar Days Actually Sat</h3>
                </div>
              </div>
              <TraceStageBreakdownChart trace={trace} />
            </section>

            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Turnaround Tail &amp; Open-Case Effect</div>
                  <h3>Cycle-Time Distribution (Calendar Days)</h3>
                </div>
              </div>
              <TraceCycleDistributionChart trace={trace} />
            </section>
          </div>

          {/* Mass Balance & Stage Table / Open Ageing */}
          <div className="charts-two-col">
            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Flow Conservation &amp; Open-Case Audit</div>
                  <h3>Mass-Balance &amp; Selection Bias Check</h3>
                </div>
                <span
                  className={`delta-pill ${trace.massBalance.conservationBalanced ? 'delta-good' : 'delta-bad'}`}
                >
                  {trace.massBalance.conservationBalanced ? 'Conserved' : 'Check Delta'}
                </span>
              </div>

              <table className="data-table">
                <tbody>
                  <tr>
                    <td>Total admitted cases in window</td>
                    <td className="num">{trace.massBalance.admittedInWindow}</td>
                  </tr>
                  <tr>
                    <td>Accepted usable releases (exits)</td>
                    <td className="num">{trace.massBalance.exitsAccepted}</td>
                  </tr>
                  <tr>
                    <td>Cancelled / withdrawn (explicit exits)</td>
                    <td className="num">{trace.massBalance.exitsCancelled}</td>
                  </tr>
                  <tr>
                    <td>Open / returned at window close</td>
                    <td className="num">
                      {trace.massBalance.openAtEnd} ({trace.returnedOpenCases} in rework)
                    </td>
                  </tr>
                  <tr>
                    <td>Completed-only mean vs. Window residence avg</td>
                    <td className="num">
                      {trace.naiveCompletedMeanDays.toFixed(1)}d vs{' '}
                      {trace.littleMeanResidenceDays.toFixed(1)}d
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="control-hint" style={{ marginTop: 10 }}>
                Conservation check: open at close ({trace.massBalance.openAtEnd}) = open at start
                (0) + admitted ({trace.massBalance.admittedInWindow}) − exits (
                {trace.massBalance.exitsAccepted + trace.massBalance.exitsCancelled}).
              </p>
            </section>

            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Observed Stage Averages &amp; Open Ageing</div>
                  <h3>Stage Means &amp; Unfinished Ageing</h3>
                </div>
              </div>

              <table className="data-table" style={{ marginBottom: 14 }}>
                <thead>
                  <tr>
                    <th>Stage</th>
                    <th className="num">Mean Days</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Request → First Submission (Drafting / Prep)</td>
                    <td className="num">{trace.meanProductionDays.toFixed(1)}d</td>
                  </tr>
                  <tr>
                    <td>Submitted → Review Start (Queue Wait)</td>
                    <td className="num">{trace.meanQueueWaitDays.toFixed(1)}d</td>
                  </tr>
                  <tr>
                    <td>Active Review Effort (8h day eq.)</td>
                    <td className="num">{trace.meanActiveReviewDays.toFixed(2)}d</td>
                  </tr>
                  <tr>
                    <td>Post-Review Clarification &amp; Rework Wait</td>
                    <td className="num">{trace.meanReworkDays.toFixed(1)}d</td>
                  </tr>
                </tbody>
              </table>

              <div className="sheet-kicker" style={{ marginBottom: 6 }}>
                Open / Unfinished Case Ageing ({trace.openCases} cases)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {trace.ageingBuckets.map((b) => (
                  <div
                    key={b.label}
                    style={{
                      background: 'var(--bg-inset)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '8px 10px',
                    }}
                  >
                    <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>
                      {b.label}
                    </div>
                    <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 600 }}>
                      {b.count}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Discipline Stratification & Data Quality Issues */}
          <div className="charts-two-col">
            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Stratification</div>
                  <h3>Breakdown by Discipline / Package</h3>
                </div>
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Discipline</th>
                    <th className="num">Cases</th>
                    <th className="num">Accepted</th>
                    <th className="num">Median (d)</th>
                    <th className="num">1st Pass</th>
                  </tr>
                </thead>
                <tbody>
                  {trace.disciplineSummary.map((d) => (
                    <tr key={d.discipline}>
                      <td>{d.discipline}</td>
                      <td className="num">{d.total}</td>
                      <td className="num">{d.accepted}</td>
                      <td className="num">
                        {d.accepted > 0 ? `${d.medianDays.toFixed(1)}d` : '—'}
                      </td>
                      <td className="num">
                        {d.accepted > 0 ? `${d.firstPassPct.toFixed(0)}%` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Audit &amp; Hygiene Notes</div>
                  <h3>Data-Quality &amp; Boundary Checks</h3>
                </div>
              </div>
              {trace.qualityIssues.length === 0 ? (
                <div className="issue-item info">
                  No structural timestamp anomalies detected across {trace.totalCases} traced cases.
                </div>
              ) : (
                <div className="issue-list">
                  {trace.qualityIssues.map((iss, idx) => (
                    <div key={`${iss.code}-${idx}`} className={`issue-item ${iss.severity}`}>
                      <strong className="mono" style={{ fontSize: '0.74rem', marginRight: 6 }}>
                        [{iss.code}]
                      </strong>
                      {iss.message}
                    </div>
                  ))}
                </div>
              )}
              <div className="epistemic-note">
                Descriptive baseline only: tracing 20–30 comparable cases locates where elapsed time
                currently sits; verify any AI improvement with matched before/after observation at
                safeguarded quality.
              </div>
            </section>
          </div>

          <InlineLeadCard
            activeMode="trace"
            diagnosedConstraint={trace.diagnosis.constraintClass}
            diagnosedHeadline={trace.diagnosis.headline}
            workflowName={trace.sourceLabel}
            unlocked={briefUnlocked}
            onUnlocked={onBriefUnlocked}
            onOpenExport={onOpenExport}
          />
        </div>
      )}
    </div>
  );
}

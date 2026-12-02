import { useRef, useState } from 'react';
import {
  ArrowRight,
  Download,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { analyzeTraceCases } from '../trace/metrics';
import {
  normalizeCaseRegisterRows,
  normalizeEventLogRows,
  parseCsvText,
  parseUploadedFile,
  type ParsedRawTable,
} from '../trace/parser';
import type { CaseRegisterColumnMapping, TraceAnalysisResult } from '../trace/schema';
import {
  BLANK_CASE_REGISTER_TEMPLATE_CSV,
  EVENT_LOG_TEMPLATE_CSV,
  SYNTHETIC_28_CASE_REGISTER_CSV,
} from '../trace/syntheticFixture';
import { triggerTextDownload } from '../utils/briefExporter';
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
    title: 'Drop your file & map columns locally',
    body: 'Nothing is uploaded—parsing runs inside your browser. Match your date and status headers in the mapper, or click “Load Sample 28-Case Register” to explore first.',
  },
  {
    number: '03',
    title: 'Spot where calendar days sit & simulate fixes',
    body: 'Compare drafting time vs review queue wait vs rework loops, then click “Simulate AI Interventions on These Numbers” to stress-test solutions on your own rates.',
  },
];

interface Props {
  trace: TraceAnalysisResult | null;
  onTraceLoaded: (result: TraceAnalysisResult) => void;
  onSeedSimulator: (result: TraceAnalysisResult) => void;
  onOpenExport: () => void;
}

export function TraceAnalyserView({
  trace,
  onTraceLoaded,
  onSeedSimulator,
  onOpenExport,
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState<{
    fileName: string;
    parsed: ParsedRawTable;
  } | null>(null);

  const loadSyntheticExample = () => {
    setParseError(null);
    const parsed = parseCsvText(SYNTHETIC_28_CASE_REGISTER_CSV);
    const { cases, issues } = normalizeCaseRegisterRows(parsed.rows, parsed.suggestedMapping);
    const result = analyzeTraceCases(cases, issues, {
      sourceLabel: 'Sample 28-Case Submittal Register',
      isSynthetic: true,
      detectedFormat: 'case-register',
    });
    onTraceLoaded(result);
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
        onTraceLoaded(result);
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

  const handleMappingConfirmed = (mapping: CaseRegisterColumnMapping) => {
    if (!pendingUpload) return;
    const { cases, issues } = normalizeCaseRegisterRows(pendingUpload.parsed.rows, mapping);
    const result = analyzeTraceCases(cases, issues, {
      sourceLabel: pendingUpload.fileName,
      isSynthetic: false,
      detectedFormat: 'case-register',
    });
    onTraceLoaded(result);
    setPendingUpload(null);
  };

  return (
    <div>
      <HowToStrip title="How to run a 20–30 case local trace (3 steps)" steps={MODE_B_STEPS} />

      {/* Plain-language Why Mode B Exists & What to Include Guide */}
      <section className="sheet export-guide-card" aria-label="Why Mode B exists and what to export">
        <div className="export-guide-grid">
          <div>
            <div className="sheet-kicker" style={{ color: 'var(--teal)' }}>
              Why Mode B Exists
            </div>
            <h3 style={{ marginBottom: 6 }}>Check Real Project Data Before Buying AI</h3>
            <p className="export-guide-text">
              Guessing numbers in a simulator is a useful start, but teams almost always
              underestimate how long drawings, RFIs, and submittals sit waiting in inboxes or stuck
              in rework loops. Tracing <strong>20–30 consecutive real items</strong> from your own
              project register separates hands-on work from waiting time—so you fix the real
              bottleneck instead of speeding up the wrong step.
            </p>
            <p className="export-guide-text" style={{ marginTop: 8 }}>
              <strong>Important:</strong> Export items in a row and{' '}
              <strong>keep open, returned, and cancelled cases in the sheet</strong>. Filtering to
              “closed only” hides stuck items and makes your turnaround look artificially fast.
            </p>
          </div>

          <div className="export-checklist-box">
            <div className="sheet-kicker">What to Include in Your CSV or Excel Export</div>
            <ul className="export-checklist">
              <li>
                <strong>Essential columns:</strong> An anonymised Reference/ID (e.g.{' '}
                <span className="mono">RFI-104</span>), Date Requested/Raised, Date First Submitted,
                Date Approved/Issued (leave blank if still open), and Status (Accepted, Open,
                Returned, or Cancelled).
              </li>
              <li>
                <strong>Helpful optional columns:</strong> Date Review Started (separates inbox wait
                from active checking), Number of Rework Cycles (e.g. <span className="mono">0</span>
                , <span className="mono">1</span>, <span className="mono">2</span>), Discipline/Trade
                (e.g. MEP, Structural), and rough Author/Reviewer minutes.
              </li>
              <li>
                <strong>What to leave out:</strong> You can delete client names, project titles,
                descriptions, and commercial figures before exporting. Everything is processed
                locally in your browser and never leaves your device.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Upload & Templates Strip */}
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
        <h2 style={{ marginTop: 8 }}>Trace 20–30 Consecutive Comparable Construction Cases</h2>
        <p style={{ marginTop: 6, color: 'var(--ink-secondary)', maxWidth: 680, marginInline: 'auto' }}>
          Drop an anonymised CSV or Excel export from Aconex, Procore, Autodesk Construction Cloud,
          Viewpoint or a timestamped event log. Open, returned and cancelled items are preserved
          under finite-window occupancy accounting.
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
            <Download size={14} /> Case Register CSV Template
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
            <Download size={14} /> Event-Log CSV Template
          </button>
        </div>

        {parseError && (
          <div className="issue-item error" style={{ marginTop: 14, textAlign: 'left' }}>
            {parseError}
          </div>
        )}
      </section>

      {pendingUpload && (
        <ColumnMapperModal
          fileName={pendingUpload.fileName}
          parsed={pendingUpload.parsed}
          onConfirm={handleMappingConfirmed}
          onCancel={() => setPendingUpload(null)}
        />
      )}

      {trace && (
        <div style={{ marginTop: 22 }}>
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

          {/* Action Banner */}
          <div
            className="sheet"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 16,
              flexWrap: 'wrap',
              marginBottom: 18,
            }}
          >
            <div>
              <div className="sheet-kicker">
                Trace Loaded ·{' '}
                {trace.detectedFormat === 'timestamped-event-log'
                  ? 'Timestamped Event Log'
                  : 'Case Register'}{' '}
                · Window {trace.massBalance.windowStartIso} → {trace.massBalance.windowEndIso} (
                {trace.massBalance.windowDays.toFixed(0)} calendar days)
              </div>
              <h2>{trace.sourceLabel}</h2>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onSeedSimulator(trace)}
              >
                Simulate AI Interventions on These Numbers <ArrowRight size={15} />
              </button>
              <button type="button" className="btn" onClick={onOpenExport}>
                <FileText size={15} /> Export Brief
              </button>
            </div>
          </div>

          {/* 4-KPI Summary Grid */}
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
              <div className="outcome-kicker">Finite-Window Little Check</div>
              <div className="outcome-number">L = {trace.littleMeanWip.toFixed(1)}</div>
              <div className="outcome-sub">
                λ = {trace.littleArrivalRatePerWeek.toFixed(1)}/wk · W ={' '}
                {trace.littleMeanResidenceDays.toFixed(1)}d (Area:{' '}
                {trace.littleAreaItemDays.toFixed(0)} item-days)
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
              <div className="outcome-kicker">Flow Efficiency vs Labour</div>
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

          {/* Mass Balance & Stage Breakdown */}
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
                    <td>Completed-only mean vs Finite-window W</td>
                    <td className="num">
                      {trace.naiveCompletedMeanDays.toFixed(1)}d vs{' '}
                      {trace.littleMeanResidenceDays.toFixed(1)}d
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="control-hint" style={{ marginTop: 10 }}>
                Conservation check: open_end ({trace.massBalance.openAtEnd}) = open_start (0) +
                admitted ({trace.massBalance.admittedInWindow}) − exits (
                {trace.massBalance.exitsAccepted + trace.massBalance.exitsCancelled}).
              </p>
            </section>

            <section className="sheet">
              <div className="sheet-header">
                <div>
                  <div className="sheet-kicker">Observed Stage Averages &amp; Open Ageing</div>
                  <h3>Where Calendar Time Accumulated</h3>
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
                    <td>Request → First Submission (Production)</td>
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
            diagnosedConstraint="LOCAL_TRACE_BASELINE"
            workflowName={trace.sourceLabel}
            onUnlocked={onOpenExport}
          />
        </div>
      )}
    </div>
  );
}

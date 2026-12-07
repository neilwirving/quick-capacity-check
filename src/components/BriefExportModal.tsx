import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileCode2,
  Lock,
  Printer,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { SimulationComparison, SimulatorInputs, TocDiagnosis } from '../engine/types';
import { SHOW_TRACE_ANALYSER } from '../features';
import type { TraceAnalysisResult } from '../trace/schema';
import {
  BLANK_CASE_REGISTER_TEMPLATE_CSV,
  EVENT_LOG_TEMPLATE_CSV,
} from '../trace/syntheticFixture';
import { trackEvent } from '../utils/analytics';
import {
  buildMarkdownBrief,
  triggerTextDownload,
  type BriefCustomization,
} from '../utils/briefExporter';
import { submitLeadCapture } from '../utils/leadAdapter';
import { PrintableBrief } from './PrintableBrief';

interface Props {
  open: boolean;
  onClose: () => void;
  activeMode: 'simulator' | 'trace';
  inputs: SimulatorInputs;
  comparison: SimulationComparison;
  diagnosis: TocDiagnosis;
  trace: TraceAnalysisResult | null;
  unlocked: boolean;
  onUnlocked: () => void;
  customization: BriefCustomization;
  onChangeCustomization: (next: BriefCustomization) => void;
}

export function BriefExportModal({
  open,
  onClose,
  activeMode,
  inputs,
  comparison,
  diagnosis,
  trace,
  unlocked,
  onUnlocked,
  customization,
  onChangeCustomization,
}: Props) {
  const [activeTab, setActiveTab] = useState<'preview' | 'export'>('preview');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Operations / Delivery Director');
  const [firmType, setFirmType] = useState('Main Contractor');
  const [companyWebsite, setCompanyWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const consultUrl = (import.meta.env.VITE_CONSULT_URL as string | undefined)?.trim();

  const diagnosedConstraint =
    activeMode === 'trace' && trace ? trace.diagnosis.constraintClass : diagnosis.constraintClass;
  const diagnosedHeadline =
    activeMode === 'trace' && trace ? trace.diagnosis.headline : diagnosis.headline;
  const effectiveWorkflowName =
    activeMode === 'trace' && trace ? trace.sourceLabel : inputs.workflowName;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMsg('Please enter a valid work email address.');
      return;
    }

    setSubmitting(true);
    const result = await submitLeadCapture({
      email: trimmed,
      role,
      firmType,
      activeMode,
      diagnosedConstraint,
      diagnosedHeadline,
      workflowName: effectiveWorkflowName,
      companyWebsite,
      submittedAtIso: new Date().toISOString(),
    });
    setSubmitting(false);
    setStatusNote(result.message);
    trackEvent('brief_unlocked', { mode: activeMode, source: 'export_modal' });
    onUnlocked();
    setActiveTab('export');
  };

  const slugName = (customization.customTitle.trim() || effectiveWorkflowName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const handleDownloadMarkdown = () => {
    const md = buildMarkdownBrief({
      inputs,
      comparison,
      diagnosis,
      trace,
      activeMode,
      customization,
    });
    trackEvent('brief_exported', { format: 'markdown', mode: activeMode });
    triggerTextDownload(
      `quick-capacity-check-brief-${slugName || 'workflow'}.md`,
      md,
      'text/markdown;charset=utf-8',
    );
  };

  const handleDownloadJson = () => {
    trackEvent('brief_exported', { format: 'json', mode: activeMode });
    const snapshot = {
      generatedAt: new Date().toISOString(),
      tool: 'Quick Capacity Check',
      activeMode,
      inputs,
      diagnosis,
      comparison,
      traceSummary: trace
        ? {
            sourceLabel: trace.sourceLabel,
            isSynthetic: trace.isSynthetic,
            detectedFormat: trace.detectedFormat,
            diagnosis: trace.diagnosis,
            totalCases: trace.totalCases,
            massBalance: trace.massBalance,
            littleMeanWip: trace.littleMeanWip,
            littleArrivalRatePerWeek: trace.littleArrivalRatePerWeek,
            littleMeanResidenceDays: trace.littleMeanResidenceDays,
            elapsedDaysP50: trace.elapsedDaysP50,
            elapsedDaysP90: trace.elapsedDaysP90,
            firstPassAcceptancePct: trace.firstPassAcceptancePct,
          }
        : null,
    };
    triggerTextDownload(
      `quick-capacity-check-${slugName || 'workflow'}.json`,
      JSON.stringify(snapshot, null, 2),
      'application/json;charset=utf-8',
    );
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel wide">
        <div className="sheet-header">
          <div>
            <div className="sheet-kicker">Quick Capacity Check · Executive Brief &amp; Pack</div>
            <h2 id="export-modal-title">
              {unlocked
                ? 'Customise & Export Your Executive Brief'
                : 'Preview & Unlock Your Board-Ready Brief'}
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={15} />
          </button>
        </div>

        {/* Mode toggle: Preview Brief vs Download / Unlock */}
        <div className="modal-tabs" role="tablist" aria-label="Executive brief views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'preview'}
            className={`modal-tab ${activeTab === 'preview' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('preview');
              trackEvent('brief_preview_viewed', { mode: activeMode, unlocked });
            }}
          >
            <Eye size={14} /> Read-Only Brief Preview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'export'}
            className={`modal-tab ${activeTab === 'export' ? 'active' : ''}`}
            onClick={() => setActiveTab('export')}
          >
            {unlocked ? <Download size={14} /> : <Lock size={14} />}
            {unlocked ? 'Print PDF & Downloads' : 'Unlock PDF & Downloads'}
          </button>
        </div>

        {/* Browser-local Brief Customisation */}
        <div className="brief-custom-bar">
          <div className="form-field">
            <label htmlFor="brief-custom-title">Brief Title (Optional · Local Only)</label>
            <input
              id="brief-custom-title"
              type="text"
              className="field-input"
              placeholder={effectiveWorkflowName}
              value={customization.customTitle}
              onChange={(e) =>
                onChangeCustomization({ ...customization, customTitle: e.target.value })
              }
            />
          </div>
          <div className="form-field">
            <label htmlFor="brief-prepared-for">Prepared For / Team (Optional · Local Only)</label>
            <input
              id="brief-prepared-for"
              type="text"
              className="field-input"
              placeholder="e.g. Regional Operations Board"
              value={customization.preparedFor}
              onChange={(e) =>
                onChangeCustomization({ ...customization, preparedFor: e.target.value })
              }
            />
          </div>
        </div>

        {activeTab === 'preview' ? (
          <div>
            <div className="brief-preview-frame">
              <PrintableBrief
                activeMode={activeMode}
                inputs={inputs}
                comparison={comparison}
                diagnosis={diagnosis}
                trace={trace}
                customization={customization}
                previewMode
              />
            </div>

            <div className="brief-preview-footer">
              <span className="inline-privacy-note">
                <ShieldCheck size={14} /> Custom titles stay in your browser and are never uploaded.
              </span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setActiveTab('export')}
              >
                {unlocked ? (
                  <>
                    <Printer size={14} /> Go to Print PDF &amp; Downloads
                  </>
                ) : (
                  <>
                    <Lock size={14} /> Unlock PDF, Markdown &amp; CSV Pack
                  </>
                )}
              </button>
            </div>
          </div>
        ) : !unlocked ? (
          <form onSubmit={handleSubmit}>
            {/* Silent anti-spam honeypot */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="modal-company-website">Company website</label>
              <input
                id="modal-company-website"
                name="companyWebsite"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={companyWebsite}
                onChange={(e) => setCompanyWebsite(e.target.value)}
              />
            </div>

            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
              Enter your work email to unlock the <strong>Print/PDF Executive Capacity Brief</strong>{' '}
              (with embedded vector charts), <strong>Markdown memo</strong>,{' '}
              <strong>JSON snapshot</strong>, and <strong>CDE 30-Case CSV Templates</strong>. Your
              workflow data stays 100% in your browser.
            </p>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="lead-email">Work email *</label>
                <input
                  id="lead-email"
                  type="email"
                  required
                  className="field-input"
                  placeholder="name@company.co.uk"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="form-field">
                <label htmlFor="lead-role">Your role</label>
                <select
                  id="lead-role"
                  className="field-select"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option>Operations / Delivery Director</option>
                  <option>Technical / Design Director</option>
                  <option>Commercial / QS Director</option>
                  <option>BIM / Information Management / Digital Lead</option>
                  <option>Managing Director / Partner</option>
                  <option>Project Controls / Planning Lead</option>
                  <option>Other</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="lead-firm">Organisation type</label>
                <select
                  id="lead-firm"
                  className="field-select"
                  value={firmType}
                  onChange={(e) => setFirmType(e.target.value)}
                >
                  <option>Main Contractor</option>
                  <option>Engineering / Design Consultancy</option>
                  <option>Specialist Subcontractor</option>
                  <option>Infrastructure Client / Asset Owner</option>
                  <option>Project Management / Cost Consultancy</option>
                </select>
              </div>
            </div>

            {errorMsg && (
              <div className="issue-item error" style={{ marginTop: 12 }}>
                {errorMsg}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginTop: 14,
                fontSize: 'var(--text-xs)',
                color: 'var(--teal)',
              }}
            >
              <ShieldCheck size={14} />
              <span>
                {SHOW_TRACE_ANALYSER
                  ? 'Zero project data, custom brief titles, or CSV contents are ever transmitted.'
                  : 'Zero project data or custom brief titles are ever transmitted.'}
              </span>
            </div>
            <p className="control-hint" style={{ marginTop: 4 }}>
              We’ll only use your email for this brief and occasional construction capacity
              resources — unsubscribe anytime.
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
              <button type="button" className="btn" onClick={() => setActiveTab('preview')}>
                Back to Preview
              </button>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Unlocking…' : 'Unlock Executive Brief & Templates'}
              </button>
            </div>
          </form>
        ) : (
          <div>
            {statusNote && (
              <div
                className="issue-item info"
                style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}
              >
                <CheckCircle2 size={16} />
                <span>{statusNote}</span>
              </div>
            )}

            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
              Export your current diagnosis (<strong>{diagnosedHeadline}</strong>) with embedded
              charts, explicit data basis, three-outcome comparison and five Theory-of-Constraints
              focusing steps.
            </p>

            <div className="export-actions-grid">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  trackEvent('brief_exported', { format: 'print_pdf', mode: activeMode });
                  onClose();
                  window.setTimeout(() => window.print(), 120);
                }}
              >
                <Printer size={15} /> Print / Save as PDF Brief
              </button>

              <button type="button" className="btn btn-ink" onClick={handleDownloadMarkdown}>
                <Download size={15} /> Download Markdown Brief (.md)
              </button>

              <button type="button" className="btn" onClick={handleDownloadJson}>
                <FileCode2 size={15} /> Download JSON Snapshot
              </button>

              <button
                type="button"
                className="btn"
                onClick={() => {
                  trackEvent('brief_exported', { format: 'csv_pack', mode: activeMode });
                  triggerTextDownload(
                    'case-register-template.csv',
                    BLANK_CASE_REGISTER_TEMPLATE_CSV,
                    'text/csv;charset=utf-8',
                  );
                  triggerTextDownload(
                    'timestamped-event-log-template.csv',
                    EVENT_LOG_TEMPLATE_CSV,
                    'text/csv;charset=utf-8',
                  );
                }}
              >
                <Download size={15} /> Download CDE &amp; Event CSV Pack
              </button>
            </div>

            <div className="epistemic-note" style={{ marginTop: 18 }}>
              <strong>Want help running a live baseline?</strong> Use these templates to trace 20–30
              consecutive cases on one live workflow before scaling AI licences
              {consultUrl ? (
                <>
                  , or{' '}
                  <a href={consultUrl} target="_blank" rel="noreferrer">
                    book a 30-minute capacity review
                  </a>
                  .
                </>
              ) : (
                '—and share this brief directly with your delivery and commercial leads.'
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

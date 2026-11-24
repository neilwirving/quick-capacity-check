import { useState } from 'react';
import { X } from 'lucide-react';
import type { ParsedRawTable } from '../trace/parser';
import type { CaseRegisterColumnMapping } from '../trace/schema';

interface Props {
  fileName: string;
  parsed: ParsedRawTable;
  onConfirm: (mapping: CaseRegisterColumnMapping) => void;
  onCancel: () => void;
}

const FIELDS: Array<{
  key: keyof CaseRegisterColumnMapping;
  label: string;
  required?: boolean;
  hint: string;
}> = [
  { key: 'caseId', label: 'Case / RFI / Submittal ID', required: true, hint: 'Unique identifier per item' },
  { key: 'requestDate', label: 'Request / Raised Date', required: true, hint: 'T0 when work was requested' },
  { key: 'firstSubmittedDate', label: 'First Submitted Date', hint: 'When draft first entered review' },
  { key: 'reviewStartedDate', label: 'Review Started Date', hint: 'Separates queue wait from active checking' },
  { key: 'approvedReleasedDate', label: 'Approved / Issued Date', hint: 'Usable release date (blank if open)' },
  { key: 'status', label: 'Status Column', hint: 'Accepted / Open / Returned / Cancelled' },
  { key: 'reworkCycles', label: 'Rework / Revision Cycles', hint: 'Number of returns (0 = first pass)' },
  { key: 'authorMinutes', label: 'Author Minutes (Optional)', hint: 'Active drafting labour minutes' },
  { key: 'reviewerMinutes', label: 'Reviewer Minutes (Optional)', hint: 'Active checking labour minutes' },
  { key: 'discipline', label: 'Discipline / Package (Optional)', hint: 'For stratified comparison' },
];

export function ColumnMapperModal({ fileName, parsed, onConfirm, onCancel }: Props) {
  const [mapping, setMapping] = useState<CaseRegisterColumnMapping>(parsed.suggestedMapping);
  const previewRows = parsed.rows.slice(0, 4);

  const canSubmit = Boolean(mapping.requestDate || mapping.firstSubmittedDate);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mapper-title">
      <div className="modal-panel wide">
        <div className="sheet-header">
          <div>
            <div className="sheet-kicker">Local File Mapper · Zero Server Upload</div>
            <h2 id="mapper-title">Map columns from {fileName}</h2>
            <p className="sheet-sub">
              Detected {parsed.rows.length} rows and {parsed.headers.length} columns. Match your CDE
              export columns below.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onCancel} aria-label="Close mapper">
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '12px',
          }}
        >
          {FIELDS.map((field) => (
            <div key={field.key} className="form-field">
              <label htmlFor={`map-${field.key}`}>
                {field.label} {field.required ? '*' : ''}
              </label>
              <select
                id={`map-${field.key}`}
                className="field-select"
                value={mapping[field.key]}
                onChange={(e) =>
                  setMapping((prev) => ({ ...prev, [field.key]: e.target.value }))
                }
              >
                <option value="">— Not in file —</option>
                {parsed.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
              <div className="control-hint">{field.hint}</div>
            </div>
          ))}
        </div>

        {previewRows.length > 0 && (
          <div style={{ marginTop: 18, overflowX: 'auto' }}>
            <div className="sheet-kicker" style={{ marginBottom: 6 }}>
              First {previewRows.length} rows preview (processed locally in memory)
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  {parsed.headers.slice(0, 6).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, idx) => (
                  <tr key={idx}>
                    {parsed.headers.slice(0, 6).map((h) => (
                      <td key={h}>{String(row[h] ?? '').slice(0, 28)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            marginTop: 20,
            paddingTop: 14,
            borderTop: '1px solid var(--border-hairline)',
          }}
        >
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canSubmit}
            onClick={() => onConfirm(mapping)}
          >
            Run Local Workflow Analysis
          </button>
        </div>
      </div>
    </div>
  );
}

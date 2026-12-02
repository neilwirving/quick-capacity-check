import { useState } from 'react';
import { Calendar, Layers, X } from 'lucide-react';
import {
  CDE_MAPPING_PROFILES,
  getCdeProfileById,
  mapHeadersWithProfile,
  type CdeProfileId,
} from '../trace/cdeProfiles';
import type { ParsedRawTable, ParsedSheetTable } from '../trace/parser';
import type { CaseRegisterColumnMapping, DateOrderPreference } from '../trace/schema';

interface Props {
  fileName: string;
  parsed: ParsedRawTable;
  onConfirm: (result: {
    sheet: ParsedSheetTable;
    mapping: CaseRegisterColumnMapping;
    dateOrder: DateOrderPreference;
    profileId: CdeProfileId;
  }) => void;
  onCancel: () => void;
}

const FIELDS: Array<{
  key: keyof CaseRegisterColumnMapping;
  label: string;
  required?: boolean;
  hint: string;
}> = [
  { key: 'caseId', label: 'Case / RFI / Submittal ID', required: true, hint: 'Unique identifier per item' },
  { key: 'requestDate', label: 'Request / Raised Date', required: true, hint: 'When work was requested or opened' },
  { key: 'firstSubmittedDate', label: 'First Submitted Date', hint: 'When draft first entered review' },
  { key: 'reviewStartedDate', label: 'Review Started Date', hint: 'Separates inbox wait from active checking' },
  { key: 'approvedReleasedDate', label: 'Approved / Issued Date', hint: 'Usable release date (blank if open)' },
  { key: 'status', label: 'Status Column', hint: 'Accepted / Open / Returned / Cancelled' },
  { key: 'reworkCycles', label: 'Rework / Revision Cycles', hint: 'Number of returns or rev code (0 / Rev A = first pass)' },
  { key: 'authorMinutes', label: 'Author Minutes (Optional)', hint: 'Active drafting labour minutes' },
  { key: 'reviewerMinutes', label: 'Reviewer Minutes (Optional)', hint: 'Active checking labour minutes' },
  { key: 'discipline', label: 'Discipline / Package (Optional)', hint: 'For stratified comparison' },
];

export function ColumnMapperModal({ fileName, parsed, onConfirm, onCancel }: Props) {
  const [selectedSheetName, setSelectedSheetName] = useState<string>(parsed.sheetName);
  const activeSheet: ParsedSheetTable =
    (parsed.allSheets && parsed.allSheets[selectedSheetName]) || parsed;

  const [profileId, setProfileId] = useState<CdeProfileId>('auto');
  const [mapping, setMapping] = useState<CaseRegisterColumnMapping>(activeSheet.suggestedMapping);
  const [dateOrder, setDateOrder] = useState<DateOrderPreference>('auto');

  const previewRows = activeSheet.rows.slice(0, 4);
  const canSubmit = Boolean(mapping.requestDate || mapping.firstSubmittedDate);

  const handleSelectProfile = (nextId: CdeProfileId) => {
    setProfileId(nextId);
    const profile = getCdeProfileById(nextId);
    setMapping(mapHeadersWithProfile(activeSheet.headers, nextId));
    setDateOrder(profile.defaultDateOrder);
  };

  const handleSelectSheet = (nextSheetName: string) => {
    setSelectedSheetName(nextSheetName);
    const nextSheet = (parsed.allSheets && parsed.allSheets[nextSheetName]) || parsed;
    setMapping(mapHeadersWithProfile(nextSheet.headers, profileId));
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mapper-title">
      <div className="modal-panel wide">
        <div className="sheet-header">
          <div>
            <div className="sheet-kicker">Local File Mapper · Zero Server Upload</div>
            <h2 id="mapper-title">Map columns from {fileName}</h2>
            <p className="sheet-sub">
              Detected {activeSheet.rows.length} rows and {activeSheet.headers.length} columns.
              Pick a CDE preset below or fine-tune column matches manually.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onCancel} aria-label="Close mapper">
            <X size={15} />
          </button>
        </div>

        {/* One-Click CDE Presets */}
        <div className="mapper-toolbar">
          <div>
            <div className="sheet-kicker" style={{ marginBottom: 6 }}>
              One-Click CDE Export Profile
            </div>
            <div className="preset-bar" style={{ marginBottom: 0 }}>
              {CDE_MAPPING_PROFILES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`preset-btn ${profileId === p.id ? 'active' : ''}`}
                  onClick={() => handleSelectProfile(p.id)}
                  title={p.description}
                >
                  {p.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="mapper-options-row">
            {parsed.sheetNames.length > 1 && (
              <div className="form-field">
                <label htmlFor="map-sheet-select">
                  <Layers size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Excel Worksheet
                </label>
                <select
                  id="map-sheet-select"
                  className="field-select"
                  value={selectedSheetName}
                  onChange={(e) => handleSelectSheet(e.target.value)}
                >
                  {parsed.sheetNames.map((name) => {
                    const count = parsed.allSheets?.[name]?.rows.length ?? 0;
                    return (
                      <option key={name} value={name}>
                        {name} ({count} rows)
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="map-date-order">
                <Calendar size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Date Format
              </label>
              <select
                id="map-date-order"
                className="field-select"
                value={dateOrder}
                onChange={(e) => setDateOrder(e.target.value as DateOrderPreference)}
              >
                <option value="auto">
                  Auto-detect (detected: {activeSheet.detectedDateOrder === 'mdy' ? 'US MM/DD/YYYY' : 'UK/AU DD/MM/YYYY'})
                </option>
                <option value="dmy">UK / AU / ISO (DD/MM/YYYY)</option>
                <option value="mdy">US (MM/DD/YYYY)</option>
              </select>
            </div>
          </div>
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
                {activeSheet.headers.map((h) => (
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
                  {activeSheet.headers.slice(0, 6).map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, idx) => (
                  <tr key={idx}>
                    {activeSheet.headers.slice(0, 6).map((h) => (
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
            onClick={() =>
              onConfirm({
                sheet: activeSheet,
                mapping,
                dateOrder,
                profileId,
              })
            }
          >
            Run Local Workflow Analysis
          </button>
        </div>
      </div>
    </div>
  );
}

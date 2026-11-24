import { useMemo, useState } from 'react';
import { BookOpen, FileSpreadsheet, FileText, Lock, SlidersHorizontal } from 'lucide-react';
import { BriefExportModal } from './components/BriefExportModal';
import { MethodologyDrawer } from './components/MethodologyDrawer';
import { PrintableBrief } from './components/PrintableBrief';
import { SimulatorView } from './components/SimulatorView';
import { TraceAnalyserView } from './components/TraceAnalyserView';
import { compareBaselineAndIntervention } from './engine/desSimulator';
import { getPresetById } from './engine/presets';
import { diagnoseConstraint } from './engine/tocDiagnosis';
import type { SimulatorInputs } from './engine/types';
import { traceToSimulatorInputs } from './trace/metrics';
import type { TraceAnalysisResult } from './trace/schema';
import { decodeScenarioFromHash } from './utils/urlState';

export function App() {
  const [activeMode, setActiveMode] = useState<'simulator' | 'trace'>('simulator');
  const [inputs, setInputs] = useState<SimulatorInputs>(() => {
    const defaultInputs = getPresetById('steady-design-drawings').inputs;
    if (typeof window !== 'undefined' && window.location.hash) {
      const decoded = decodeScenarioFromHash(window.location.hash, defaultInputs);
      if (decoded) return decoded;
    }
    return defaultInputs;
  });
  const [trace, setTrace] = useState<TraceAnalysisResult | null>(null);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const comparison = useMemo(() => compareBaselineAndIntervention(inputs), [inputs]);
  const diagnosis = useMemo(
    () =>
      diagnoseConstraint(
        inputs,
        comparison,
        inputs.presetId === 'custom-trace' ? 'trace-seeded' : 'synthetic',
      ),
    [inputs, comparison],
  );

  const handleSelectPreset = (presetId: string) => {
    const preset = getPresetById(presetId);
    setInputs(preset.inputs);
  };

  const handleSeedSimulatorFromTrace = (result: TraceAnalysisResult) => {
    const seeded = traceToSimulatorInputs(result);
    setInputs(seeded);
    setActiveMode('simulator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <div className="app-shell">
        <header className="masthead">
          <div className="container">
            <div className="masthead-top">
              <div className="brand-lockup">
                <span className="brand-mark">Quick Capacity Check</span>
                <span className="brand-divider" aria-hidden="true">
                  /
                </span>
                <span className="brand-sub">Construction AI &amp; Workflow Diagnostic</span>
              </div>

              <div className="masthead-actions">
                <span
                  className="privacy-tag"
                  title="All calculations and CSV parsing execute locally in your browser"
                >
                  <Lock size={12} /> Local-first · Zero project data uploaded
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setMethodologyOpen(true)}
                >
                  <BookOpen size={14} /> Methodology &amp; Limits
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => setExportOpen(true)}
                >
                  <FileText size={14} /> Executive Brief
                </button>
              </div>
            </div>

            <div className="hero-band">
              <div className="hero-copy">
                <h1>Quick Capacity Check</h1>
                <p className="hero-lead">
                  Before spending money on AI tools, test one practical question:{' '}
                  <strong>
                    will faster drafting actually get usable construction work approved sooner, or
                    will it simply pile more work onto busy reviewers?
                  </strong>
                </p>
              </div>

              <nav className="mode-tabs" aria-label="Diagnostic mode">
                <button
                  type="button"
                  id="tab-simulator"
                  className={`mode-tab ${activeMode === 'simulator' ? 'active' : ''}`}
                  aria-pressed={activeMode === 'simulator'}
                  onClick={() => setActiveMode('simulator')}
                >
                  <SlidersHorizontal size={15} />
                  Mode A · Queue Simulator
                </button>
                <button
                  type="button"
                  id="tab-trace"
                  className={`mode-tab ${activeMode === 'trace' ? 'active' : ''}`}
                  aria-pressed={activeMode === 'trace'}
                  onClick={() => setActiveMode('trace')}
                >
                  <FileSpreadsheet size={15} />
                  Mode B · 20–30 Case Trace
                </button>
              </nav>
            </div>

            {/* Plain-language aim & two-mode orientation */}
            <div className="aim-banner">
              <div className="aim-col">
                <div className="aim-label">Why this site exists</div>
                <p>
                  Construction teams often assume that if AI drafts drawings, RFIs, RAMS, or
                  commercial claims twice as fast, the project will move twice as fast. In reality,
                  drafting is rarely the only limit—senior checking, rework loops, and sign-off
                  authority often hold up usable release. This free diagnostic helps you see where
                  the real bottleneck sits first.
                </p>
              </div>
              <div className="aim-modes">
                <div className="aim-mode-item">
                  <strong>Mode A — 5-Minute Simulator:</strong> No data needed. Adjust simple
                  sliders to match a typical workflow and see whether AI drafting helps—or causes a
                  review pile-up.
                </div>
                <div className="aim-mode-item">
                  <strong>Mode B — Real Project Check:</strong> Drop a 20–30 row CSV/Excel export
                  from your own tracker (100% private in your browser) to see where calendar days
                  are really being lost.
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="workspace">
          <div className="container">
            {activeMode === 'simulator' ? (
              <SimulatorView
                inputs={inputs}
                onChange={setInputs}
                onSelectPreset={handleSelectPreset}
                comparison={comparison}
                diagnosis={diagnosis}
                onOpenExport={() => setExportOpen(true)}
              />
            ) : (
              <TraceAnalyserView
                trace={trace}
                onTraceLoaded={setTrace}
                onSeedSimulator={handleSeedSimulatorFromTrace}
                onOpenExport={() => setExportOpen(true)}
              />
            )}
          </div>
        </main>

        <footer className="site-footer">
          <div className="container footer-inner">
            <div>
              <strong>Quick Capacity Check.</strong> Local-first workflow queueing and constraint
              diagnostic built on Little’s Law, scoped Kingman VUT and Theory of Constraints.
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setMethodologyOpen(true)}
              >
                Methodology &amp; Limits
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setExportOpen(true)}
              >
                Get Executive Brief
              </button>
            </div>
          </div>
        </footer>
      </div>

      <MethodologyDrawer open={methodologyOpen} onClose={() => setMethodologyOpen(false)} />

      <BriefExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        activeMode={activeMode}
        inputs={inputs}
        comparison={comparison}
        diagnosis={diagnosis}
        trace={trace}
      />

      <PrintableBrief
        activeMode={activeMode}
        inputs={inputs}
        comparison={comparison}
        diagnosis={diagnosis}
        trace={trace}
      />
    </>
  );
}

export default App;

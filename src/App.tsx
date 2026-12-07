import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  FileSpreadsheet,
  FileText,
  Lock,
  PlayCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { BriefExportModal } from './components/BriefExportModal';
import { MethodologyDrawer } from './components/MethodologyDrawer';
import { PrintableBrief } from './components/PrintableBrief';
import { SimulatorView } from './components/SimulatorView';
import { TraceAnalyserView } from './components/TraceAnalyserView';
import { WalkthroughModal } from './components/WalkthroughModal';
import { compareBaselineAndIntervention } from './engine/desSimulator';
import { getPresetById } from './engine/presets';
import { diagnoseConstraint } from './engine/tocDiagnosis';
import type { SimulatorInputs } from './engine/types';
import { SHOW_TRACE_ANALYSER } from './features';
import { traceToSimulatorInputs, type TraceReviewerCalibration } from './trace/metrics';
import type { TraceAnalysisResult } from './trace/schema';
import { trackEvent } from './utils/analytics';
import type { BriefCustomization } from './utils/briefExporter';
import { hasUnlockedLeadBrief } from './utils/leadAdapter';
import { decodeScenarioFromHash } from './utils/urlState';

export function App() {
  const [activeMode, setActiveMode] = useState<'simulator' | 'trace'>('simulator');
  const effectiveMode: 'simulator' | 'trace' = SHOW_TRACE_ANALYSER ? activeMode : 'simulator';
  const [initialScenario] = useState<{ inputs: SimulatorInputs; fromLink: boolean }>(() => {
    const defaultInputs = getPresetById('ai-surge-overload').inputs;
    if (typeof window !== 'undefined' && window.location.hash) {
      const hashFallback: SimulatorInputs = {
        ...getPresetById('steady-design-drawings').inputs,
        presetId: undefined,
      };
      const decoded = decodeScenarioFromHash(window.location.hash, hashFallback);
      if (decoded) return { inputs: decoded, fromLink: true };
    }
    return { inputs: defaultInputs, fromLink: false };
  });
  const [inputs, setInputs] = useState<SimulatorInputs>(initialScenario.inputs);
  const [loadedFromScenarioLink, setLoadedFromScenarioLink] = useState<boolean>(
    initialScenario.fromLink,
  );
  const [trace, setTrace] = useState<TraceAnalysisResult | null>(null);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [briefUnlocked, setBriefUnlocked] = useState<boolean>(() => hasUnlockedLeadBrief());
  const [briefCustomization, setBriefCustomization] = useState<BriefCustomization>({
    customTitle: '',
    preparedFor: '',
  });

  const portfolioUrl = (import.meta.env.VITE_PORTFOLIO_URL as string | undefined)?.trim();
  const portfolioLabel =
    (import.meta.env.VITE_PORTFOLIO_LABEL as string | undefined)?.trim() || 'Back to Portfolio';
  const brandName =
    (import.meta.env.VITE_BRAND_NAME as string | undefined)?.trim() || 'Quick Capacity Check';

  const comparison = useMemo(() => compareBaselineAndIntervention(inputs), [inputs]);
  const diagnosis = useMemo(
    () =>
      diagnoseConstraint(
        inputs,
        comparison,
        SHOW_TRACE_ANALYSER && inputs.presetId === 'custom-trace' ? 'trace-seeded' : 'synthetic',
      ),
    [inputs, comparison],
  );

  const handleSelectMode = (nextMode: 'simulator' | 'trace') => {
    if (!SHOW_TRACE_ANALYSER) return;
    if (nextMode !== activeMode) {
      trackEvent('mode_switched', { mode: nextMode });
    }
    setActiveMode(nextMode);
  };

  const handleSelectPreset = (presetId: string) => {
    const preset = getPresetById(presetId);
    trackEvent('preset_selected', { preset: preset.id });
    setLoadedFromScenarioLink(false);
    setInputs(preset.inputs);
  };

  const handleResetExample = () => {
    setLoadedFromScenarioLink(false);
    setInputs(getPresetById('ai-surge-overload').inputs);
  };

  const handleSeedSimulatorFromTrace = (
    result: TraceAnalysisResult,
    calibration: TraceReviewerCalibration,
  ) => {
    const seeded = traceToSimulatorInputs(result, calibration);
    setInputs(seeded);
    setActiveMode('simulator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenExport = () => {
    trackEvent('brief_modal_opened', { mode: effectiveMode, unlocked: briefUnlocked });
    setExportOpen(true);
  };

  const handleOpenWalkthrough = () => {
    trackEvent('walkthrough_opened', { mode: effectiveMode });
    setWalkthroughOpen(true);
  };

  const handleOpenMethodology = () => {
    trackEvent('methodology_opened', { mode: effectiveMode });
    setMethodologyOpen(true);
  };

  return (
    <>
      <div className="app-shell">
        <header className="masthead">
          <div className="container">
            <div className="masthead-top">
              <div className="brand-lockup">
                {portfolioUrl && (
                  <>
                    <a
                      href={portfolioUrl}
                      className="portfolio-back-link"
                      rel="noreferrer"
                    >
                      <ArrowLeft size={12} /> {portfolioLabel}
                    </a>
                    <span className="brand-divider" aria-hidden="true">
                      /
                    </span>
                  </>
                )}
                <span className="brand-mark">{brandName}</span>
                <span className="brand-divider" aria-hidden="true">
                  /
                </span>
                <span className="brand-sub">Construction AI &amp; Workflow Diagnostic</span>
              </div>

              <div className="masthead-actions">
                <span
                  className="privacy-tag"
                  title={
                    SHOW_TRACE_ANALYSER
                      ? 'All calculations and CSV parsing execute locally in your browser'
                      : 'All calculations execute locally in your browser'
                  }
                >
                  <Lock size={12} />{' '}
                  {SHOW_TRACE_ANALYSER
                    ? 'Local-first · Zero project data uploaded'
                    : 'Local-first · Runs in your browser'}
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleOpenWalkthrough}
                >
                  <PlayCircle size={14} /> 60s Walkthrough
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={handleOpenMethodology}
                >
                  <BookOpen size={14} /> Methodology
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={handleOpenExport}
                >
                  <FileText size={14} /> Executive Brief
                </button>
              </div>
            </div>

            <div className="hero-band compact">
              <div className="hero-copy">
                <h1>Quick Capacity Check</h1>
                {SHOW_TRACE_ANALYSER ? (
                  <p className="hero-lead">
                    Will faster AI drafting get usable drawings, RFIs, RAMS, or claims approved
                    sooner—or simply{' '}
                    <strong>pile work onto busy reviewers and rework loops?</strong> Test in 2 minutes
                    with sliders or drop 20–30 real cases privately in your browser.
                  </p>
                ) : (
                  <p className="hero-lead">
                    See whether faster drafting gets more work approved or just moves the queue.
                  </p>
                )}
              </div>

              {SHOW_TRACE_ANALYSER && (
                <nav className="mode-tabs" aria-label="Diagnostic mode">
                  <button
                    type="button"
                    id="tab-simulator"
                    className={`mode-tab ${effectiveMode === 'simulator' ? 'active' : ''}`}
                    aria-pressed={effectiveMode === 'simulator'}
                    onClick={() => handleSelectMode('simulator')}
                  >
                    <SlidersHorizontal size={15} />
                    Mode A · Queue Simulator
                  </button>
                  <button
                    type="button"
                    id="tab-trace"
                    className={`mode-tab ${effectiveMode === 'trace' ? 'active' : ''}`}
                    aria-pressed={effectiveMode === 'trace'}
                    onClick={() => handleSelectMode('trace')}
                  >
                    <FileSpreadsheet size={15} />
                    Mode B · 20–30 Case Trace
                  </button>
                </nav>
              )}
            </div>
          </div>
        </header>

        <main className="workspace">
          <div className="container">
            {effectiveMode === 'simulator' ? (
              <SimulatorView
                inputs={inputs}
                onChange={setInputs}
                onSelectPreset={handleSelectPreset}
                onResetExample={handleResetExample}
                loadedFromScenarioLink={loadedFromScenarioLink}
                comparison={comparison}
                diagnosis={diagnosis}
                briefUnlocked={briefUnlocked}
                onBriefUnlocked={() => setBriefUnlocked(true)}
                onOpenExport={handleOpenExport}
                onOpenWalkthrough={handleOpenWalkthrough}
              />
            ) : (
              <TraceAnalyserView
                trace={trace}
                onTraceLoaded={setTrace}
                onSeedSimulator={handleSeedSimulatorFromTrace}
                briefUnlocked={briefUnlocked}
                onBriefUnlocked={() => setBriefUnlocked(true)}
                onOpenExport={handleOpenExport}
                onOpenWalkthrough={handleOpenWalkthrough}
              />
            )}
          </div>
        </main>

        <footer className="site-footer">
          <div className="container footer-inner">
            <div>
              <strong>{brandName}.</strong> Browser-local workflow queueing and constraint
              diagnostic built on Little’s Law, scoped queueing maths, and Theory of Constraints.
              {portfolioUrl && (
                <>
                  {' '}
                  ·{' '}
                  <a href={portfolioUrl} rel="noreferrer" className="footer-link">
                    {portfolioLabel}
                  </a>
                </>
              )}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleOpenWalkthrough}
              >
                60s Walkthrough
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={handleOpenMethodology}
              >
                Methodology &amp; Limits
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleOpenExport}
              >
                Preview &amp; Export Brief
              </button>
            </div>
          </div>
        </footer>
      </div>

      <MethodologyDrawer open={methodologyOpen} onClose={() => setMethodologyOpen(false)} />

      <WalkthroughModal
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
        onSwitchMode={handleSelectMode}
      />

      <BriefExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        activeMode={effectiveMode}
        inputs={inputs}
        comparison={comparison}
        diagnosis={diagnosis}
        trace={SHOW_TRACE_ANALYSER ? trace : null}
        unlocked={briefUnlocked}
        onUnlocked={() => setBriefUnlocked(true)}
        customization={briefCustomization}
        onChangeCustomization={setBriefCustomization}
      />

      <PrintableBrief
        activeMode={effectiveMode}
        inputs={inputs}
        comparison={comparison}
        diagnosis={diagnosis}
        trace={SHOW_TRACE_ANALYSER ? trace : null}
        customization={briefCustomization}
      />
    </>
  );
}

export default App;

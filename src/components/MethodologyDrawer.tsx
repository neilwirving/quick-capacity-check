import { X } from 'lucide-react';
import { SHOW_TRACE_ANALYSER } from '../features';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function MethodologyDrawer({ open, onClose }: Props) {
  if (!open) return null;

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="sheet-header">
          <div>
            <div className="sheet-kicker">How the Calculations Work</div>
            <h2 id="methodology-title">Methodology &amp; Limits</h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close drawer">
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
            fontSize: 'var(--text-sm)',
            color: 'var(--ink-secondary)',
          }}
        >
          <section>
            <h3 style={{ marginBottom: 4 }}>1. Five Distinct Capacities</h3>
            <p>
              Construction roles bundle five different capacities: <strong>production</strong>{' '}
              (creating information), <strong>judgement</strong> (interpreting uncertainty),{' '}
              <strong>assurance</strong> (checking suitability), <strong>authority</strong> (holding
              decision rights) and <strong>delivery</strong> (turning approvals into physical work).
              AI reduces the effort of bounded production faster than the other four.
            </p>
          </section>

          <section>
            <h3 style={{ marginBottom: 4 }}>2. Three Separate Outcomes</h3>
            <p>
              Saving drafting effort, shortening elapsed days from request to usable release, and
              lifting accepted throughput per week are distinct outcomes. Faster drafting does not
              automatically speed up accepted release if the queue shifts to checking,
              clarification, rework or approval.
            </p>
          </section>

          <section>
            <h3 style={{ marginBottom: 4 }}>3. Queueing Equations &amp; Simulation</h3>
            <ul className="counter-list">
              <li>
                <strong>Finite-window occupancy (Little’s Law):</strong> calculates exact occupancy
                area <span className="mono">A = Σ max(0, min(d_i, T) − max(a_i, 0))</span>,
                retaining partial residence of open cases rather than dropping unfinished items.
              </li>
              <li>
                <strong>Scoped Kingman VUT:</strong> applies{' '}
                <span className="mono">E[W_q] ≈ [ρ/(1−ρ)] × [(c_a²+c_s²)/2] × E[S]</span> only when
                offered load <span className="mono">ρ &lt; 1</span>. The utilisation curve is
                hyperbolic (<span className="mono">1/(1−ρ)²</span> slope), not exponential.
              </li>
              <li>
                <strong>Overload conservation (ρ ≥ 1):</strong> steady-state queueing formulas are
                invalid under overload; the tool switches to transient backlog-growth accounting and
                a seeded discrete-event simulation (28 replications) covering rework loops and
                multi-reviewer pools.
              </li>
              <li>
                <strong>Admission caps:</strong> never hide deferred requests. Items held back from
                review are tracked explicitly as displaced external backlog.
              </li>
            </ul>
          </section>

          <section>
            <h3 style={{ marginBottom: 4 }}>4. Testing Counter-Cases</h3>
            <p>
              Assurance congestion is not inevitable. Automated pre-screening, structured context
              checks, risk-tiered triage, or spare checking capacity can allow drafting speed-ups to
              translate into faster usable release. Use the pre-screen and triage sliders to test
              those interventions directly.
            </p>
          </section>

          <section>
            <h3 style={{ marginBottom: 4 }}>5. Privacy &amp; Browser-Local Processing</h3>
            <p>
              {SHOW_TRACE_ANALYSER
                ? 'All CSV/XLSX parsing, flow conservation checks, queueing calculations and PDF/Markdown generation run 100% locally inside your browser. No project files, case IDs or timestamps ever leave your device.'
                : 'All queueing calculations, discrete-event simulations and PDF/Markdown brief exports run 100% locally inside your browser. Your workflow parameters stay on your device.'}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

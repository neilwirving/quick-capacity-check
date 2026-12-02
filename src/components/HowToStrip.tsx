import { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, PlayCircle } from 'lucide-react';

export interface HowToStep {
  number: string;
  title: string;
  body: string;
}

interface Props {
  title: string;
  steps: HowToStep[];
  defaultOpen?: boolean;
  onOpenWalkthrough?: () => void;
}

export function HowToStrip({
  title,
  steps,
  defaultOpen = false,
  onOpenWalkthrough,
}: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="howto-strip" aria-label={title}>
      <div className="howto-header">
        <div className="howto-title-group">
          <HelpCircle size={15} className="howto-icon" />
          <span className="howto-title">{title}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {onOpenWalkthrough && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={onOpenWalkthrough}
            >
              <PlayCircle size={13} /> 60-Second Walkthrough
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
          >
            {open ? (
              <>
                Hide steps <ChevronUp size={13} />
              </>
            ) : (
              <>
                Show 3 steps <ChevronDown size={13} />
              </>
            )}
          </button>
        </div>
      </div>

      {open && (
        <div className="howto-steps">
          {steps.map((s) => (
            <div key={s.number} className="howto-step">
              <div className="howto-step-num">{s.number}</div>
              <div>
                <div className="howto-step-heading">{s.title}</div>
                <p className="howto-step-body">{s.body}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

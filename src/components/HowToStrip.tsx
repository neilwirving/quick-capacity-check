import { useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';

export interface HowToStep {
  number: string;
  title: string;
  body: string;
}

interface Props {
  title: string;
  steps: HowToStep[];
  defaultOpen?: boolean;
}

export function HowToStrip({ title, steps, defaultOpen = true }: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="howto-strip" aria-label={title}>
      <div className="howto-header">
        <div className="howto-title-group">
          <HelpCircle size={15} className="howto-icon" />
          <span className="howto-title">{title}</span>
        </div>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? (
            <>
              Hide guide <ChevronUp size={13} />
            </>
          ) : (
            <>
              How to use <ChevronDown size={13} />
            </>
          )}
        </button>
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

import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { hasUnlockedLeadBrief, submitLeadCapture } from '../utils/leadAdapter';

interface Props {
  activeMode: 'simulator' | 'trace';
  diagnosedConstraint: string;
  workflowName: string;
  onUnlocked: () => void;
}

export function InlineLeadCard({
  activeMode,
  diagnosedConstraint,
  workflowName,
  onUnlocked,
}: Props) {
  const [unlocked, setUnlocked] = useState<boolean>(() => hasUnlockedLeadBrief());
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Operations / Delivery Director');
  const [firmType, setFirmType] = useState('Main Contractor');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (unlocked) {
    return (
      <section className="inline-lead-card unlocked">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <CheckCircle2 size={18} style={{ color: 'var(--teal)', flexShrink: 0 }} />
          <div>
            <strong>Executive Capacity Brief &amp; CSV Templates Unlocked.</strong> Export your
            current PDF/Markdown brief at any time using the button on the right.
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={onUnlocked}>
          Open Downloads &amp; Print Brief <ArrowRight size={14} />
        </button>
      </section>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setErrorMsg('Please enter a valid work email address.');
      return;
    }
    setSubmitting(true);
    await submitLeadCapture({
      email: trimmed,
      role,
      firmType,
      activeMode,
      diagnosedConstraint,
      workflowName,
      submittedAtIso: new Date().toISOString(),
    });
    setSubmitting(false);
    setUnlocked(true);
    onUnlocked();
  };

  return (
    <section className="inline-lead-card" aria-label="Unlock Executive Capacity Brief">
      <div className="inline-lead-copy">
        <div className="sheet-kicker" style={{ color: 'var(--teal)' }}>
          Free Board-Ready Output · No Account Required
        </div>
        <h3>Take This Diagnosis to Your Leadership Team</h3>
        <p className="sheet-sub" style={{ fontSize: 'var(--text-sm)', marginTop: 4 }}>
          Enter your work email to unlock a formatted <strong>Print/PDF Executive Capacity Brief</strong>,{' '}
          <strong>Markdown report</strong>, and <strong>CDE 30-case tracking templates</strong>.
        </p>
      </div>

      <form className="inline-lead-form" onSubmit={handleSubmit}>
        <div className="inline-lead-inputs">
          <div className="form-field">
            <label htmlFor="inline-email">Work email *</label>
            <input
              id="inline-email"
              type="email"
              required
              className="field-input"
              placeholder="name@company.co.uk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="inline-role">Role</label>
            <select
              id="inline-role"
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
            <label htmlFor="inline-firm">Organisation</label>
            <select
              id="inline-firm"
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
          <div className="issue-item error" style={{ marginTop: 8 }}>
            {errorMsg}
          </div>
        )}

        <div className="inline-lead-footer">
          <div>
            <span className="inline-privacy-note">
              <ShieldCheck size={13} /> Zero project data or uploaded files leave your browser.
            </span>
            <div className="control-hint" style={{ marginTop: 2 }}>
              We’ll only use your email for this brief and occasional construction capacity
              resources — unsubscribe anytime.
            </div>
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <Mail size={14} /> {submitting ? 'Unlocking…' : 'Unlock Executive Brief & Templates'}
          </button>
        </div>
      </form>
    </section>
  );
}

import { ArrowRight, PlayCircle, ShieldCheck, SlidersHorizontal, FileSpreadsheet, FileText, X } from 'lucide-react';
import { SHOW_TRACE_ANALYSER } from '../features';

interface Props {
  open: boolean;
  onClose: () => void;
  onSwitchMode: (mode: 'simulator' | 'trace') => void;
}

function resolveEmbedTarget(rawUrl: string): { kind: 'iframe' | 'video'; src: string } | null {
  const url = rawUrl.trim();
  if (!url) return null;

  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { kind: 'video', src: url };
  }

  // Loom share -> embed
  const loomMatch = url.match(/loom\.com\/share\/([a-zA-Z0-9]+)/);
  if (loomMatch) {
    return { kind: 'iframe', src: `https://www.loom.com/embed/${loomMatch[1]}?hide_owner=true&hide_share=true` };
  }

  // YouTube watch / short -> nocookie embed
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) {
    return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0` };
  }

  // Vimeo -> player embed
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}?dnt=1` };
  }

  // Any explicit embed URL (e.g. Cloudflare Stream iframe)
  if (/^https:\/\//i.test(url)) {
    return { kind: 'iframe', src: url };
  }

  return null;
}

const FULL_BEATS = [
  {
    step: '01 · 15 sec',
    icon: SlidersHorizontal,
    title: 'Match your real weekly desk',
    body: 'Pick a preset (Design Drawings, Submittals & RFIs, RAMS, or Commercial CEs) and nudge weekly arrivals, reviewers, checking hours, and first-pass acceptance.',
  },
  {
    step: '02 · 20 sec',
    icon: PlayCircle,
    title: 'Test drafting speed vs. review relief',
    body: 'Click one of the Intervention Recipes — compare “AI Drafting Only” against “AI + Volume Surge”, “Pre-Screen & Triage”, or “Reinvest Saved Hours in Review”.',
  },
  {
    step: '03 · 15 sec',
    icon: FileSpreadsheet,
    title: 'Ground it in 20–30 real cases (Mode B)',
    body: 'Drop an anonymised Aconex, Procore, ACC, Viewpoint, or Excel export — processed 100% locally in your browser — and seed the simulator directly from your own rates.',
  },
  {
    step: '04 · 10 sec',
    icon: FileText,
    title: 'Export a board-ready Executive Brief',
    body: 'Preview the visual PDF/Markdown brief (with charts and five Theory-of-Constraints steps) to take straight to your delivery, design, or commercial review.',
  },
];

const SIMULATOR_BEATS = [
  {
    step: '01 · 20 sec',
    icon: SlidersHorizontal,
    title: 'Match your real weekly desk',
    body: 'Pick a preset (Design Drawings, Submittals & RFIs, RAMS, or Commercial CEs) and nudge weekly arrivals, reviewers, checking hours, and first-pass acceptance.',
  },
  {
    step: '02 · 25 sec',
    icon: PlayCircle,
    title: 'Test drafting speed vs. review relief',
    body: 'Click one of the Intervention Recipes — compare “AI Drafting Only” against “AI + Volume Surge”, “Pre-Screen & Triage”, or “Reinvest Saved Hours in Checking”.',
  },
  {
    step: '03 · 15 sec',
    icon: FileText,
    title: 'Export a board-ready Executive Brief',
    body: 'Preview the visual PDF/Markdown brief (with charts and five Theory-of-Constraints steps) to take straight to your delivery, design, or commercial review.',
  },
];

export function WalkthroughModal({ open, onClose, onSwitchMode }: Props) {
  if (!open) return null;

  const rawVideoUrl = (import.meta.env.VITE_WALKTHROUGH_VIDEO_URL as string | undefined)?.trim() ?? '';
  const embed = resolveEmbedTarget(rawVideoUrl);
  const beats = SHOW_TRACE_ANALYSER ? FULL_BEATS : SIMULATOR_BEATS;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkthrough-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel wide">
        <div className="sheet-header">
          <div>
            <div className="sheet-kicker">60-Second Guided Walkthrough</div>
            <h2 id="walkthrough-modal-title">How to Test Your Bottleneck Before Buying AI</h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close walkthrough">
            <X size={15} />
          </button>
        </div>

        {embed ? (
          <div className="video-frame-wrap">
            {embed.kind === 'video' ? (
              <video controls playsInline preload="metadata" className="video-frame">
                <source src={embed.src} />
              </video>
            ) : (
              <iframe
                src={embed.src}
                title="Quick Capacity Check walkthrough video"
                className="video-frame"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>
        ) : (
          <div>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)', marginBottom: 14 }}>
              {SHOW_TRACE_ANALYSER
                ? 'Most construction AI pilots measure how fast a draft gets written — then wonder why drawings, RFIs, and RAMS still wait weeks for usable release. Here is the 4-step path through this diagnostic:'
                : 'Most construction AI pilots measure how fast a draft gets written — then wonder why drawings, RFIs, and RAMS still wait weeks for usable release. Here is the 3-step path through Quick Capacity Check:'}
            </p>
            <div className={`walkthrough-grid${SHOW_TRACE_ANALYSER ? '' : ' three-col'}`}>
              {beats.map((beat) => {
                const Icon = beat.icon;
                return (
                  <div key={beat.step} className="walkthrough-card">
                    <div className="walkthrough-card-head">
                      <span className="howto-step-num">{beat.step}</span>
                      <Icon size={15} style={{ color: 'var(--teal)' }} />
                    </div>
                    <div className="walkthrough-card-title">{beat.title}</div>
                    <p className="walkthrough-card-body">{beat.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="walkthrough-footer">
          <span className="inline-privacy-note">
            <ShieldCheck size={14} />{' '}
            {SHOW_TRACE_ANALYSER
              ? '100% browser-local — zero project files or registers ever uploaded.'
              : '100% browser-local — all calculations run privately in your browser.'}
          </span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {SHOW_TRACE_ANALYSER && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  onSwitchMode('trace');
                  onClose();
                }}
              >
                Try Mode B Sample Trace
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => {
                onSwitchMode('simulator');
                onClose();
              }}
            >
              {SHOW_TRACE_ANALYSER ? 'Start in Mode A' : 'Start Quick Capacity Check'}{' '}
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

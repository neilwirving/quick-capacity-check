/**
 * Privacy-first analytics & zero-project-data funnel event dispatcher.
 * - Never sends emails, project names, file names, case IDs, or uploaded rows.
 * - Dynamically injects Cloudflare Web Analytics beacon ONLY if VITE_CF_ANALYTICS_TOKEN is set.
 * - Dispatches lightweight funnel events to Plausible, Umami, or optional VITE_FUNNEL_WEBHOOK_URL.
 */

export type FunnelEventName =
  | 'mode_switched'
  | 'preset_selected'
  | 'recipe_applied'
  | 'walkthrough_opened'
  | 'methodology_opened'
  | 'scenario_link_copied'
  | 'trace_sample_loaded'
  | 'trace_file_parsed'
  | 'trace_cde_profile_applied'
  | 'trace_seeded_simulator'
  | 'brief_modal_opened'
  | 'brief_preview_viewed'
  | 'brief_unlocked'
  | 'brief_exported';

type SafeEventProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: SafeEventProps }) => void;
    umami?: { track: (event: string, data?: SafeEventProps) => void };
  }
}

let cfBeaconInjected = false;

export function initPrivacyAnalytics(): void {
  if (typeof document === 'undefined' || cfBeaconInjected) return;
  const token = (import.meta.env.VITE_CF_ANALYTICS_TOKEN as string | undefined)?.trim();
  if (!token) return;

  cfBeaconInjected = true;
  const script = document.createElement('script');
  script.defer = true;
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute('data-cf-beacon', JSON.stringify({ token }));
  document.head.appendChild(script);
}

export function trackEvent(name: FunnelEventName, props: SafeEventProps = {}): void {
  if (typeof window === 'undefined') return;

  try {
    if (typeof window.plausible === 'function') {
      window.plausible(name, { props });
    }
    if (window.umami && typeof window.umami.track === 'function') {
      window.umami.track(name, props);
    }

    const webhookUrl = (import.meta.env.VITE_FUNNEL_WEBHOOK_URL as string | undefined)?.trim();
    if (webhookUrl) {
      const body = JSON.stringify({
        event: name,
        props,
        path: window.location.pathname,
        ts: new Date().toISOString(),
      });
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([body], { type: 'application/json' });
        navigator.sendBeacon(webhookUrl, blob);
      } else {
        void fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => {});
      }
    }
  } catch {
    // Analytics must never interrupt user workflows
  }
}

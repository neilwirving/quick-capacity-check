export interface LeadSubmissionPayload {
  email: string;
  role: string;
  firmType: string;
  activeMode: 'simulator' | 'trace';
  diagnosedConstraint: string;
  workflowName: string;
  submittedAtIso: string;
}

export interface LeadSubmissionResult {
  delivered: boolean;
  message: string;
}

const LEAD_STORAGE_KEY = 'qcc_lead_unlocked_v1';

export function hasUnlockedLeadBrief(): boolean {
  try {
    return window.localStorage.getItem(LEAD_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markLeadBriefUnlocked(): void {
  try {
    window.localStorage.setItem(LEAD_STORAGE_KEY, 'true');
  } catch {
    // Ignore storage errors in private browsing
  }
}

/**
 * Day-one lead capture adapter:
 * 1. If VITE_LEAD_WEBHOOK_URL is configured (Formspree, Make, HubSpot, etc.), posts directly there.
 * 2. Otherwise posts to the built-in serverless endpoint `/api/lead` (Cloudflare Pages / Vercel).
 * 3. Never blocks the user from receiving their brief if offline or running locally without a backend.
 * Zero project CSV/XLSX data is ever transmitted.
 */
export async function submitLeadCapture(
  payload: LeadSubmissionPayload,
): Promise<LeadSubmissionResult> {
  const configuredUrl = (import.meta.env.VITE_LEAD_WEBHOOK_URL as string | undefined)?.trim();
  const targetUrl = configuredUrl && configuredUrl.length > 0 ? configuredUrl : '/api/lead';

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 5000);
    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    window.clearTimeout(timer);

    markLeadBriefUnlocked();
    if (res.ok) {
      return {
        delivered: true,
        message: 'Thanks — your Executive Capacity Brief and CSV templates are unlocked below.',
      };
    }
    return {
      delivered: false,
      message: 'Your Executive Capacity Brief and CSV templates are ready to download below.',
    };
  } catch {
    markLeadBriefUnlocked();
    return {
      delivered: false,
      message: 'Your Executive Capacity Brief and CSV templates are ready to download below.',
    };
  }
}

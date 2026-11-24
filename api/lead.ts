/**
 * Vercel Serverless Function: POST /api/lead
 * Forwards lead captures to Resend (email notification) and/or a CRM/Make webhook.
 * Never receives or stores uploaded CSV/XLSX project files.
 */
interface VercelReq {
  method?: string;
  body?: Record<string, unknown>;
}

interface VercelRes {
  status: (code: number) => { json: (data: unknown) => void };
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const body = req.body ?? {};
  const email = String(body.email ?? '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ ok: false, error: 'Valid work email is required' });
    return;
  }

  const tasks: Promise<unknown>[] = [];
  const forwardUrl = process.env.LEAD_FORWARD_WEBHOOK_URL;
  const resendKey = process.env.RESEND_API_KEY;
  const notifyEmail = process.env.LEAD_NOTIFY_EMAIL;

  if (forwardUrl) {
    tasks.push(
      fetch(forwardUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
  }

  if (resendKey && notifyEmail) {
    const from = process.env.LEAD_FROM_EMAIL || 'Quick Capacity Check <onboarding@resend.dev>';
    tasks.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [notifyEmail],
          subject: `New Quick Capacity Check Lead: ${email} (${String(body.firmType ?? 'Construction')})`,
          text: [
            `Email: ${email}`,
            `Role: ${String(body.role ?? 'Not specified')}`,
            `Organisation: ${String(body.firmType ?? 'Not specified')}`,
            `Mode: ${String(body.activeMode ?? 'simulator')}`,
            `Workflow: ${String(body.workflowName ?? 'Not specified')}`,
            `Diagnosed Constraint: ${String(body.diagnosedConstraint ?? 'Not specified')}`,
            `Timestamp: ${String(body.submittedAtIso ?? new Date().toISOString())}`,
          ].join('\n'),
        }),
      }),
    );
  }

  await Promise.allSettled(tasks);
  res.status(200).json({ ok: true, forwarded: tasks.length > 0 });
}

/**
 * Cloudflare Pages Function: POST /api/lead
 * Forwards lead captures to Resend (email notification) and/or a CRM/Make webhook.
 * Never receives or stores uploaded CSV/XLSX project files.
 */
interface Env {
  RESEND_API_KEY?: string;
  LEAD_NOTIFY_EMAIL?: string;
  LEAD_FROM_EMAIL?: string;
  LEAD_FORWARD_WEBHOOK_URL?: string;
}

interface LeadBody {
  email?: string;
  role?: string;
  firmType?: string;
  activeMode?: string;
  diagnosedConstraint?: string;
  workflowName?: string;
  submittedAtIso?: string;
}

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  let body: LeadBody;
  try {
    body = (await request.json()) as LeadBody;
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  const email = String(body.email ?? '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ ok: false, error: 'Valid work email is required' }, { status: 400 });
  }

  const tasks: Promise<unknown>[] = [];

  if (env.LEAD_FORWARD_WEBHOOK_URL) {
    tasks.push(
      fetch(env.LEAD_FORWARD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
  }

  if (env.RESEND_API_KEY && env.LEAD_NOTIFY_EMAIL) {
    const from = env.LEAD_FROM_EMAIL || 'Quick Capacity Check <onboarding@resend.dev>';
    tasks.push(
      fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [env.LEAD_NOTIFY_EMAIL],
          subject: `New Quick Capacity Check Lead: ${email} (${body.firmType ?? 'Construction'})`,
          text: [
            `Email: ${email}`,
            `Role: ${body.role ?? 'Not specified'}`,
            `Organisation: ${body.firmType ?? 'Not specified'}`,
            `Mode: ${body.activeMode ?? 'simulator'}`,
            `Workflow: ${body.workflowName ?? 'Not specified'}`,
            `Diagnosed Constraint: ${body.diagnosedConstraint ?? 'Not specified'}`,
            `Timestamp: ${body.submittedAtIso ?? new Date().toISOString()}`,
          ].join('\n'),
        }),
      }),
    );
  }

  await Promise.allSettled(tasks);
  return Response.json({ ok: true, forwarded: tasks.length > 0 });
}

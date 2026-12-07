/**
 * Cloudflare Worker entrypoint for Quick Capacity Check (capacity.bldgcertainty.com).
 *
 * - Serves static assets from `./dist` via Workers Static Assets (`ASSETS`).
 * - Handles `POST /api/lead` (configured via `assets.run_worker_first: ["/api/*"]`)
 *   to forward lead captures to Resend and/or an optional CRM/Make webhook.
 * - Never receives, logs, or stores uploaded project files or raw email PII in logs.
 */

interface OptionalLeadRuntimeVars {
  readonly RESEND_API_KEY?: string;
  readonly LEAD_NOTIFY_EMAIL?: string;
  readonly LEAD_FROM_EMAIL?: string;
  readonly LEAD_FORWARD_WEBHOOK_URL?: string;
  readonly LEAD_CONSULT_URL?: string;
  readonly LEAD_SEND_USER_CONFIRMATION?: string;
}

export type WorkerEnv = Env & OptionalLeadRuntimeVars;

interface LeadAttribution {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrerHost?: string;
}

interface LeadBody {
  email?: string;
  role?: string;
  firmType?: string;
  activeMode?: string;
  diagnosedConstraint?: string;
  diagnosedHeadline?: string;
  workflowName?: string;
  submittedAtIso?: string;
  companyWebsite?: string;
  attribution?: LeadAttribution;
}

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
};

export async function handleLeadPost(request: Request, env: WorkerEnv): Promise<Response> {
  let body: LeadBody;
  try {
    body = (await request.json()) as LeadBody;
  } catch {
    return Response.json(
      { ok: false, error: 'Invalid JSON body' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  // Silent honeypot check: bots filling the hidden field get a polite 200 without triggering emails
  if (typeof body.companyWebsite === 'string' && body.companyWebsite.trim().length > 0) {
    console.log(JSON.stringify({ event: 'lead_honeypot_filtered' }));
    return Response.json({ ok: true, forwarded: false }, { headers: NO_STORE_HEADERS });
  }

  const email = String(body.email ?? '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json(
      { ok: false, error: 'Valid work email is required' },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const brandName = (env.LEAD_BRAND_NAME || 'Quick Capacity Check').trim();
  const consultUrl = (env.LEAD_CONSULT_URL || '').trim();
  const attr = body.attribution ?? {};
  const attrSummary = [
    attr.utmSource ? `utm_source=${attr.utmSource}` : null,
    attr.utmMedium ? `utm_medium=${attr.utmMedium}` : null,
    attr.utmCampaign ? `utm_campaign=${attr.utmCampaign}` : null,
    attr.referrerHost ? `referrer=${attr.referrerHost}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const tasks: Promise<Response>[] = [];

  if (env.LEAD_FORWARD_WEBHOOK_URL) {
    tasks.push(
      fetch(env.LEAD_FORWARD_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          role: body.role ?? 'Not specified',
          firmType: body.firmType ?? 'Not specified',
          activeMode: body.activeMode ?? 'simulator',
          workflowName: body.workflowName ?? 'Not specified',
          diagnosedConstraint: body.diagnosedConstraint ?? 'Not specified',
          diagnosedHeadline: body.diagnosedHeadline ?? '',
          attribution: attr,
          submittedAtIso: body.submittedAtIso ?? new Date().toISOString(),
        }),
      }),
    );
  }

  if (env.RESEND_API_KEY && env.LEAD_NOTIFY_EMAIL) {
    const from = env.LEAD_FROM_EMAIL || `${brandName} <onboarding@resend.dev>`;

    // 1. Internal notification email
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
          reply_to: email,
          subject: `New ${brandName} Lead: ${email} (${body.firmType ?? 'Construction'})`,
          text: [
            `Email: ${email}`,
            `Role: ${body.role ?? 'Not specified'}`,
            `Organisation: ${body.firmType ?? 'Not specified'}`,
            `Mode: ${body.activeMode ?? 'simulator'}`,
            `Workflow: ${body.workflowName ?? 'Not specified'}`,
            `Diagnosed Constraint: ${body.diagnosedConstraint ?? 'Not specified'}`,
            body.diagnosedHeadline ? `Headline: ${body.diagnosedHeadline}` : null,
            attrSummary ? `Attribution: ${attrSummary}` : null,
            `Timestamp: ${body.submittedAtIso ?? new Date().toISOString()}`,
          ]
            .filter(Boolean)
            .join('\n'),
        }),
      }),
    );

    // 2. Automated branded confirmation email to the user (when a verified sender domain is configured)
    const canSendUserConfirmation =
      Boolean(env.LEAD_FROM_EMAIL) &&
      env.LEAD_SEND_USER_CONFIRMATION !== 'false' &&
      !env.LEAD_FROM_EMAIL?.includes('onboarding@resend.dev');

    if (canSendUserConfirmation) {
      const constraintLine = body.diagnosedHeadline
        ? `Primary finding: ${body.diagnosedHeadline}`
        : `Diagnosed constraint class: ${body.diagnosedConstraint ?? 'Workflow bottleneck check'}`;

      const nextSteps = [
        `Thanks for running ${brandName}.`,
        '',
        `Workflow reviewed: ${body.workflowName ?? 'Construction workflow'}`,
        constraintLine,
        '',
        'Recommended 30-day next step:',
        '1. Gather a preparer, reviewer, and downstream user for 20 minutes and agree what counts as a usable release.',
        '2. Pull 20-30 consecutive comparable cases from your register (keeping open, returned, and cancelled items).',
        '3. Target one intervention at the measured constraint—pre-submission checks, risk-tiered triage, or reinvesting saved drafting hours into checking—before scaling AI licences.',
        '',
        consultUrl
          ? `Want a second pair of eyes on a live workflow baseline? Book a 30-minute capacity review here: ${consultUrl}`
          : 'Reply directly to this email if you would like a second pair of eyes on a live workflow baseline.',
        '',
        `— ${brandName}`,
        'Note: Zero project data was transmitted; all diagnostic calculations ran locally in your browser.',
      ].join('\n');

      tasks.push(
        fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [email],
            reply_to: env.LEAD_NOTIFY_EMAIL,
            subject: `Your ${brandName} Summary — ${body.workflowName ?? 'Workflow Bottleneck Check'}`,
            text: nextSteps,
          }),
        }),
      );
    }
  }

  const settled = await Promise.allSettled(tasks);
  let deliveredCount = 0;
  let failedCount = 0;
  for (const outcome of settled) {
    if (outcome.status === 'fulfilled') {
      if (outcome.value.ok) {
        deliveredCount += 1;
      } else {
        failedCount += 1;
      }
      // Consume/cancel upstream body cleanly to avoid leaking open response streams
      await outcome.value.body?.cancel();
    } else {
      failedCount += 1;
    }
  }

  if (failedCount > 0) {
    console.error(
      JSON.stringify({
        event: 'lead_forward_partial_failure',
        attempted: tasks.length,
        delivered: deliveredCount,
        failed: failedCount,
      }),
    );
  } else {
    console.log(
      JSON.stringify({
        event: 'lead_processed',
        attempted: tasks.length,
        delivered: deliveredCount,
        mode: body.activeMode ?? 'simulator',
      }),
    );
  }

  return Response.json(
    { ok: true, forwarded: tasks.length > 0 },
    { headers: NO_STORE_HEADERS },
  );
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/lead') {
      if (request.method !== 'POST') {
        return Response.json(
          { ok: false, error: 'Method not allowed' },
          { status: 405, headers: { ...NO_STORE_HEADERS, Allow: 'POST' } },
        );
      }
      return handleLeadPost(request, env);
    }

    if (url.pathname.startsWith('/api/')) {
      return Response.json(
        { ok: false, error: 'Not found' },
        { status: 404, headers: NO_STORE_HEADERS },
      );
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<WorkerEnv>;

/**
 * Cloudflare Pages Function: POST /api/lead
 * Forwards lead captures to Resend (owner notification + optional user confirmation)
 * and/or a CRM/Make webhook. Includes silent honeypot anti-spam filtering and
 * privacy-safe UTM/referrer attribution. Never receives or stores uploaded project files.
 */
interface Env {
  RESEND_API_KEY?: string;
  LEAD_NOTIFY_EMAIL?: string;
  LEAD_FROM_EMAIL?: string;
  LEAD_FORWARD_WEBHOOK_URL?: string;
  LEAD_BRAND_NAME?: string;
  LEAD_CONSULT_URL?: string;
  LEAD_SEND_USER_CONFIRMATION?: string;
}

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

export async function onRequestPost(context: { request: Request; env: Env }): Promise<Response> {
  const { request, env } = context;

  let body: LeadBody;
  try {
    body = (await request.json()) as LeadBody;
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  // Silent honeypot check: bots filling hidden field get polite 200 without triggering emails
  if (typeof body.companyWebsite === 'string' && body.companyWebsite.trim().length > 0) {
    return Response.json({ ok: true, forwarded: false });
  }

  const email = String(body.email ?? '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ ok: false, error: 'Valid work email is required' }, { status: 400 });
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

  const tasks: Promise<unknown>[] = [];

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
        'Note: Zero uploaded project files or case rows were transmitted; all diagnostic calculations ran locally in your browser.',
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

  await Promise.allSettled(tasks);
  return Response.json({ ok: true, forwarded: tasks.length > 0 });
}

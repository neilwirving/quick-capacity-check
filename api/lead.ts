/**
 * Vercel Serverless Function: POST /api/lead
 * Parity with Cloudflare Pages Function: forwards lead captures to Resend
 * (owner notification + optional user confirmation) and/or a CRM/Make webhook.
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
  if (typeof body.companyWebsite === 'string' && body.companyWebsite.trim().length > 0) {
    res.status(200).json({ ok: true, forwarded: false });
    return;
  }

  const email = String(body.email ?? '').trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ ok: false, error: 'Valid work email is required' });
    return;
  }

  const tasks: Promise<unknown>[] = [];
  const forwardUrl = process.env.LEAD_FORWARD_WEBHOOK_URL;
  const resendKey = process.env.RESEND_API_KEY;
  const notifyEmail = process.env.LEAD_NOTIFY_EMAIL;
  const fromEmail = process.env.LEAD_FROM_EMAIL;
  const brandName = (process.env.LEAD_BRAND_NAME || 'Quick Capacity Check').trim();
  const consultUrl = (process.env.LEAD_CONSULT_URL || '').trim();
  const attr = (body.attribution as Record<string, string> | undefined) ?? {};
  const attrSummary = [
    attr.utmSource ? `utm_source=${attr.utmSource}` : null,
    attr.utmMedium ? `utm_medium=${attr.utmMedium}` : null,
    attr.utmCampaign ? `utm_campaign=${attr.utmCampaign}` : null,
    attr.referrerHost ? `referrer=${attr.referrerHost}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  if (forwardUrl) {
    tasks.push(
      fetch(forwardUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          role: String(body.role ?? 'Not specified'),
          firmType: String(body.firmType ?? 'Not specified'),
          activeMode: String(body.activeMode ?? 'simulator'),
          workflowName: String(body.workflowName ?? 'Not specified'),
          diagnosedConstraint: String(body.diagnosedConstraint ?? 'Not specified'),
          diagnosedHeadline: String(body.diagnosedHeadline ?? ''),
          attribution: attr,
          submittedAtIso: String(body.submittedAtIso ?? new Date().toISOString()),
        }),
      }),
    );
  }

  if (resendKey && notifyEmail) {
    const from = fromEmail || `${brandName} <onboarding@resend.dev>`;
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
          reply_to: email,
          subject: `New ${brandName} Lead: ${email} (${String(body.firmType ?? 'Construction')})`,
          text: [
            `Email: ${email}`,
            `Role: ${String(body.role ?? 'Not specified')}`,
            `Organisation: ${String(body.firmType ?? 'Not specified')}`,
            `Mode: ${String(body.activeMode ?? 'simulator')}`,
            `Workflow: ${String(body.workflowName ?? 'Not specified')}`,
            `Diagnosed Constraint: ${String(body.diagnosedConstraint ?? 'Not specified')}`,
            body.diagnosedHeadline ? `Headline: ${String(body.diagnosedHeadline)}` : null,
            attrSummary ? `Attribution: ${attrSummary}` : null,
            `Timestamp: ${String(body.submittedAtIso ?? new Date().toISOString())}`,
          ]
            .filter(Boolean)
            .join('\n'),
        }),
      }),
    );

    const canSendUserConfirmation =
      Boolean(fromEmail) &&
      process.env.LEAD_SEND_USER_CONFIRMATION !== 'false' &&
      !fromEmail?.includes('onboarding@resend.dev');

    if (canSendUserConfirmation) {
      const headline = String(body.diagnosedHeadline ?? '').trim();
      const workflowName = String(body.workflowName ?? 'Construction workflow');
      const nextSteps = [
        `Thanks for running ${brandName}.`,
        '',
        `Workflow reviewed: ${workflowName}`,
        headline
          ? `Primary finding: ${headline}`
          : `Diagnosed constraint class: ${String(body.diagnosedConstraint ?? 'Workflow bottleneck check')}`,
        '',
        'Recommended 30-day next step:',
        '1. Gather a preparer, reviewer, and downstream user for 20 minutes and agree what counts as a usable release.',
        '2. Pull 20-30 consecutive comparable cases from your register (keeping open, returned, and cancelled items).',
        '3. Target one intervention at the measured constraint before scaling AI licences.',
        '',
        consultUrl
          ? `Want a second pair of eyes on a live workflow baseline? Book a 30-minute capacity review here: ${consultUrl}`
          : 'Reply directly to this email if you would like a second pair of eyes on a live workflow baseline.',
        '',
        `— ${brandName}`,
      ].join('\n');

      tasks.push(
        fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from,
            to: [email],
            reply_to: notifyEmail,
            subject: `Your ${brandName} Summary — ${workflowName}`,
            text: nextSteps,
          }),
        }),
      );
    }
  }

  await Promise.allSettled(tasks);
  res.status(200).json({ ok: true, forwarded: tasks.length > 0 });
}

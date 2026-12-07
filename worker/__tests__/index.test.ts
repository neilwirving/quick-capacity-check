import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { type WorkerEnv } from '../index';

function createMockEnv(overrides: Partial<WorkerEnv> = {}): WorkerEnv {
  return {
    LEAD_BRAND_NAME: 'Quick Capacity Check',
    ASSETS: {
      fetch: vi.fn(async () => new Response('<html>ok</html>', { status: 200 })),
    } as unknown as Fetcher,
    ...overrides,
  };
}

describe('Cloudflare Worker entrypoint', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects non-POST requests to /api/lead with 405', async () => {
    const env = createMockEnv();
    const res = await worker.fetch(new Request('https://capacity.bldgcertainty.com/api/lead'), env);
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('POST');
  });

  it('returns 400 for invalid JSON or missing email', async () => {
    const env = createMockEnv();
    const badJson = await worker.fetch(
      new Request('https://capacity.bldgcertainty.com/api/lead', {
        method: 'POST',
        body: '{bad',
      }),
      env,
    );
    expect(badJson.status).toBe(400);

    const badEmail = await worker.fetch(
      new Request('https://capacity.bldgcertainty.com/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'not-an-email' }),
      }),
      env,
    );
    expect(badEmail.status).toBe(400);
  });

  it('silently filters honeypot submissions without calling upstream webhooks', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const env = createMockEnv({ LEAD_FORWARD_WEBHOOK_URL: 'https://hooks.example.com/lead' });
    const res = await worker.fetch(
      new Request('https://capacity.bldgcertainty.com/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'bot@example.com',
          companyWebsite: 'https://spam.example.com',
        }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, forwarded: false });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('forwards valid leads to configured webhook and Resend endpoints', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ id: 'ok' }), { status: 200 }));
    const env = createMockEnv({
      LEAD_FORWARD_WEBHOOK_URL: 'https://hooks.example.com/lead',
      RESEND_API_KEY: 're_test_key',
      LEAD_NOTIFY_EMAIL: 'owner@bldgcertainty.com',
      LEAD_FROM_EMAIL: 'Quick Capacity Check <noreply@bldgcertainty.com>',
    });

    const res = await worker.fetch(
      new Request('https://capacity.bldgcertainty.com/api/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'director@contractor.co.uk',
          role: 'Operations Director',
          firmType: 'Main Contractor',
          workflowName: 'Design Drawings',
          diagnosedConstraint: 'Reviewer bottleneck',
        }),
      }),
      env,
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, forwarded: true });
    // 1 webhook + 1 internal notification + 1 user confirmation
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it('returns 404 for unknown /api/* paths and delegates non-API paths to ASSETS', async () => {
    const env = createMockEnv();
    const api404 = await worker.fetch(
      new Request('https://capacity.bldgcertainty.com/api/unknown'),
      env,
    );
    expect(api404.status).toBe(404);

    const assetRes = await worker.fetch(new Request('https://capacity.bldgcertainty.com/'), env);
    expect(assetRes.status).toBe(200);
    expect(env.ASSETS.fetch).toHaveBeenCalledTimes(1);
  });
});

// The mailbox with a MOCKED Resend client. No test sends a real email or calls the network.
import { describe, expect, it, vi } from 'vitest';
import { configFromEnv, createMailboxHandler, RateLimiter, resendClient, type Letter, type MailboxConfig, type SendResult } from '../../src/server/mailbox';

const VISITOR_EMAIL = ['visitor', 'example.com'].join('@');
const FAKE_KEY = 'test-key-not-real';
const T0 = Date.parse('2026-12-03T12:00:00Z');

function setup(opts: { mode?: 'send' | 'log'; result?: SendResult; limits?: Partial<MailboxConfig['limits']> } = {}) {
  let now = T0;
  const sent: Letter[] = [];
  const logs: string[] = [];
  const client = {
    send: vi.fn(async (l: Letter) => {
      sent.push(l);
      return opts.result ?? ({ ok: true } as const);
    }),
  };
  const config: MailboxConfig = {
    mode: opts.mode ?? 'send',
    to: 'owner-inbox',
    from: 'Portfolio Mailbox <shared-sender>',
    apiKey: FAKE_KEY,
    salt: 'test-salt',
    limits: { max: 5, windowMs: 600_000, dailyMax: 20, ...opts.limits },
  };
  const limiter = new RateLimiter(config.limits, () => now);
  const handle = createMailboxHandler({ config, client, limiter, now: () => now, log: (l) => logs.push(l) });
  const post = (body: Record<string, unknown>, ip = '203.0.113.7', json = true) =>
    handle(
      new Request('http://localhost/api/mailbox', {
        method: 'POST',
        headers: json ? { 'content-type': 'application/json', 'x-forwarded-for': ip } : { 'content-type': 'application/x-www-form-urlencoded', 'x-forwarded-for': ip },
        body: json ? JSON.stringify(body) : new URLSearchParams(body as Record<string, string>).toString(),
      }),
    );
  return { post, sent, logs, client, advance: (ms: number) => (now += ms), handle };
}

const good = (over: Record<string, unknown> = {}) => ({
  name: 'Ada',
  email: VISITOR_EMAIL,
  message: 'Hello from the porch. Lovely home!',
  website: '',
  shownAt: T0 - 10_000,
  ...over,
});

describe('mailbox', () => {
  it('sends one letter with the visitor in Reply-To and the configured sender and recipient', async () => {
    const m = setup();
    const res = await m.post(good());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(m.sent).toHaveLength(1);
    expect(m.sent[0]).toMatchObject({ to: 'owner-inbox', from: 'Portfolio Mailbox <shared-sender>', replyTo: VISITOR_EMAIL, subject: 'Mailbox: a letter from Ada' });
  });

  it('validates every field and answers with "Error:" messages', async () => {
    const m = setup();
    const res = await m.post({ name: '', email: 'not-an-address', message: '', website: '' });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { fields: Record<string, string> };
    expect(Object.keys(body.fields).sort()).toEqual(['email', 'message', 'name']);
    for (const msg of Object.values(body.fields)) expect(msg.startsWith('Error:')).toBe(true);
    expect(m.sent).toHaveLength(0);
  });

  it('caps lengths: name 100, email 200, message 1,000', async () => {
    const m = setup();
    expect((await m.post(good({ name: 'a'.repeat(101) }))).status).toBe(400);
    expect((await m.post(good({ message: 'a'.repeat(1001) }))).status).toBe(400);
    expect((await m.post(good({ email: `${'a'.repeat(196)}@x.io` }))).status).toBe(400); // 201 characters
    expect((await m.post(good({ email: `${'a'.repeat(195)}@x.io` }))).status).toBe(200); // exactly 200
    expect((await m.post(good({ message: 'a'.repeat(1000) }))).status).toBe(200);
  });

  it('refuses an oversized body', async () => {
    const m = setup();
    expect((await m.post(good({ message: 'a'.repeat(20_000) }))).status).toBe(413);
  });

  it('rejects a filled honeypot and a letter sent within 3 seconds, honestly', async () => {
    const m = setup();
    const hp = await m.post(good({ website: 'http://spam.example' }));
    expect(hp.status).toBe(400);
    expect(JSON.stringify(await hp.json())).toContain('looked automated');
    const fast = await m.post(good({ shownAt: T0 - 1000 }));
    expect(fast.status).toBe(400);
    expect(m.sent).toHaveLength(0);
  });

  it('allows 5 letters per visitor per 10 minutes, then says the mailbox is full', async () => {
    const m = setup();
    for (let i = 0; i < 5; i++) expect((await m.post(good())).status).toBe(200);
    const sixth = await m.post(good());
    expect(sixth.status).toBe(429);
    expect(sixth.headers.get('retry-after')).toBe('600');
    expect(JSON.stringify(await sixth.json())).toContain('The mailbox is full for now. Try again in a few minutes.');
    expect((await m.post(good(), '198.51.100.2')).status).toBe(200); // another visitor is fine
    m.advance(600_001);
    expect((await m.post(good({ shownAt: T0 }))).status).toBe(200); // the window has passed
    expect(m.sent).toHaveLength(7);
  });

  it('allows 20 letters a day for the whole site, and resets the next day', async () => {
    const m = setup();
    for (let i = 0; i < 20; i++) expect((await m.post(good(), `192.0.2.${i}`)).status).toBe(200);
    expect((await m.post(good(), '192.0.2.200')).status).toBe(429);
    m.advance(24 * 3600 * 1000);
    expect((await m.post(good({ shownAt: T0 }), '192.0.2.201')).status).toBe(200);
  });

  it('in log mode validates but never calls the mail client', async () => {
    const m = setup({ mode: 'log' });
    expect((await m.post(good())).status).toBe(200);
    expect(m.client.send).not.toHaveBeenCalled();
  });

  it('turns a Resend quota refusal into "full" and other failures into an honest error', async () => {
    expect((await setup({ result: { ok: false, status: 429 } }).post(good())).status).toBe(429);
    const failed = await setup({ result: { ok: false, status: 500 } }).post(good());
    expect(failed.status).toBe(502);
    expect(JSON.stringify(await failed.json())).toContain('could not be sent');
  });

  it('redirects a no-JavaScript form post with 303 to a message on the page', async () => {
    const m = setup();
    const ok = await m.post(good({ shownAt: '0' }), '203.0.113.9', false);
    expect(ok.status).toBe(303);
    expect(ok.headers.get('location')).toBe('/?mailbox=sent#mailbox-sent');
    const bad = await m.post({ name: '', email: '', message: '' }, '203.0.113.9', false);
    expect(bad.headers.get('location')).toBe('/?mailbox=error#mailbox-error');
  });

  it('never logs message bodies, email addresses, IPs or keys', async () => {
    const m = setup();
    await m.post(good({ message: 'SECRET-BODY-TEXT' }), '203.0.113.77');
    for (let i = 0; i < 6; i++) await m.post(good(), '203.0.113.77');
    const all = m.logs.join('\n');
    expect(m.logs.length).toBeGreaterThan(0);
    for (const s of ['SECRET-BODY-TEXT', VISITOR_EMAIL, '203.0.113.77', FAKE_KEY, 'owner-inbox']) expect(all).not.toContain(s);
  });

  it('strips line breaks from the name so the subject cannot be split', async () => {
    const m = setup();
    await m.post(good({ name: 'Ada\r\nBcc: x' }));
    expect(m.sent[0]!.subject).toBe('Mailbox: a letter from Ada Bcc: x');
  });

  it('answers 405 to anything but POST', async () => {
    const m = setup();
    expect((await m.handle(new Request('http://localhost/api/mailbox'))).status).toBe(405);
  });

  it('defaults to log mode outside production and send mode in production', () => {
    expect(configFromEnv({ VERCEL_ENV: 'preview' }).mode).toBe('log');
    expect(configFromEnv({ VERCEL_ENV: 'production' }).mode).toBe('send');
    expect(configFromEnv({}).limits).toEqual({ max: 5, windowMs: 600_000, dailyMax: 20 });
  });

  it('the Resend client posts JSON with reply_to through the given fetch (mocked)', async () => {
    const fetchMock = vi.fn(async () => new Response('{}', { status: 200 }));
    const client = resendClient(FAKE_KEY, fetchMock as unknown as typeof fetch);
    expect(await client.send({ from: 'f', to: 't', replyTo: VISITOR_EMAIL, subject: 's', text: 'x' })).toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(JSON.parse(String(init.body))).toMatchObject({ to: ['t'], reply_to: VISITOR_EMAIL });
  });
});

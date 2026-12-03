// Mailbox (contact) logic for api/mailbox.ts (ARCHITECTURE.md, Mailbox; ENV.md).
// Resend free plan through its REST API, sender onboarding@resend.dev, recipient MAILBOX_TO (the
// owner's Resend account email), the visitor's email in Reply-To. Rate limited far below the free plan.
// Never logged: message bodies, email addresses, IPs, keys.
import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { site } from '../../content/site';

// ---------- Mail client ----------
export type Letter = { from: string; to: string; replyTo: string; subject: string; text: string };
export type SendResult = { ok: true } | { ok: false; status: number };
export interface MailClient {
  send(letter: Letter): Promise<SendResult>;
}

/** Resend REST client (no SDK). Tests always pass a mock instead; nothing here runs in tests or CI. */
export function resendClient(apiKey: string, fetchImpl: typeof fetch = fetch): MailClient {
  return {
    async send(letter) {
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: letter.from, to: [letter.to], reply_to: letter.replyTo, subject: letter.subject, text: letter.text }),
        signal: AbortSignal.timeout(10000),
      });
      return res.ok ? { ok: true } : { ok: false, status: res.status };
    },
  };
}

// ---------- Rate limit (in memory, per serverless instance) ----------
export type Limits = { max: number; windowMs: number; dailyMax: number };
export type LimitResult = 'ok' | 'visitor' | 'site';

export class RateLimiter {
  private visitors = new Map<string, number[]>();
  private day = '';
  private dayCount = 0;
  constructor(
    private limits: Limits,
    private now: () => number = Date.now,
  ) {}

  /** Checks and, when allowed, records one letter for this visitor and for the site. */
  take(visitorKey: string): LimitResult {
    const t = this.now();
    const today = new Date(t).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.dayCount = 0;
    }
    const recent = (this.visitors.get(visitorKey) ?? []).filter((x) => t - x < this.limits.windowMs);
    if (recent.length >= this.limits.max) {
      this.visitors.set(visitorKey, recent);
      return 'visitor';
    }
    if (this.dayCount >= this.limits.dailyMax) return 'site';
    recent.push(t);
    this.visitors.set(visitorKey, recent);
    this.dayCount++;
    // Keep memory bounded on a long-lived instance.
    if (this.visitors.size > 5000) for (const [k, v] of this.visitors) if (!v.some((x) => t - x < this.limits.windowMs)) this.visitors.delete(k);
    return 'ok';
  }
}

// ---------- Config from the environment (names only are ever logged) ----------
export type MailboxConfig = {
  mode: 'send' | 'log';
  to: string | undefined;
  from: string | undefined;
  apiKey: string | undefined;
  salt: string;
  limits: Limits;
};

const int = (v: string | undefined, d: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : d;
};
const instanceSalt = randomUUID();

export function configFromEnv(env: Record<string, string | undefined>): MailboxConfig {
  const mode = env.MAILBOX_MODE === 'send' || env.MAILBOX_MODE === 'log' ? env.MAILBOX_MODE : env.VERCEL_ENV === 'production' ? 'send' : 'log';
  return {
    mode,
    to: env.MAILBOX_TO || undefined,
    from: env.MAILBOX_FROM || undefined,
    apiKey: env.RESEND_API_KEY || undefined,
    salt: env.RATE_LIMIT_SALT || instanceSalt,
    limits: {
      max: int(env.RATE_LIMIT_MAX, 5),
      windowMs: int(env.RATE_LIMIT_WINDOW_SECONDS, 600) * 1000,
      dailyMax: int(env.RATE_LIMIT_DAILY_MAX, 20),
    },
  };
}

// ---------- Input ----------
const MAX_BODY_BYTES = 16 * 1024;
const MIN_FILL_MS = 3000;
const controlChars = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const ui = site.ui;
const c = site.contact;

export const letterSchema = z.object({
  name: z.string().trim().min(1, ui['mailbox.error.name']).max(100, ui['mailbox.error.name']),
  email: z.string().trim().max(200, ui['mailbox.error.email']).pipe(z.email(ui['mailbox.error.email'])),
  message: z.string().trim().min(1, ui['mailbox.error.message']).max(c.maxMessage, ui['mailbox.error.message']),
  website: z.string().optional().default(''),
  shownAt: z.coerce.number().optional().default(0),
});

type Outcome = 'sent' | 'invalid' | 'full' | 'error';

/** Hash of the visitor's IP with the salt: the raw IP is never stored. */
export function visitorKey(request: Request, salt: string): string {
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

export type Deps = {
  config: MailboxConfig;
  client: MailClient | null;
  limiter: RateLimiter;
  now?: () => number;
  log?: (line: string) => void;
};

export function createMailboxHandler(deps: Deps) {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? ((line: string) => console.log(line));

  return async function handle(request: Request): Promise<Response> {
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });

    const type = request.headers.get('content-type') ?? '';
    const wantsJson = type.includes('application/json') || (request.headers.get('accept') ?? '').includes('application/json');
    const reply = (outcome: Outcome, status: number, body: Record<string, unknown>, extra: Record<string, string> = {}) =>
      wantsJson
        ? Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...extra } })
        : new Response(null, {
            status: 303,
            headers: { Location: `/?mailbox=${outcome === 'invalid' ? 'error' : outcome}#mailbox-${outcome === 'invalid' ? 'error' : outcome}`, 'Cache-Control': 'no-store', ...extra },
          });

    // Read the body with a size cap.
    const raw = await request.text();
    if (Buffer.byteLength(raw) > MAX_BODY_BYTES) return reply('invalid', 413, { ok: false, error: c.failed });
    let input: Record<string, unknown>;
    try {
      input = type.includes('application/json') ? (JSON.parse(raw) as Record<string, unknown>) : Object.fromEntries(new URLSearchParams(raw));
    } catch {
      return reply('invalid', 400, { ok: false, error: c.failed });
    }

    const parsed = letterSchema.safeParse(input);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const i of parsed.error.issues) {
        const f = String(i.path[0] ?? 'form');
        fields[f] ??= i.message;
      }
      return reply('invalid', 400, { ok: false, fields });
    }
    const letter = parsed.data;

    // Spam checks: honeypot empty; at least 3 s between showing and sending (0 = sent without JavaScript).
    if (letter.website.trim() !== '') return reply('invalid', 400, { ok: false, fields: { form: ui['mailbox.error.automated'] } });
    if (letter.shownAt > 0 && now() - letter.shownAt < MIN_FILL_MS) return reply('invalid', 400, { ok: false, fields: { form: ui['mailbox.error.tooFast'] } });

    // Rate limit: 5 per visitor per 10 minutes, 20 a day for the site (defaults; RATE_LIMIT_* override).
    const limit = deps.limiter.take(visitorKey(request, deps.config.salt));
    if (limit !== 'ok') {
      log(`mailbox: rate limited (${limit})`);
      return reply('full', 429, { ok: false, error: c.full }, { 'Retry-After': String(Math.ceil(deps.config.limits.windowMs / 1000)) });
    }

    const name = letter.name.replace(controlChars, '').replace(/[\r\n]+/g, ' ');
    const message = letter.message.replace(controlChars, '');

    if (deps.config.mode === 'log') {
      log(`mailbox: letter accepted in log mode, not sent (name ${name.length} chars, message ${message.length} chars)`);
      return reply('sent', 200, { ok: true });
    }

    const missing = (['MAILBOX_TO', 'MAILBOX_FROM', 'RESEND_API_KEY'] as const).filter(
      (k) => !{ MAILBOX_TO: deps.config.to, MAILBOX_FROM: deps.config.from, RESEND_API_KEY: deps.config.apiKey }[k],
    );
    if (missing.length || !deps.client) {
      log(`mailbox: not configured, missing ${missing.join(', ') || 'mail client'}`);
      return reply('error', 500, { ok: false, error: c.failed });
    }

    try {
      const result = await deps.client.send({
        from: deps.config.from!,
        to: deps.config.to!,
        replyTo: letter.email,
        subject: `Mailbox: a letter from ${name}`,
        text: `${message}\n\n(From ${name}, sent from the mailbox on the portfolio. Reply to answer.)`,
      });
      if (result.ok) {
        log('mailbox: letter sent');
        return reply('sent', 200, { ok: true });
      }
      log(`mailbox: Resend refused with status ${result.status}`);
      if (result.status === 429) return reply('full', 429, { ok: false, error: c.full });
      return reply('error', 502, { ok: false, error: c.failed });
    } catch {
      log('mailbox: Resend unreachable');
      return reply('error', 502, { ok: false, error: c.failed });
    }
  };
}

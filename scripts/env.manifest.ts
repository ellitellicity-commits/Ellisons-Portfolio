// Names, purposes and targets of every environment variable (ENV.md). Names only: no values, ever.
export type VercelEnv = 'production' | 'preview';

export type EnvVar = {
  name: string;
  purpose: string;
  secret: boolean; // hidden prompt; pushed to Vercel as Sensitive
  local: 'required' | 'optional' | 'no';
  /** Vercel environments the local value is pushed to. Empty: never pushed. */
  push: VercelEnv[];
  /** Fixed values pushed per environment instead of the local value (e.g. MAILBOX_MODE). */
  fixed?: Partial<Record<VercelEnv, string>>;
  /** Suggested local default, shown in the prompt (never a secret). */
  suggest?: string;
  /** Light format check; the value itself is never shown. */
  format?: { test: RegExp; hint: string };
  generate?: 'salt';
};

export const manifest: EnvVar[] = [
  { name: 'MAILBOX_TO', purpose: "the owner's Resend account email (the only address Resend's shared sender delivers to); never shown on the site", secret: true, local: 'optional', push: ['production', 'preview'], format: { test: /^[^@\s]+@[^@\s]+\.[^@\s]+$/, hint: 'an email address' } },
  { name: 'MAILBOX_FROM', purpose: "Resend's shared sender, e.g. Portfolio Mailbox <onboarding@resend.dev>", secret: false, local: 'optional', push: ['production', 'preview'], suggest: 'Portfolio Mailbox <onboarding@resend.dev>' },
  { name: 'MAILBOX_MODE', purpose: '"log" validates without sending (local and previews); "send" delivers (production)', secret: false, local: 'optional', push: [], fixed: { production: 'send', preview: 'log' }, suggest: 'log', format: { test: /^(log|send)$/, hint: '"log" or "send"' } },
  { name: 'RESEND_API_KEY', purpose: 'Resend API key with sending access only', secret: true, local: 'optional', push: ['production'], format: { test: /^re_[A-Za-z0-9_]+$/, hint: 'a Resend key starts with re_' } },
  { name: 'RATE_LIMIT_MAX', purpose: 'letters per visitor per window (default 5)', secret: false, local: 'optional', push: ['production', 'preview'], format: { test: /^\d+$/, hint: 'a whole number' } },
  { name: 'RATE_LIMIT_WINDOW_SECONDS', purpose: 'rate limit window in seconds (default 600)', secret: false, local: 'optional', push: ['production', 'preview'], format: { test: /^\d+$/, hint: 'a whole number' } },
  { name: 'RATE_LIMIT_DAILY_MAX', purpose: 'letters per day for the whole site (default 20)', secret: false, local: 'optional', push: ['production', 'preview'], format: { test: /^\d+$/, hint: 'a whole number' } },
  { name: 'RATE_LIMIT_SALT', purpose: 'random string used to hash visitor IPs (generated if left empty)', secret: true, local: 'required', push: ['production', 'preview'], generate: 'salt' },
  { name: 'UPSTASH_REDIS_REST_URL', purpose: 'shared rate-limit store (later, optional; leave empty)', secret: false, local: 'no', push: ['production'] },
  { name: 'UPSTASH_REDIS_REST_TOKEN', purpose: 'token for the store above (later, optional; leave empty)', secret: true, local: 'no', push: ['production'] },
  { name: 'GITHUB_TOKEN', purpose: 'fine-grained token, public repositories read-only, for the build-time GitHub fetch', secret: true, local: 'optional', push: ['production', 'preview'], format: { test: /^github_pat_[A-Za-z0-9_]+$/, hint: 'a fine-grained token starts with github_pat_' } },
  { name: 'SITE_URL', purpose: 'canonical production URL (the *.vercel.app address); local: http://localhost:5173', secret: false, local: 'optional', push: ['production'], suggest: 'http://localhost:5173', format: { test: /^https?:\/\/[^\s]+$/, hint: 'a URL' } },
  { name: 'PHOTOS_SOURCE_DIR', purpose: 'local folder with the original photos (never pushed)', secret: false, local: 'optional', push: [] },
];

/** Parses KEY=VALUE lines. Values are returned to the caller, never printed. */
export function parseEnv(text: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!m) continue;
    let v = m[2]!;
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out.set(m[1]!, v);
  }
  return out;
}

/** Serializes in manifest order; values are quoted so spaces and <> survive. */
export function serializeEnv(values: Map<string, string>): string {
  const lines = ['# Written by npm run setup-env. Never commit, print or paste these values. See ENV.md.'];
  for (const v of manifest) {
    const val = values.get(v.name) ?? '';
    lines.push(`${v.name}=${val === '' ? '' : JSON.stringify(val)}`);
  }
  return `${lines.join('\n')}\n`;
}

// Vercel Function: POST /api/mailbox. The logic and its tests live in src/server/mailbox.ts.
import { configFromEnv, createMailboxHandler, RateLimiter, resendClient } from '../src/server/mailbox';

const config = configFromEnv(process.env);
const limiter = new RateLimiter(config.limits); // per instance; a shared store (Upstash) can come later
const client = config.mode === 'send' && config.apiKey ? resendClient(config.apiKey) : null;
const handle = createMailboxHandler({ config, client, limiter });

export function POST(request: Request): Promise<Response> {
  return handle(request);
}

export function GET(): Response {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}

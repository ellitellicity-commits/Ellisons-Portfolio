// Local server for the Playwright smoke tests (and a quick look at the build).
// Serves dist/, applies the same robots header as middleware.ts, and runs the real mailbox
// handler with a MOCKED mail client: nothing here can send a real email.
//   VERCEL_ENV=preview|production   which header behaviour to mimic (default: preview)
//   PORT                            default 4173
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { robotsHeaders } from '../middleware';
import { createMailboxHandler, RateLimiter, type Letter, type MailClient, type MailboxConfig } from '../src/server/mailbox';

const dist = resolve(import.meta.dirname, '../dist');
const port = Number(process.env.PORT ?? 4173);
const vercelEnv = process.env.VERCEL_ENV ?? 'preview';

const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.pdf': 'application/pdf',
  '.avif': 'image/avif',
  // the 3D room (Step 5, #80)
  '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary',
  '.ktx2': 'image/ktx2',
};

// ---------- Mocked Resend ----------
const sent: Letter[] = [];
let failNext: number | null = null;
const mockClient: MailClient = {
  async send(letter) {
    if (failNext !== null) {
      const status = failNext;
      failNext = null;
      return { ok: false, status };
    }
    sent.push(letter);
    return { ok: true };
  },
};
const config: MailboxConfig = {
  mode: 'send',
  to: 'owner-placeholder',
  from: 'Portfolio Mailbox <sender-placeholder>',
  apiKey: 'mock-key-not-a-secret',
  salt: 'e2e',
  limits: { max: 5, windowMs: 600_000, dailyMax: 20 },
};
let limiter = new RateLimiter(config.limits);
let handler = createMailboxHandler({ config, client: mockClient, limiter, log: () => {} });

function staticFile(urlPath: string): { file: string; status: number } {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  let file = join(dist, clean);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;
  if (!file.startsWith(dist) || !existsSync(file)) return { file: join(dist, '404.html'), status: 404 };
  return { file, status: 200 };
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${port}`);
  const headers: Record<string, string> = { ...robotsHeaders(vercelEnv) };

  if (url.pathname === '/__test/sent') {
    res.writeHead(200, { 'Content-Type': 'application/json', ...headers });
    return res.end(JSON.stringify({ count: sent.length, last: sent.at(-1) ?? null }));
  }
  if (url.pathname === '/__test/reset' && req.method === 'POST') {
    sent.length = 0;
    failNext = url.searchParams.has('fail') ? Number(url.searchParams.get('fail')) : null;
    limiter = new RateLimiter({ ...config.limits, dailyMax: Number(url.searchParams.get('daily') ?? config.limits.dailyMax) });
    handler = createMailboxHandler({ config, client: mockClient, limiter, log: () => {} });
    res.writeHead(204, headers);
    return res.end();
  }

  if (url.pathname === '/api/mailbox') {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const request = new Request(url, {
      method: req.method,
      headers: Object.entries(req.headers).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])) as [string, string][],
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
    });
    const response = await handler(request);
    res.writeHead(response.status, { ...Object.fromEntries(response.headers), ...headers });
    return res.end(Buffer.from(await response.arrayBuffer()));
  }

  const { file, status } = staticFile(url.pathname);
  res.writeHead(status, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', ...headers });
  res.end(readFileSync(file));
}).listen(port, () => console.log(`serving dist/ on http://localhost:${port} (${vercelEnv})`));

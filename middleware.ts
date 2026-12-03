// Vercel Routing Middleware: previews are noindex, production can be indexed (DESIGN.md, Site identity).
// This is the header layer; the build also writes <meta name="robots" content="noindex"> and a
// Disallow robots.txt outside production, and Vercel's preview protection is a third layer.
import { next } from '@vercel/functions';

export function robotsHeaders(vercelEnv: string | undefined): Record<string, string> {
  return vercelEnv === 'production' ? {} : { 'X-Robots-Tag': 'noindex, nofollow' };
}

export default function middleware(_request: Request): Response {
  return next({ headers: robotsHeaders(process.env.VERCEL_ENV) });
}

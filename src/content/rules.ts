// Patterns shared by the content validator, the built-HTML check and the pre-commit secret scan.
// The held-back photo names are written as patterns, never as the literal names.

/** Held-back photos (#15), any case, `_` or `-`. */
export const HELD_BACK = [/thunderhacks\s*ii[_-]win/i, /research\s*assistant[_-]2(?![0-9])/i];

/** A run of 10 or more digits with optional spaces, dots, dashes or brackets, or a tel: link. */
export const PHONE = /(?:\+?\d[ .\-()]{0,3}){10,}/;
export const TEL = /\btel:/i;

/** An email address, or a mailto: link. */
export const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
export const MAILTO = /\bmailto:/i;

/** U+2014 EM DASH. */
export const EM_DASH = /—/;

/** Source names of the hackathon screenshots (macOS default names). */
export const SCREENSHOT_NAME = /Screenshot \d{4}-\d{2}-\d{2} at /;

/** Hosts an outbound link may point to (CONTENT.md, Links). A new host needs a reviewed change here. */
export const LINK_HOSTS = [
  'github.com',
  'linkedin.com',
  'devpost.com',
  'world-cup-2026-analytics-xi.vercel.app',
  'retainiq-thunderhacks-2026.vercel.app',
  'runonrise.com',
];

export function hostAllowed(url: string): boolean {
  let host: string;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    host = u.hostname;
  } catch {
    return false;
  }
  return LINK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/** Text checks that apply to every string on the site. Returns the rule names that fail. */
export function textViolations(text: string): string[] {
  const out: string[] = [];
  if (EM_DASH.test(text)) out.push('no-em-dash');
  if (PHONE.test(text) || TEL.test(text)) out.push('no-phone-number');
  if (EMAIL.test(text) || MAILTO.test(text)) out.push('no-email-address');
  if (HELD_BACK.some((r) => r.test(text))) out.push('no-held-back-photo');
  if (SCREENSHOT_NAME.test(text)) out.push('no-screenshot-source-name');
  return out;
}

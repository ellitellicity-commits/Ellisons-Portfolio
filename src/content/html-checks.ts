// Checks on the built HTML (ARCHITECTURE.md, Playwright smoke tests 7 to 9, and CONTENT.md rules).
// Pure string checks so they are unit tested; scripts/check-built-html.ts runs them on dist/.
import { textViolations } from './rules';

export type HtmlIssue = { rule: string; detail: string };

/** HTML with code removed: inline scripts (not JSON data) and the CSP meta tag carry hashes, not copy. */
function copyOnly(html: string): string {
  return html
    .replace(/<script(?![^>]*type="application\/(?:ld\+)?json")[^>]*>[\s\S]*?<\/script>/g, ' ')
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/g, ' ')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, ' ');
}

const decode = (s: string) =>
  s.replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

export function checkHtml(html: string, opts: { production: boolean }): HtmlIssue[] {
  const issues: HtmlIssue[] = [];
  const text = decode(copyOnly(html));

  for (const rule of textViolations(text)) issues.push({ rule, detail: 'found in the built HTML' });

  if (/<iframe\b/i.test(html)) issues.push({ rule: 'no-iframes', detail: 'an <iframe> is in the page' });

  // Captions: italic by construction (<figcaption><em>…</em></figcaption>), never ending with a period.
  for (const m of html.matchAll(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/g)) {
    const inner = m[1]!.trim();
    const em = /^<em>([\s\S]*)<\/em>$/.exec(inner);
    if (!em) issues.push({ rule: 'caption-italic', detail: `caption not wrapped in <em>: ${inner.slice(0, 60)}` });
    const plain = decode((em ? em[1]! : inner).replace(/<[^>]+>/g, '')).trim();
    if (plain.endsWith('.')) issues.push({ rule: 'caption-no-period', detail: plain.slice(0, 60) });
  }

  // Every image has an alt attribute; content images (photos, thumbnails) have real alt text.
  for (const m of html.matchAll(/<img\b[^>]*>/g)) {
    const tag = m[0];
    const alt = /\balt="([^"]*)"/.exec(tag);
    if (!alt) issues.push({ rule: 'alt-required', detail: tag.slice(0, 80) });
    else if (/\/(photos|thumbs)\//.test(tag) && alt[1]!.trim().length < 10) issues.push({ rule: 'alt-required', detail: tag.slice(0, 80) });
  }

  // External links: new tab, noopener noreferrer, through the leave dialog.
  for (const m of html.matchAll(/<a\b[^>]*href="(https?:\/\/[^"]+)"[^>]*>/g)) {
    const tag = m[0];
    if (!/target="_blank"/.test(tag) || !/rel="noopener noreferrer"/.test(tag) || !/data-leave="/.test(tag)) {
      issues.push({ rule: 'leave-rule', detail: `external link without the leave rule: ${m[1]}` });
    }
  }

  // Previews are noindex; production is indexable.
  const noindex = /<meta name="robots" content="noindex/.test(html);
  if (!opts.production && !noindex) issues.push({ rule: 'preview-noindex', detail: 'preview build without <meta name="robots" content="noindex">' });
  if (opts.production && noindex) issues.push({ rule: 'production-indexable', detail: 'production build carries noindex' });

  return issues;
}

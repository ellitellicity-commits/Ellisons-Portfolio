// A repo's README as safe, simple blocks for its folder card (owner, 2026-12-12: "have the README as
// the HIGHLIGHT, showing it basically"). Built once at build time from public GitHub data, then
// rendered as ordinary prerendered HTML by the plain view, so it costs no JavaScript and works with
// none. Only a small, fixed vocabulary comes through (headings, paragraphs, lists, quotes, code,
// rules, and bold, italic, code and links inside them); raw HTML, images and badges are dropped, so
// nothing from a README can run, load or restyle anything. The site's copy rules apply: no em dashes,
// and a block holding an email address or a phone number is left out.
import type { ReadmeBlock, ReadmeInline } from '../src/content/github-types';

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/;
const PHONE = /(?:\+?\d[ .\-()]{0,3}){10,}/;
/** About a screenful or two of a README: the rest is a link away. */
const MAX_CHARS = 3200;
const MAX_CODE_LINES = 16;

const tidy = (s: string) => s.replace(/—/g, ' - ').replace(/[ \t]+/g, ' ');

/** A link's target: https only; a path in the repo becomes its GitHub page; anything else is text. */
function target(href: string, repoUrl: string): string | null {
  const h = href.trim().replace(/^<|>$/g, '');
  if (/^https:\/\//i.test(h)) return h;
  if (/^(#|mailto:|tel:|javascript:|data:|http:)/i.test(h) || !h) return null;
  return `${repoUrl}/blob/HEAD/${h.replace(/^\.?\//, '')}`;
}

/** Inline markdown: `code`, [links](https://...), **bold**, *italic* / _italic_, bare https URLs. */
export function inline(src: string, repoUrl: string): ReadmeInline[] {
  const out: ReadmeInline[] = [];
  const push = (t: ReadmeInline['t'], v: string, href?: string) => {
    if (!v) return;
    const last = out[out.length - 1];
    if (t === 'text' && last?.t === 'text') last.v += v;
    else out.push(href ? { t, v, href } : { t, v });
  };
  src = src.replace(/(\*\*|__)(\[[^\]]+\]\([^)]+\))\1/g, '$2'); // a bold link is a link
  const re = /`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\*\*([^*]+)\*\*|__([^_]+)__|(?<![\w*])\*([^*\s][^*]*?)\*(?!\w)|(?<![\w_])_([^_\s][^_]*?)_(?![\w_])|(https:\/\/[^\s<>()]+[^\s<>().,;:!?'"])/g;
  let at = 0;
  for (const m of src.matchAll(re)) {
    push('text', src.slice(at, m.index));
    at = m.index! + m[0].length;
    if (m[1] !== undefined) push('code', m[1]);
    else if (m[2] !== undefined) {
      const href = target(m[3]!, repoUrl);
      const text = m[2].replace(/[*_`]/g, '');
      if (href) push('a', text, href);
      else push('text', text);
    } else if (m[4] !== undefined || m[5] !== undefined) push('b', (m[4] ?? m[5])!);
    else if (m[6] !== undefined || m[7] !== undefined) push('i', (m[6] ?? m[7])!);
    else if (m[8] !== undefined) push('a', m[8], m[8]);
  }
  push('text', src.slice(at));
  for (const s of out) s.v = tidy(s.v);
  return out.filter((s) => s.v.trim() || s.t === 'text').filter((s, i, a) => !(s.t === 'text' && !s.v.trim() && (i === 0 || i === a.length - 1)));
}

const textOf = (b: ReadmeBlock): string =>
  b.k === 'code' ? b.v : b.k === 'hr' ? '' : 'items' in b ? b.items.flat().map((s) => s.v).join(' ') : b.c.map((s) => s.v).join('');

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * README markdown to blocks. `more` is true when the README was cut short (its full text is on
 * GitHub, one link away). Undefined-free and JSON-safe, for github.json and the snapshot.
 */
export function readmeBlocks(md: string, repoName: string, repoUrl: string): { blocks: ReadmeBlock[]; more: boolean } | null {
  const lines = md
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    // a linked image or badge, then any image: dropped (they would load from other sites)
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|h\d|ul|ol|li|table|tr|td|th|details|summary|picture|source|img|a|span|sup|sub|b|strong|em|i|center|kbd|code|pre|hr)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .split('\n');

  const blocks: ReadmeBlock[] = [];
  let para: string[] = [];
  let list: { k: 'ul' | 'ol'; items: string[] } | null = null;
  const flushPara = () => {
    const t = para.join(' ').trim();
    if (t) blocks.push({ k: 'p', c: inline(t, repoUrl) });
    para = [];
  };
  const flushList = () => {
    if (list?.items.length) blocks.push({ k: list.k, items: list.items.map((t) => inline(t, repoUrl)) });
    list = null;
  };
  const flush = () => {
    flushPara();
    flushList();
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const fence = /^\s*(```|~~~)/.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i]!.trim().startsWith(fence[1]!); i++) code.push(lines[i]!);
      const cut = code.length > MAX_CODE_LINES;
      const v = code.slice(0, MAX_CODE_LINES).join('\n').replace(/\s+$/, '');
      if (v.trim()) blocks.push({ k: 'code', v: tidy(cut ? `${v}\n...` : v).replace(/ \n/g, '\n') });
      continue;
    }
    const h = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) {
      flush();
      const level = Math.min(6, h[1]!.length + 3) as 4 | 5 | 6; // under the card's own h3
      if (h[2]) blocks.push({ k: 'h', level, c: inline(h[2], repoUrl) });
      continue;
    }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      if (blocks.length && blocks[blocks.length - 1]!.k !== 'hr') blocks.push({ k: 'hr' });
      continue;
    }
    // a table: its rows become list items, cells joined; the header's rule row is skipped
    if (/^\s*\|.*\|\s*$/.test(line)) {
      flushPara();
      if (/^\s*\|[\s:|-]+\|\s*$/.test(line)) continue;
      // the header row (the rule row follows it) names the columns: not an item
      if (/^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? '')) continue;
      const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()).filter(Boolean);
      if (!list || list.k !== 'ul') {
        flushList();
        list = { k: 'ul', items: [] };
      }
      if (cells.length) list.items.push(cells.join(' · '));
      continue;
    }
    const li = /^\s*(?:([-*+])|(\d+)[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line);
    if (li) {
      flushPara();
      const k = li[1] ? 'ul' : 'ol';
      if (!list || list.k !== k) {
        flushList();
        list = { k, items: [] };
      }
      list.items.push(li[3]!);
      continue;
    }
    if (list && /^\s{2,}\S/.test(line) && !para.length) {
      list.items[list.items.length - 1] += ` ${line.trim()}`; // a wrapped list item
      continue;
    }
    const q = /^\s*>\s?(.*)$/.exec(line);
    if (q) {
      flush();
      if (q[1]!.trim()) blocks.push({ k: 'quote', c: inline(q[1]!.replace(/^\[!\w+\]\s*/, ''), repoUrl) });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    flushList();
    para.push(line.trim());
  }
  flush();

  // quotes in a row are one quote; the README's own title (the repo's name again) goes
  const merged: ReadmeBlock[] = [];
  for (const b of blocks) {
    const last = merged[merged.length - 1];
    if (b.k === 'quote' && last?.k === 'quote') last.c.push({ t: 'text', v: ' ' }, ...b.c);
    else merged.push(b);
  }
  if (merged[0]?.k === 'h' && plain(textOf(merged[0])) === plain(repoName)) merged.shift();
  // a paragraph that is only a bare link (a video attachment) or only a bold label whose content was
  // images (badges) says nothing on its own
  const onlyBold = (b?: ReadmeBlock) => b?.k === 'p' && b.c.every((s) => s.t === 'b' || !s.v.trim());
  for (let i = merged.length - 1; i >= 0; i--) {
    const b = merged[i]!;
    const bareLink = b.k === 'p' && b.c.length === 1 && b.c[0]!.t === 'a' && b.c[0]!.v === b.c[0]!.href;
    const next = merged[i + 1];
    if (bareLink || (onlyBold(b) && (!next || next.k === 'h' || next.k === 'hr' || onlyBold(next)))) merged.splice(i, 1);
  }

  const kept: ReadmeBlock[] = [];
  let chars = 0;
  let more = false;
  for (const b of merged) {
    const t = textOf(b);
    if (EMAIL.test(t) || (b.k !== 'code' && PHONE.test(t))) continue; // the copy rules: no addresses, no numbers
    if (b.k !== 'hr' && !t.trim()) continue;
    if (chars + t.length > MAX_CHARS && kept.length) {
      more = true;
      break;
    }
    chars += t.length;
    kept.push(b);
  }
  while (kept.length && (kept[kept.length - 1]!.k === 'hr' || kept[kept.length - 1]!.k === 'h')) kept.pop();
  while (kept[0]?.k === 'hr') kept.shift();
  return kept.length ? { blocks: kept, more } : null;
}

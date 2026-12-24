// Content rules from CONTENT.md, "Validation rules (fail the build)". Pure: no file access here,
// so the unit tests can feed it broken content. scripts/validate-content.ts is the CLI.
import { siteSchema } from './schema';
import { hostAllowed, textViolations } from './rules';
import type { SiteContent } from './types';

export type Issue = { rule: string; field: string; message: string };
export type Result = { errors: Issue[]; warnings: Issue[] };

export type Approved = {
  aboutIntro: string;
  interests: string[];
  /** Each interest's approved note (#52), word for word; absent until the owner approves them. */
  interestNotes?: Record<string, string>;
  photoAllowlist: readonly string[];
  /** The framed photo's plaque (#125), word for word. */
  plaque: string;
};

const THUMB_IDS = ['ascent-title', 'ascent-play', 'forest-play', 'forest-menu', 'vault-card', 'retainiq-card'];
const TEAM_CREDIT = 'Team: Bytes of the Round Table';

/** Every string in a value, with its path. */
export function walkStrings(value: unknown, path = 'site'): { path: string; text: string }[] {
  if (typeof value === 'string') return [{ path, text: value }];
  if (Array.isArray(value)) return value.flatMap((v, i) => walkStrings(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => walkStrings(v, `${path}.${k}`));
  }
  return [];
}

function words(s: string): number {
  return s.trim().split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;
}

export function validateContent(input: unknown, approved: Approved): Result {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const err = (rule: string, field: string, message: string) => errors.push({ rule, field, message });

  const parsed = siteSchema.safeParse(input);
  if (!parsed.success) {
    for (const i of parsed.error.issues) err('shape', `site.${i.path.join('.')}`, i.message);
    return { errors, warnings };
  }
  const site = input as SiteContent;

  // Text rules on every string: em dashes, phone numbers, email addresses, held-back names.
  // The `ui` placeholder for {host} and URLs are text too; URLs are checked again below.
  for (const { path, text } of walkStrings(site)) {
    for (const rule of textViolations(text)) err(rule, path, `"${text.slice(0, 60)}" breaks ${rule}`);
  }

  // Role line and proof lines: end with ")" and never with ".".
  const lines: [string, string][] = [
    ['site.person.roleLine', site.person.roleLine.value],
    ...site.person.proofLines.map((l, i) => [`site.person.proofLines[${i}]`, l.value] as [string, string]),
  ];
  for (const [field, text] of lines) {
    const t = text.trimEnd();
    if (t.endsWith('.')) err('role-proof-no-period', field, 'must not end with a period');
    if (!t.endsWith(')')) err('role-proof-bracket', field, 'must end with a closing bracket ")"');
  }

  // Meta description.
  const desc = site.meta.description.value;
  if (desc.length > 155) err('meta-description-length', 'site.meta.description', `${desc.length} characters (max 155)`);
  if (desc.trimEnd().endsWith(')')) err('meta-description-bracket', 'site.meta.description', 'must not end with a bracket');

  // Alt text: every photo and thumbnail, at least 10 characters.
  site.photos.forEach((p, i) => {
    if (!p.alt || p.alt.trim().length < 10) err('alt-required', `site.photos[${i}].alt`, `missing alt text for ${p.file}`);
  });
  site.thumbnails.forEach((t, i) => {
    if (!t.alt || t.alt.trim().length < 10) err('alt-required', `site.thumbnails[${i}].alt`, `missing alt text for ${t.id}`);
  });

  // Captions: plain text (the component sets the italics), never ending with a period, one on every photo.
  let captioned = 0;
  site.photos.forEach((p, i) => {
    if (p.caption === null) return;
    captioned++;
    const field = `site.photos[${i}].caption`;
    if (p.caption.trimEnd().endsWith('.')) err('caption-no-period', field, 'a caption never ends with a period');
    if (/[*_<>`]/.test(p.caption)) {
      err('caption-italic', field, 'captions are plain text; the italics come from the caption component, never from markup in the string');
    }
    if (p.caption.trim() === '') err('caption-empty', field, 'use null for no caption');
  });
  // every photo has a caption (owner, 2026-12-12; it was three of five before)
  if (captioned !== site.photos.length) err('caption-count', 'site.photos', `every photo has a caption (found ${captioned} of ${site.photos.length})`);

  // About intro and Interests: word for word from docs/content-notes.md.
  if (site.person.aboutIntro.value !== approved.aboutIntro) {
    err('about-intro-verbatim', 'site.person.aboutIntro', 'must equal the approved text in docs/content-notes.md exactly');
  }
  if (JSON.stringify(site.interests) !== JSON.stringify(approved.interests)) {
    err('interests-verbatim', 'site.interests', 'must be exactly the five approved interests, in order');
  }
  for (const [name, text] of Object.entries(approved.interestNotes ?? {})) {
    const note = site.interestNotes?.[name];
    if (!note || note.status === 'placeholder' || note.text !== text) {
      err('interest-notes-verbatim', `site.interestNotes.${name}`, 'must equal the approved note in docs/content-notes.md exactly');
    }
  }

  // Achievements: exactly four.
  if (site.achievements.length !== 4) err('achievements-count', 'site.achievements', `exactly four (found ${site.achievements.length})`);

  // Photos: exactly the allowlist; redaction regions present where required.
  const files = site.photos.map((p) => p.file);
  if (files.length !== 5 || approved.photoAllowlist.some((f) => !files.includes(f)) || files.some((f) => !approved.photoAllowlist.includes(f))) {
    err('photos-allowlist', 'site.photos', 'must be exactly the five allowlisted photos');
  }
  site.photos.forEach((p, i) => {
    if (p.redact.required && p.redact.regions.length === 0) {
      err('redaction-required', `site.photos[${i}].redact`, `${p.file} requires a redaction region`);
    }
  });

  // The framed photo's plaque: word for word from docs/content-notes.md (#125).
  if (site.framed.plaque !== approved.plaque) err('plaque-verbatim', 'site.framed.plaque', 'must equal the approved plaque in docs/content-notes.md exactly');

  // The blueprint leads to every section once (but itself), and to the LinkedIn profile: nothing is left to hunt for.
  const guided = site.blueprint.guide.map((g) => g.to as string);
  for (const id of [...site.sections.map((s) => s.id as string).filter((id) => id !== 'blueprint'), 'linkedin'])
    if (guided.filter((g) => g === id).length !== 1) err('blueprint-guide', 'site.blueprint.guide', `"${id}" must be on the plan exactly once`);
  if (guided.length !== site.sections.length) err('blueprint-guide', 'site.blueprint.guide', 'leads somewhere that does not exist');
  site.blueprint.pictures.forEach((p, i) => {
    if (p.caption.trimEnd().endsWith('.')) err('caption-no-period', `site.blueprint.pictures[${i}].caption`, 'a caption never ends with a period');
  });

  // Stickers.
  const skillIds = new Set(site.skills.map((s) => s.id));
  const stickerSets: [string, string[]][] = [
    ...site.projects.map((p, i) => [`site.projects[${i}].stickers`, p.stickers] as [string, string[]]),
    ...Object.entries(site.github.folderStickers).map(([k, v]) => [`site.github.folderStickers.${k}`, v] as [string, string[]]),
    ['site.experience.hero.stickers', site.experience.hero.stickers],
    ['site.github.folderBoxStickers', site.github.folderBoxStickers],
  ];
  for (const [field, ids] of stickerSets) {
    if (ids.length > 4) err('stickers-max-4', field, `at most 4 stickers (found ${ids.length})`);
    for (const id of ids) if (!skillIds.has(id)) err('sticker-unknown', field, `"${id}" is not a skill`);
  }
  const onFolders = new Set([...Object.values(site.github.folderStickers).flat(), ...site.experience.hero.stickers]);
  for (const s of site.skills) {
    const placed =
      (s.placement === 'folders' && onFolders.has(s.id)) ||
      (s.placement === 'folderBox' && site.github.folderBoxStickers.includes(s.id)) ||
      s.placement === 'laptop';
    if (!placed) err('skill-placed', `site.skills.${s.id}`, `"${s.label}" is not placed (${s.placement})`);
  }

  // Coming soon folders: listed once each, never also hidden.
  const soon = site.github.comingSoon;
  soon.forEach((name, i) => {
    if (soon.indexOf(name) !== i) err('coming-soon', `site.github.comingSoon[${i}]`, `"${name}" is listed twice`);
    if (site.github.hidden.includes(name)) err('coming-soon', `site.github.comingSoon[${i}]`, `"${name}" is also hidden`);
  });
  if (soon.length && !site.ui['github.comingSoon']) err('coming-soon', "site.ui['github.comingSoon']", 'the note text is missing');

  // Links: https only, allowlisted hosts.
  for (const { path, text } of walkStrings(site)) {
    const isLinkField = /\.(url|sourceUrl)$/.test(path) || /^site\.person\.links\./.test(path);
    if (!isLinkField && !/^[a-z]+:\/\//i.test(text)) continue;
    if (!text.startsWith('https://')) {
      err('links-https', path, `${text} is not https`);
      continue;
    }
    if (!/sourceUrl$/.test(path) && !hostAllowed(text)) err('links-host', path, `${new URL(text).hostname} is not on the link allowlist`);
  }

  // Runonrise and RetainIQ.
  if (site.experience.hero.url !== 'https://runonrise.com/') err('runonrise-link', 'site.experience.hero.url', 'must be exactly https://runonrise.com/');
  if (site.ui.visitRunonrise !== 'Visit Runonrise') err('runonrise-link', 'site.ui.visitRunonrise', 'must read "Visit Runonrise"');
  site.hackathons.forEach((h, hi) =>
    h.entries.forEach((e, ei) => {
      const retain = e.links.find((l) => l.url.includes('retainiq-thunderhacks-2026.vercel.app'));
      if (!retain) return;
      const field = `site.hackathons[${hi}].entries[${ei}]`;
      if (retain.label !== 'Original deployment (sign-in only)') err('retainiq-link', field, 'label must be "Original deployment (sign-in only)"');
      if (!e.linkNote || e.linkNote.trim() === '') err('retainiq-link', field, 'needs a non-empty linkNote');
    }),
  );

  // Thumbnails.
  const thumbIds = site.thumbnails.map((t) => t.id);
  if (thumbIds.length !== THUMB_IDS.length || new Set(thumbIds).size !== THUMB_IDS.length || thumbIds.some((id) => !THUMB_IDS.includes(id))) {
    err('thumbnails-allowlist', 'site.thumbnails', 'must be exactly the allowlisted ids');
  }
  site.thumbnails.forEach((t, i) => {
    if (t.credit !== (t.entry === 'retainiq' ? null : TEAM_CREDIT)) err('thumbnail-credit', `site.thumbnails[${i}].credit`, `must be "${TEAM_CREDIT}" (RetainIQ's: null)`);
  });
  const primaries = new Map<string, number>();
  for (const t of site.thumbnails) if (t.role === 'primary') primaries.set(t.entry, (primaries.get(t.entry) ?? 0) + 1);
  for (const [entry, n] of primaries) if (n > 1) err('thumbnail-primary', `site.thumbnails.${entry}`, 'one primary per entry at most');

  // Puffy headings: section titles are six words or fewer.
  site.sections.forEach((s, i) => {
    if (words(s.title) > 6) err('heading-six-words', `site.sections[${i}].title`, `"${s.title}" is longer than six words`);
  });

  // Placeholders: allowed in development and preview, left out of production, always listed.
  for (const { path, text } of walkStrings(site)) {
    if (path.endsWith('.status') && text === 'placeholder') {
      warnings.push({ rule: 'placeholder', field: path.replace(/\.status$/, ''), message: 'placeholder item: left out of production builds' });
    }
  }

  return { errors, warnings };
}

/** Pulls the approved About intro and Interests out of docs/content-notes.md. */
export function parseContentNotes(md: string): { aboutIntro: string; interests: string[]; interestNotes: Record<string, string>; plaque: string } {
  const about = md.split('## About intro')[1]?.split('\n## ')[0] ?? '';
  const quote = about.split('\n').find((l) => l.startsWith('> '));
  const interestsBlock = md.split('## Interests')[1]?.split('\n## ')[0] ?? '';
  const interests = interestsBlock
    .split('\n')
    .map((l) => /^\d+\.\s+(.*)$/.exec(l.trim())?.[1])
    .filter((x): x is string => Boolean(x));
  const interestNotes: Record<string, string> = {};
  for (const l of (interestsBlock.split('### Notes')[1] ?? '').split('\n')) {
    const m = /^- \*\*(.+?):\*\* (.+)$/.exec(l.trim());
    if (m) interestNotes[m[1]!] = m[2]!;
  }
  const plaque = (md.split('## Framed photo')[1]?.split('\n## ')[0] ?? '').split('\n').find((l) => l.startsWith('> '));
  return { aboutIntro: quote ? quote.slice(2).trim() : '', interests, interestNotes, plaque: plaque ? plaque.slice(2).trim() : '' };
}

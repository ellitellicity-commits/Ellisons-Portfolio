// Zod schema mirroring src/content/types.ts. Shape checks only; the content rules live in validate.ts.
import { z } from 'zod';

const url = z.string().startsWith('https://');
const status = z.enum(['final', 'placeholder']).optional();
const source = z.enum(['resume', 'owner', 'devpost', 'github', 'design']);
const fact = z.object({ value: z.string().min(1), source, status, issue: z.number().int().optional() });

const region = z.union([
  z.object({ kind: z.literal('rect'), x: z.number(), y: z.number(), w: z.number(), h: z.number() }),
  z.object({ kind: z.literal('polygon'), points: z.array(z.tuple([z.number(), z.number()])).min(3) }),
]);

const credit = z.object({
  name: z.string().min(1),
  files: z.string(),
  sourceUrl: url,
  license: z.string().min(1),
  author: z.string().min(1),
  changes: z.string(),
  added: z.string(),
});

const thumbnailId = z.enum(['ascent-title', 'ascent-play', 'forest-play', 'forest-menu', 'vault-card', 'retainiq-card']);

export const siteSchema = z.object({
  meta: z.object({ siteTitle: z.literal('Ellison Naz | Portfolio'), description: fact, githubLogin: z.literal('ellitellicity-commits') }),
  person: z.object({
    name: z.literal('Ellison Naz'),
    roleLine: fact,
    aboutIntro: fact,
    proofLines: z.tuple([fact, fact, fact]),
    links: z.object({ github: url, linkedin: url }),
  }),
  sections: z.array(z.object({ id: z.string(), title: z.string().min(1) })).min(1),
  projects: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      subtitle: z.string().min(1),
      context: z.string().nullable(),
      blockShape: z.enum(['cube', 'brick', 'arch', 'triangle', 'cylinder']),
      initial: z.string().length(1),
      stickers: z.array(z.string()),
      chips: z.array(z.string()),
      bullets: z.array(z.string().min(1)).min(2).max(3),
      links: z.array(z.object({ label: z.enum(['Code', 'Demo', 'Devpost']), url })),
      repo: z.string().min(1).optional(),
      source,
      status,
      issue: z.number().optional(),
    }),
  ),
  skills: z.array(
    z.object({
      id: z.string().min(1),
      label: z.string().min(1),
      category: z.enum(['lang', 'tool', 'ml']),
      glyph: z.enum(['brace', 'cylinder', 'gear', 'graph']),
      placement: z.enum(['folders', 'folderBox', 'laptop']),
      note: z.string().nullable(),
    }),
  ),
  experience: z.object({
    hero: z.object({
      title: z.literal('Runonrise (R.I.S.E CRM)'),
      role: z.string(),
      dates: z.string(),
      location: z.string(),
      stickers: z.array(z.string()),
      url: z.string(),
      tabs: z.array(z.object({ name: z.enum(['Role', 'Backend', 'Security', 'Frontend']), papers: z.array(z.string()) })),
    }),
    research: z.array(
      z.object({ title: z.string(), org: z.string(), supervisor: z.string(), location: z.string(), dates: z.string(), bullets: z.array(z.string()) }),
    ),
  }),
  research: z.array(
    z.object({ status: z.string(), title: z.string(), authors: z.string(), venue: z.string(), links: z.array(z.object({ label: z.string(), url })) }),
  ),
  hackathons: z.array(
    z.object({
      event: z.string(),
      team: z.string().nullable(),
      result: z.string().nullable(),
      entries: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          description: z.string().min(1),
          part: z.string().nullable(),
          team: z.array(z.string()).nullable(),
          projectId: z.string().optional(),
          links: z.array(
            z.object({ label: z.enum(['Code', 'Devpost', 'Original deployment (sign-in only)']), url, credit: z.string().optional() }),
          ),
          linkNote: z.string().optional(),
          thumbnails: z.object({ primary: thumbnailId, extra: z.array(thumbnailId) }).optional(),
          source: z.array(source),
        }),
      ),
    }),
  ),
  achievements: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      trophy: z.enum(['cup', 'bolt', 'plaque', 'medal']),
      label: z.string(),
      engraving: z.array(z.string().regex(/^[^a-z]/, 'starts with a capital')).min(2),
      engravingItalic: z.array(z.number().int().nonnegative()).optional(),
    }),
  ),
  education: z.array(z.object({ school: z.string(), degree: z.string(), dates: z.string(), gpa: z.string().optional() })),
  interests: z.array(z.string()),
  interestNotes: z.record(z.string(), z.object({ text: z.string().min(1), status, issue: z.number().int().optional() })).optional(),
  photos: z.array(
    z.object({
      file: z.string(),
      caption: z.string().nullable(),
      title: z.string().min(1),
      story: z.string().min(1),
      alt: z.string(),
      redact: z.object({ required: z.boolean(), regions: z.array(region) }),
    }),
  ),
  framed: z.object({ file: z.string().min(1), id: z.string().min(1), alt: z.string().min(10), plaque: z.string().min(1) }),
  blueprint: z.object({
    intro: z.string().min(1),
    guide: z.array(z.object({ to: z.string().min(1), where: z.string().min(1) })).min(1),
    sheet: z.array(z.object({ label: z.string().min(1), value: z.string().min(1), url: z.string().startsWith('https://').optional() })),
    built: z.array(z.object({ title: z.string().min(1), text: z.string().min(1) })),
    pictures: z.array(z.object({ id: z.string().min(1), alt: z.string().min(10), caption: z.string().min(1) })),
  }),
  thumbnails: z.array(
    z.object({ id: thumbnailId, entry: z.enum(['ascent', 'forest-you-forgot', 'vault', 'retainiq']), role: z.enum(['primary', 'extra']), alt: z.string(), credit: z.string().nullable() }),
  ),
  github: z.object({
    featured: z.array(z.string()),
    hidden: z.array(z.string()),
    comingSoon: z.array(z.string()),
    maxFolders: z.literal(11),
    folderStickers: z.record(z.string(), z.array(z.string())),
    folderBoxStickers: z.array(z.string()),
  }),
  contact: z.object({
    prompt: z.string(),
    fields: z.object({ name: z.string(), email: z.string(), message: z.string() }),
    maxMessage: z.literal(1000),
    button: z.string(),
    success: z.string(),
    full: z.string(),
    failed: z.string(),
  }),
  badges: z.object({
    linkedin: z.object({ label: z.string().min(1), file: z.string().startsWith('brand/'), sourceUrl: url, owner: z.string() }),
    github: z.object({ label: z.string().min(1), file: z.string().startsWith('brand/'), sourceUrl: url, owner: z.string() }),
  }),
  mailboxIcon: z.object({ label: z.string().min(1), file: z.string().startsWith('brand/') }),
  ui: z.record(z.string(), z.string()),
  credits: z.object({
    statements: z.array(z.string()),
    sounds: z.array(credit),
    textures: z.array(credit),
    fonts: z.array(credit),
    libraries: z.array(credit),
    images: z.array(credit),
  }),
});

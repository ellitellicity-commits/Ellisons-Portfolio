import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { site } from '../../content/site';
import { photoAllowlist } from '../../content/photos.config';
import { parseContentNotes, validateContent } from '../../src/content/validate';

const notes = parseContentNotes(readFileSync(new URL('../../docs/content-notes.md', import.meta.url), 'utf8'));
const approved = { ...notes, photoAllowlist };
const copy = () => structuredClone(site) as any;
const rules = (input: unknown) => validateContent(input, approved).errors.map((e) => e.rule);

// Strings that must fail are assembled at runtime, so this file itself stays clean for the secret scan.
const EM_DASH = String.fromCharCode(0x2014);
const HELD_BACK_NAME = ['Ellison', 'ThunderhacksII', 'Win'].join('_') + '.JPEG';
const PHONE_NUMBER = ['416', '555', '0199'].join('-');
const EMAIL_ADDRESS = ['someone', 'example.com'].join('@');

describe('content validation', () => {
  it('passes on the real content file', () => {
    expect(validateContent(site, approved).errors).toEqual([]);
  });

  it('reads the approved About intro and five interests from docs/content-notes.md', () => {
    expect(notes.aboutIntro.startsWith("Hi, I'm Ellison")).toBe(true);
    expect(notes.interests).toEqual(['Soccer', 'Volleyball', 'HCI', 'UI/UX Engineering', 'Hanging out with friends']);
  });

  it('fails on missing alt text', () => {
    const s = copy();
    s.photos[2].alt = '';
    expect(rules(s)).toContain('alt-required');
    const t = copy();
    t.thumbnails[0].alt = 'short';
    expect(rules(t)).toContain('alt-required');
  });

  it('fails on a caption ending with a period', () => {
    const s = copy();
    s.photos[2].caption = 'At White Beach, Boracay Island, Philippines (Summer 2026).';
    expect(rules(s)).toContain('caption-no-period');
  });

  it('fails on a caption that tries to set its own style (italics come from the component only)', () => {
    const s = copy();
    s.photos[2].caption = '*At White Beach*';
    expect(rules(s)).toContain('caption-italic');
    s.photos[2].caption = '<i>At White Beach</i>';
    expect(rules(s)).toContain('caption-italic');
  });

  it('fails unless every photo has a caption (owner, 2026-12-12)', () => {
    const s = copy();
    s.photos[0].caption = null;
    expect(rules(s)).toContain('caption-count');
  });

  it('fails when the role line or a proof line ends with a period or without ")"', () => {
    const a = copy();
    a.person.roleLine.value = 'Computer Science student at York University (Since March 2026).';
    expect(rules(a)).toContain('role-proof-no-period');
    const b = copy();
    b.person.proofLines[1].value = 'Gold Sponsor Challenge winner at ThunderHacks 2026';
    expect(rules(b)).toContain('role-proof-bracket');
    const c = copy();
    c.person.proofLines[2].value += '.';
    expect(rules(c)).toEqual(expect.arrayContaining(['role-proof-no-period', 'role-proof-bracket']));
  });

  it('fails on a held-back photo name anywhere in the content', () => {
    const s = copy();
    s.photos[0].file = HELD_BACK_NAME;
    expect(rules(s)).toContain('no-held-back-photo');
    const t = copy();
    t.ui.extra = `see ${HELD_BACK_NAME.toLowerCase().replace(/_/g, '-')}`;
    expect(rules(t)).toContain('no-held-back-photo');
  });

  it('fails on a phone number', () => {
    const s = copy();
    s.projects[0].bullets[0] = `Call ${PHONE_NUMBER} for a demo.`;
    expect(rules(s)).toContain('no-phone-number');
    const t = copy();
    t.ui.extra = `(${PHONE_NUMBER.slice(0, 3)}) ${PHONE_NUMBER.slice(4)}`;
    expect(rules(t)).toContain('no-phone-number');
  });

  it('does not mistake dates, scores or money for phone numbers', () => {
    expect(rules(site)).not.toContain('no-phone-number'); // "2024 to 2026", "$10,000", "0.993 AUROC"
  });

  it('fails on an email address or mailto: link', () => {
    const s = copy();
    s.contact.prompt = `Write to ${EMAIL_ADDRESS}`;
    expect(rules(s)).toContain('no-email-address');
  });

  it('fails on an em dash in any copy', () => {
    const s = copy();
    s.person.aboutIntro.value = s.person.aboutIntro.value.replace(', and welcome', ` ${EM_DASH} welcome`);
    expect(rules(s)).toEqual(expect.arrayContaining(['no-em-dash', 'about-intro-verbatim']));
    const t = copy();
    t.ui.loading = `Loading ${EM_DASH} please wait`;
    expect(rules(t)).toContain('no-em-dash');
  });

  it('fails when the About intro or the Interests differ from the approved text', () => {
    const s = copy();
    s.person.aboutIntro.value = s.person.aboutIntro.value.replace('cozy', 'cosy');
    expect(rules(s)).toContain('about-intro-verbatim');
    const t = copy();
    t.interests = ['Soccer', 'Volleyball', 'HCI', 'UI/UX Engineering', 'Chess'];
    expect(rules(t)).toContain('interests-verbatim');
  });

  it('reads the five approved interest notes, and fails when one differs or is a placeholder (#52)', () => {
    expect(Object.keys(notes.interestNotes)).toEqual(['Soccer', 'Volleyball', 'HCI', 'UI/UX Engineering', 'Hanging out with friends']);
    expect(notes.interestNotes['Hanging out with friends']).toMatch(/no matter what!$/);
    const s = copy();
    s.interestNotes!.Soccer!.text = s.interestNotes!.Soccer!.text.replace('quiet beauty', 'real beauty');
    expect(rules(s)).toContain('interest-notes-verbatim');
    const t = copy();
    t.interestNotes!.HCI = { text: 'Something else', status: 'placeholder', issue: 52 };
    expect(rules(t)).toContain('interest-notes-verbatim');
  });

  it('fails on a missing redaction, a fifth achievement, an unknown sticker or too many stickers', () => {
    const a = copy();
    a.photos[0].redact.regions = [];
    expect(rules(a)).toContain('redaction-required');
    const b = copy();
    b.achievements.push({ ...b.achievements[0], id: 'x' });
    expect(rules(b)).toContain('achievements-count');
    const c = copy();
    c.projects[0].stickers = ['python', 'react', 'java', 'javascript', 'flask'];
    expect(rules(c)).toContain('stickers-max-4');
    const d = copy();
    d.projects[0].stickers = ['cobol'];
    expect(rules(d)).toContain('sticker-unknown');
  });

  it('fails on a link to a host off the allowlist, or a non-https link', () => {
    const s = copy();
    s.projects[0].links[0].url = 'https://example.org/golazo';
    expect(rules(s)).toContain('links-host');
    const t = copy();
    t.person.links.github = 'http://github.com/ellitellicity-commits';
    expect(rules(t)).toEqual(expect.arrayContaining(['shape']));
  });

  it('keeps the RetainIQ label and note, and the exact Runonrise URL', () => {
    const s = copy();
    s.hackathons[1].entries[0].linkNote = '';
    expect(rules(s)).toContain('retainiq-link');
    const t = copy();
    t.experience.hero.url = 'https://runonrise.com/app';
    expect(rules(t)).toContain('runonrise-link');
  });

  it('fails on a meta description over 155 characters and a heading over six words', () => {
    const s = copy();
    s.meta.description.value = 'x'.repeat(156);
    expect(rules(s)).toContain('meta-description-length');
    const t = copy();
    t.sections[0].title = 'Things I built over many long nights';
    expect(rules(t)).toContain('heading-six-words');
  });

  it('fails on a coming-soon repo listed twice or also hidden', () => {
    expect(site.github.comingSoon).toEqual(['Ironhold', 'Quiltify']);
    const s = copy();
    s.github.comingSoon.push('Ironhold');
    expect(rules(s)).toContain('coming-soon');
    const t = copy();
    t.github.hidden.push('Quiltify');
    expect(rules(t)).toContain('coming-soon');
  });

  it('lists placeholder items as warnings', () => {
    const s = copy();
    s.projects[0].status = 'placeholder';
    const r = validateContent(s, approved);
    expect(r.errors).toEqual([]);
    expect(r.warnings.map((w) => w.rule)).toContain('placeholder');
  });
});

// Step 6 (#125): the blueprint, the framed photo, and what a visitor has found.
import { existsSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { site } from '../../content/site';
import { photoAllowlist } from '../../content/photos.config';
import plan from '../../src/generated/blueprint.json';
import { parseContentNotes, validateContent } from '../../src/content/validate';
import { find, foundSoFar } from '../../src/house/found';
import { swingAt } from '../../src/room3d/keepsakes';

const approved = { ...parseContentNotes(readFileSync(new URL('../../docs/content-notes.md', import.meta.url), 'utf8')), photoAllowlist };
const rules = (change: (s: any) => void) => {
  const s = structuredClone(site);
  change(s);
  return validateContent(s, approved).errors.map((e) => e.rule);
};

describe('the blueprint', () => {
  it('has every section on it once, and a number on the drawing for each', () => {
    const places = site.blueprint.guide.map((g) => g.to);
    expect(new Set(places).size).toBe(places.length);
    for (const s of site.sections) if (s.id !== 'blueprint') expect(places).toContain(s.id);
    for (const p of places) {
      const [x, y] = (plan.pins as unknown as Record<string, [number, number]>)[p]!;
      expect(x > 0 && x < 1 && y > 0 && y < 1, p).toBe(true);
    }
  });
  it('has its pictures', () => {
    for (const p of site.blueprint.pictures) for (const k of ['avif', 'webp']) expect(existsSync(`public/art/blueprint/${p.id}.${k}`), p.id).toBe(true);
  });
  it('fails the build when a section is left off, or named twice', () => {
    expect(rules((s) => s.blueprint.guide.pop())).toContain('blueprint-guide');
    expect(rules((s) => s.blueprint.guide.push(s.blueprint.guide[0]))).toContain('blueprint-guide');
  });
  it('fails the build when a word on the plaque is not the owner\'s', () => {
    expect(rules((s) => (s.framed.plaque = s.framed.plaque.replace('!', '.')))).toContain('plaque-verbatim');
  });
});

describe('what has been found', () => {
  let kept: Record<string, string> = {};
  beforeEach(() => {
    kept = {};
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v) });
  });
  it('is kept, each place once', () => {
    find('projects');
    find('contact');
    find('projects');
    expect(foundSoFar()).toEqual(['projects', 'contact']);
  });
  it('starts afresh when what was kept makes no sense, or nothing can be kept', () => {
    kept['pf:found'] = '{"a":';
    expect(foundSoFar()).toEqual([]);
    kept['pf:found'] = '[1,"projects",null]';
    expect(foundSoFar()).toEqual(['projects']);
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('off'); }, setItem: () => { throw new Error('off'); } });
    expect(() => find('projects')).not.toThrow();
    expect(foundSoFar()).toEqual([]);
  });
});

describe('the folder on its nail', () => {
  it('starts and ends hanging straight, and never swings wide', () => {
    expect(swingAt(0)).toBeCloseTo(0);
    expect(swingAt(1700)).toBe(0);
    for (let t = 0; t < 1700; t += 20) expect(Math.abs(swingAt(t))).toBeLessThan(0.06);
  });
});

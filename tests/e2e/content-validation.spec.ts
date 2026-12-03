// The content validator really stops the build: each broken copy of the content file makes
// `scripts/validate-content.ts` exit 1 and name the rule. (Every rule is also unit tested.)
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { site } from '../../content/site';

const root = resolve(import.meta.dirname, '../..');
const dir = mkdtempSync(join(tmpdir(), 'pf-content-'));

function validate(mutate: (s: any) => void) {
  const s = structuredClone(site) as any;
  mutate(s);
  const file = join(dir, `${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(file, JSON.stringify(s));
  return spawnSync(join(root, 'node_modules/.bin/tsx'), ['scripts/validate-content.ts', '--file', file], { cwd: root, encoding: 'utf8' });
}

test.describe('content validation fails the build when it should @content', () => {
  test('the real content passes', () => {
    const r = validate(() => {});
    expect(r.status, r.stderr).toBe(0);
  });

  const cases: [string, string, (s: any) => void][] = [
    ['missing alt text', 'alt-required', (s) => (s.photos[0].alt = '')],
    ['a caption ending with a period', 'caption-no-period', (s) => (s.photos[1].caption += '.')],
    ['a caption carrying its own styling instead of the italic component', 'caption-italic', (s) => (s.photos[1].caption = `_${s.photos[1].caption}_`)],
    ['a proof line ending with a period', 'role-proof-no-period', (s) => (s.person.proofLines[0].value += '.')],
    ['a role line not ending with ")"', 'role-proof-bracket', (s) => (s.person.roleLine.value = 'Computer Science student at York University')],
    ['a held-back photo name', 'no-held-back-photo', (s) => (s.photos[4].file = ['Ellison', 'ResearchAssistant', '2'].join('_') + '.HEIC')],
    ['a phone number', 'no-phone-number', (s) => (s.ui.extra = `Call ${['416', '555', '0123'].join(' ')}`)],
    ['an em dash in copy', 'no-em-dash', (s) => (s.projects[0].subtitle += ` ${String.fromCharCode(0x2014)} live`)],
  ];

  for (const [what, rule, mutate] of cases) {
    test(`fails on ${what}`, () => {
      const r = validate(mutate);
      expect(r.status).toBe(1);
      expect(r.stderr).toContain(`[${rule}]`);
      expect(r.stderr).toContain('The build stops here.');
    });
  }
});

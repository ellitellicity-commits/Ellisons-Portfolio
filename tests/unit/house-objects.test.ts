// The 2D house's clickable objects (Step 3, #41): every object has a real, unique name that
// follows CONTENT.md's "Object · Section", and opens a section that exists.
import { describe, expect, it } from 'vitest';
import { site } from '../../content/site';
import snapshot from '../../content/github.snapshot.json';
import type { GithubData } from '../../src/content/github-types';
import { folderDrift, houseObjects } from '../../src/house/objects';

const objects = houseObjects(site, snapshot as GithubData);

describe('house objects', () => {
  it('has unique ids and unique accessible names', () => {
    expect(new Set(objects.map((o) => o.id)).size).toBe(objects.length);
    expect(new Set(objects.map((o) => o.label)).size).toBe(objects.length);
  });

  it('names every object "Object · Section", with no em dash and no unfilled {placeholder}', () => {
    for (const o of objects) {
      expect(o.label, o.id).toMatch(/^\S.* · \S.*$/);
      expect(o.label, o.id).not.toMatch(/—|\{\w+\}/);
    }
  });

  it('opens only sections that exist', () => {
    const ids = new Set(site.sections.map((s) => s.id));
    for (const o of objects) if (o.action.kind === 'section') expect(ids.has(o.action.section as never), o.id).toBe(true);
  });

  it('has the badged objects with their fixed labels and the toys in the box', () => {
    const by = Object.fromEntries(objects.map((o) => [o.id, o]));
    expect(by.bridge?.label).toBe('Toy bridge · LinkedIn');
    expect(by.folder_box?.label).toBe('Folder box · GitHub');
    expect(by.mailbox?.label).toBe('Mailbox · Contact');
    expect(by.bridge?.action).toMatchObject({ kind: 'leave', url: site.person.links.linkedin });
    expect(objects.filter((o) => o.toy).map((o) => o.id)).toEqual([
      'block_golazo26', 'block_vault', 'block_floodnet-jamaica', 'block_pomodorocritter',
      'flask_paper', 'flask_ra', 'controller', 'photo_prints',
    ]);
  });

  it('gives each hanging folder a mask, up to eleven with the hero; this site\'s own is on the front door, not among them (#125)', () => {
    const folders = objects.filter((o) => o.id.startsWith('folder_0') || o.id.startsWith('folder_1'));
    expect(folders.length).toBeLessThanOrEqual(11);
    expect(folders.map((f) => f.id)).not.toContain('folder_04');
    expect(objects.filter((o) => /Portfolio-Forge/.test(o.label))).toEqual([]);
    for (const f of folders) expect(f.mask).toBe(f.id);
  });

  it('opens each folder on the repo printed on it, whatever the order on GitHub, and leaves out one whose repo is gone (2026-12-25)', () => {
    const names = (snapshot as GithubData).folders.map((f) => f.name), tabs = { folder_01: names[2]!, folder_02: 'gone', folder_03: names[0]! };
    const of = Object.fromEntries(houseObjects(site, snapshot as GithubData, tabs).map((o) => [o.id, o]));
    expect(of.folder_01?.label).toContain(names[2]);
    expect(of.folder_02).toBeUndefined();
    expect(of.folder_03?.label).toContain(names[0]);
    expect(folderDrift(snapshot as GithubData, tabs)).toEqual(['folder_02: printed "gone", which GitHub no longer has']);
  });
});

describe('house layout', () => {
  for (const artboard of ['desktop', 'phone'] as const) {
    it(`${artboard}: the engine is always drawn over the bridge it rides on (#50)`, async () => {
      const layout = (await import(`../../src/generated/house2d-layout-${artboard}.json`)).default as {
        layers: Record<string, Record<string, { z: number }>>;
      };
      for (const [mood, layers] of Object.entries(layout.layers)) {
        const bridge = layers['bridge__rest']!.z;
        for (const [id, l] of Object.entries(layers))
          if (id.startsWith('engine__')) expect(l.z, `${mood} ${id}`).toBeGreaterThan(bridge);
      }
    });
  }
});

// The photo prints' hover, click and gallery motions (Step 5, object 5, #80), in the 3D room (prints.ts)
// and in the flat house (prints-motion.ts).
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { cutFine, PrintMotions } from '../../src/room3d/prints';
import { ToyMotions } from '../../src/room3d/landings';
import { PrintFrames } from '../../src/house/prints-motion';
import { facing, PRINT } from '../../src/house/photo-flight';
import { pace } from '../../src/house/photo-stories';
import { FLIGHT_MS } from '../../src/house/tidy';
import { photoAllowlist, photos } from '../../content/photos.config';
import { photoId } from '../../scripts/photo-pipeline';
import quads from '../../src/generated/print-quads.json';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

const ID = 'photo_prints';
// name, x, y, z, turn: as in toy-prints.glb
const PRINTS = [['bram-hacks-2025', 0.03, 0.0004, 0.018, 0.28], ['research-assistant-1', -0.028, 0.002, -0.02, -0.23], ['beach', 0.014, 0.0036, -0.028, -0.1], ['thunderhacks-ii-2', -0.016, 0.0052, 0.012, 0.14], ['thunderhacks-ii-1', 0.002, 0.0068, 0, -0.03]] as const;
function room() {
  const group = new THREE.Group(), body = new THREE.Object3D();
  body.name = ID;
  body.position.set(1.75, 0.012, -0.18);
  body.rotation.y = 0.12;
  body.scale.set(1.3, 1, 1.3);
  group.add(body);
  for (const [name, x, y, z, turn] of PRINTS) {
    const node = new THREE.Object3D(), mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.01, 1.5), new THREE.MeshStandardMaterial());
    node.name = `${ID}__print_${name}`;
    node.position.set(x, y, z);
    node.rotation.y = turn;
    mesh.scale.setScalar(0.0625);
    node.add(mesh);
    body.add(node);
  }
  group.updateMatrixWorld(true);
  const print = (n: string) => group.getObjectByName(`${ID}__print_${n}`)!;
  const at = (n: string) => print(n).getWorldPosition(new THREE.Vector3());
  const pose = () => PRINTS.flatMap(([n]) => [...print(n).position.toArray(), ...print(n).quaternion.toArray()]);
  /** the prints' names, from the bottom of the stack up */
  const pile = () => PRINTS.map(([n]) => n as string).sort((a, b) => print(a).position.y - print(b).position.y);
  /** how far the prints lie from the middle, sideways, the farthest one */
  const spread = () => Math.max(...PRINTS.map(([n]) => Math.hypot(print(n).position.x, print(n).position.z)));
  return { group, print, at, pose, pile, spread, m: new PrintMotions(group) };
}
const run = (m: { update: (dt: number) => void }, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += 16) {
    m.update(16);
    each?.();
  }
};
const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(b[i], `${i}`).toBeCloseTo(v, 6));
const MADE = PRINTS.map(([n]) => n as string);

describe('the photo prints in the 3D room', () => {
  it('hover: the top two slide past each other, 8 mm at most each, and lie where they did', () => {
    const { m, at, pose } = room(), was = pose(), [a, b] = [at('thunderhacks-ii-1'), at('thunderhacks-ii-2')], under = at('beach');
    let far = 0;
    m.hot(ID);
    run(m, 340, () => {
      const [da, db] = [at('thunderhacks-ii-1').sub(a).setY(0), at('thunderhacks-ii-2').sub(b).setY(0)];
      expect(Math.max(da.length(), db.length())).toBeLessThan(0.00801);
      if (da.length() > 0.001) expect(da.dot(db)).toBeLessThan(0);
      far = Math.max(far, da.length());
      expect(at('beach').distanceTo(under)).toBeCloseTo(0, 9);
    });
    expect(far).toBeGreaterThan(0.007);
    m.hot(null);
    run(m, 900);
    expect(m.busy).toBe(false);
    near(was, pose());
  });

  it('hover: the top print curls up at its near corner, and lies flat again when it is left', () => {
    const { m, print } = room(), mesh = print('thunderhacks-ii-1').children[0] as THREE.Mesh, flat = mesh.geometry;
    m.hot(ID);
    run(m, 900);
    expect(m.busy).toBe(false); // it holds still, curled
    const g = mesh.geometry, p = g.getAttribute('position'), n = g.getAttribute('normal');
    expect(g).not.toBe(flat);
    let high = 0, where = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      expect(new THREE.Vector3().fromBufferAttribute(n, i).length()).toBeCloseTo(1, 3);
      if (p.getY(i) > high) [high, where] = [p.getY(i), new THREE.Vector3().fromBufferAttribute(p, i)];
    }
    const mm = high * 0.0625 * 1000;
    expect(mm).toBeGreaterThan(10);
    expect(mm).toBeLessThan(40);
    expect([where.x > 0, where.z > 0]).toEqual([true, true]); // right, toward the camera
    m.hot(null);
    run(m, 900);
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeCloseTo(0.005, 6);
  });

  it('the finer paper has the same surface, with no long edge left', () => {
    const g = new THREE.BoxGeometry(2, 0.01, 1.5), fine = cutFine(g, 0.2);
    const area = (b: THREE.BufferGeometry) => {
      const p = b.getAttribute('position'), v = [0, 1, 2].map(() => new THREE.Vector3());
      let sum = 0, long = 0;
      for (let i = 0; i < b.index!.count; i += 3) {
        v.forEach((x, k) => x.fromBufferAttribute(p, b.index!.getX(i + k)));
        sum += new THREE.Triangle(v[0], v[1], v[2]).getArea();
        long = Math.max(long, v[0]!.distanceTo(v[1]!), v[1]!.distanceTo(v[2]!), v[2]!.distanceTo(v[0]!));
      }
      return { sum, long };
    };
    expect(area(fine).sum).toBeCloseTo(area(g).sum, 5);
    expect(area(fine).long).toBeLessThanOrEqual(0.2);
  });

  it('click: a neat stack while the gallery is open; closed, it waits for the photos to land, then fans out', () => {
    const { m, pose, spread } = room(), was = pose(), wide = spread();
    m.hot(ID);
    m.present(ID);
    m.hot(null);
    run(m, 300);
    expect(spread()).toBeLessThan(wide * 0.11);
    expect(m.busy).toBe(false);
    m.present(null);
    run(m, FLIGHT_MS - 32);
    expect(spread()).toBeLessThan(wide * 0.11);
    run(m, 700);
    near(was, pose());
    expect(m.busy).toBe(false);
  });

  it('the photo that is up has left the stack; the one before it is back, under it, once it has landed', () => {
    const { m, print, pile, pose } = room(), was = pose();
    const gone = () => MADE.filter((n) => !print(n).visible);
    m.present(ID);
    m.lift('thunderhacks-ii-1');
    run(m, 300);
    expect(pile()).toEqual(MADE);
    expect(gone()).toEqual(['thunderhacks-ii-1']);
    m.lift('thunderhacks-ii-2'); // Next
    expect(gone().sort()).toEqual(['thunderhacks-ii-1', 'thunderhacks-ii-2']); // one on its way down, one on its way up
    run(m, FLIGHT_MS + 20);
    expect(gone()).toEqual(['thunderhacks-ii-2']);
    expect(pile()).toEqual(['thunderhacks-ii-1', ...MADE.slice(0, 4)]);
    m.lift('thunderhacks-ii-1'); // Previous, twice, quickly
    m.lift('bram-hacks-2025');
    run(m, FLIGHT_MS + 20);
    expect(gone()).toEqual(['bram-hacks-2025']);
    expect(m.busy).toBe(false);
    m.present(null); // closed on it: once it has landed the stack takes its own order again
    run(m, FLIGHT_MS - 32);
    expect(gone()).toEqual(['bram-hacks-2025']);
    run(m, 1000);
    expect(gone()).toEqual([]);
    near(was, pose());
  });

  it('nothing leaves the stack while the gallery is shut, and reduced motion moves nothing', () => {
    const { m, print, pose } = room(), was = pose();
    m.lift('thunderhacks-ii-1');
    m.present(ID, true);
    m.present(null, true);
    expect(m.busy).toBe(false);
    expect(MADE.every((n) => print(n).visible)).toBe(true);
    near(was, pose());
  });

  it('left, picked up or put away in the middle of any of it, they end up where they belong', () => {
    for (const from of ['hover', 'gallery', 'landing'] as const)
      for (const end of ['stop', 'gathered', 'reset'] as const) {
        const { group, print, pose, spread } = room(), was = pose(), wide = spread(), m = new ToyMotions(new Map([['toy-prints', group]]));
        m.hot(ID);
        run(m, 100);
        if (from !== 'hover') {
          m.present(ID);
          m.prints.lift('beach');
        }
        run(m, 100);
        if (from === 'landing') m.present(null);
        run(m, 100);
        m[end](ID);
        m.present(null);
        m.hot(null);
        run(m, 1500);
        expect(m.busy, `${from} ${end}`).toBe(false);
        if (end === 'gathered' && from !== 'landing') m.rested(ID); // (put down again)
        if (end === 'gathered') {
          run(m, 600);
          m.rested(ID);
          run(m, 600);
        }
        expect(MADE.every((n) => print(n).visible), `${from} ${end}`).toBe(true);
        expect(spread(), `${from} ${end}`).toBeCloseTo(wide, 6);
        near(was, pose());
      }
  });

  it('up against something they stay a stack, also after their gallery closes', () => {
    const { m, spread } = room(), wide = spread();
    m.stack(true);
    m.rested(false);
    m.present(ID);
    run(m, 300);
    m.present(null);
    run(m, 1500);
    expect(spread()).toBeLessThan(wide * 0.11);
    m.rested(true);
    run(m, 600);
    expect(spread()).toBeCloseTo(wide, 6);
  });
});

describe('the photo prints in the flat house', () => {
  const make = (reduced = false) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
    const seen: string[] = [];
    return { f: new PrintFrames((_, s) => void seen.push(s)), seen };
  };
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('out of the box as a stack, which fans out on the rug', () => {
    const { f, seen } = make();
    f.gather('controller');
    f.settled('controller');
    f.gather(ID);
    vi.advanceTimersByTime(1500);
    expect(seen).toEqual(['stack']);
    f.settled(ID);
    vi.advanceTimersByTime(500);
    expect(seen).toEqual(['stack', 'fan_1', 'fan_2', 'rest']);
  });

  it('hover: the top two slide past each other once', () => {
    const { f, seen } = make();
    f.hot(ID);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual(['shuffle_1', 'shuffle_2', 'shuffle_1', 'rest']);
  });

  it('click: a stack while the gallery is open; closed, it fans out once the photos have landed', () => {
    const { f, seen } = make();
    f.hot(ID);
    vi.advanceTimersByTime(100);
    f.present(ID);
    f.hot(null);
    vi.advanceTimersByTime(2000);
    expect(seen.at(-1)).toBe('stack');
    f.present(null);
    f.hot(ID); // the focus comes back to it
    vi.advanceTimersByTime(FLIGHT_MS - 10);
    expect(seen.at(-1)).toBe('stack');
    vi.advanceTimersByTime(600);
    expect(seen.slice(-3)).toEqual(['fan_1', 'fan_2', 'rest']);
    f.present(ID);
    f.reset();
    vi.advanceTimersByTime(2000);
    expect(seen.at(-1)).toBe('rest');
  });

  it('reduced motion: nothing moves', () => {
    const { f, seen } = make(true);
    f.gather(ID);
    f.settled(ID);
    f.hot(ID);
    f.present(ID);
    f.present(null);
    vi.advanceTimersByTime(2000);
    expect(seen).toEqual([]);
  });

  it('the gallery has the photos in the order the prints are stacked, the top one first', () => {
    const glb = readFileSync('public/art/room3d/toy-prints.glb');
    const { nodes } = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()) as { nodes: { name?: string; translation?: number[] }[] };
    const stack = nodes.filter((n) => n.name?.startsWith(`${ID}__print_`)).sort((a, b) => b.translation![1]! - a.translation![1]!).map((n) => n.name!.split('__print_')[1]);
    expect(photoAllowlist.map((f) => PRINT[photoId(f)] ?? photoId(f))).toEqual(stack);
  });

  it('its frames are rendered, for both moods and both artboards, and every print has its place in the picture', () => {
    for (const layout of [desktop, phone] as unknown as { layers: Record<string, Record<string, object>> }[])
      for (const [mood, layers] of Object.entries(layout.layers)) for (const s of ['rest', 'stack', 'fan_1', 'fan_2', 'shuffle_1', 'shuffle_2']) expect(layers[`photo_prints__${s}`], `${mood} ${s}`).toBeDefined();
    for (const board of [quads.desktop, (quads as unknown as Record<string, typeof quads.desktop>).phone!])
      for (const pose of [board.rest, board.stack]) {
        expect(Object.keys(pose).sort()).toEqual([...MADE].sort());
        for (const q of Object.values(pose)) expect(q.every((v) => v > 0 && v < 1) && q.length === 8).toBe(true);
      }
  });
});

describe('a photo in the air', () => {
  it('faces the visitor flat where it rests, and is nearer on one side while it turns', () => {
    expect(facing(100, 50, 40, 20, 0, 0)).toEqual([80, 40, 120, 40, 120, 60, 80, 60]);
    const q = facing(100, 50, 40, 20, 0, 0.7), left = q[7]! - q[1]!, right = q[5]! - q[3]!;
    expect(right).toBeGreaterThan(20);
    expect(left).toBeLessThan(20);
    expect(q[2]! - q[0]!).toBeLessThan(40);
  });
});

describe('the pen that writes the stories', () => {
  const texts = ['A title', 'One, two. Three four five six!'];
  it('writes every word once, in order, and lifts between sentences', () => {
    const { words, ms } = pace(texts, () => 0.5);
    expect(words.map((w) => texts[w.text]!.slice(w.from, w.to))).toEqual(['A', 'title', 'One,', 'two.', 'Three', 'four', 'five', 'six!']);
    words.slice(1).forEach((w, i) => expect(w.at).toBeGreaterThan(words[i]!.at + words[i]!.ms));
    const gap = (i: number) => words[i + 1]!.at - words[i]!.at - words[i]!.ms;
    expect(gap(3)).toBeGreaterThan(gap(2)); // a full stop, longer than a comma
    expect(gap(2)).toBeGreaterThan(gap(5));
    expect(ms).toBe(words.at(-1)!.at + words.at(-1)!.ms);
  });
  it('gives each sentence its own pace, and never keeps anyone waiting', () => {
    const story = photos.map((p) => [p.title, p.story]).sort((a, b) => b[1]!.length - a[1]!.length)[0]!;
    const times = Array.from({ length: 50 }, () => pace(story).ms);
    expect(new Set(times.map(Math.round)).size).toBeGreaterThan(20);
    expect(Math.max(...times)).toBeLessThan(10000);
    expect(pace(story, () => 0.999).ms).toBeLessThan(12000);
  });
});

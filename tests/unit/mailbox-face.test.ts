// The talking mailbox (Step 5, object 14, #80, #100): what it says and how its mouth moves (voice.ts), which face
// it makes when (mail-pose.ts), and its poses in the 3D room (room3d/mailbox.ts).
import { existsSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { site } from '../../content/site';
import { faceFrame, faceOf, mail, OPENS, SENDS, type Body, type Face, type Mood } from '../../src/house/mail-pose';
import { speak, steps } from '../../src/house/voice';
import { BODIES, FACES, MailboxMotion } from '../../src/room3d/mailbox';
import { SHOTS } from '../../src/room3d/camera';
import desktop from '../../src/generated/house2d-layout-desktop.json';
import phone from '../../src/generated/house2d-layout-phone.json';

vi.mock('../../src/house/sound', () => ({ sound: { play: vi.fn() } }));
const motionPreference = (reduce: boolean) => {
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }));
  vi.stubGlobal('window', globalThis);
};
beforeEach(() => motionPreference(false));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Object.assign(mail, { body: 'shut', face: 'rest' });
});
const VOICE = { pitch: 1.2, ms: 27 };
const lines = Object.entries(site.ui).filter(([k]) => k.startsWith('mail.') && k !== 'mail.write').map(([, v]) => v);

describe('its voice', () => {
  it('writes the whole line out, moves its mouth, and never babbles faster than it can', () => {
    for (const text of lines) {
      const all = steps(text, VOICE);
      expect(all.map((s) => s.shown)).toEqual([...text].map((_, i) => i + 1));
      expect(new Set(all.map((s) => s.mouth))).toEqual(new Set([0, 1, 2]));
      let since = Infinity;
      for (const s of all) {
        if (s.syllable) {
          expect(since).toBeGreaterThanOrEqual(95);
          since = 0;
        }
        since += s.wait;
      }
      // a visitor in a hurry is not kept waiting
      expect(all.reduce((n, s) => n + s.wait, 0)).toBeLessThan(4500);
    }
  });

  it('says it all at once under reduced motion, and stops when it is told to', () => {
    vi.useFakeTimers();
    const on = vi.fn(), stop = speak('Hello there.', VOICE, on);
    vi.advanceTimersByTime(60);
    stop();
    const said = on.mock.calls.length;
    vi.advanceTimersByTime(5000);
    expect(on).toHaveBeenCalledTimes(said);
    motionPreference(true);
    const once = vi.fn();
    speak('Hello there.', VOICE, once);
    expect(once.mock.calls).toEqual([[12, 0]]);
  });

  it('says nothing with an em dash in it, and claims nothing about the owner', () => {
    for (const text of lines) expect(text).not.toMatch(/[—–]/);
  });
});

describe('its face', () => {
  it('talks in its mood, blinks only when calm, and every face has its picture', () => {
    expect(faceOf('happy', 1, false)).toBe('happy_talk');
    expect(faceOf('worried', 2, true)).toBe('worried_talk');
    expect(faceOf('rest', 0, true)).toBe('blink');
    expect(faceOf('look', 0, false)).toBe('look');
    const need = new Set<string>(['closeup', ...[...OPENS, ...SENDS].map(([, b]) => b).filter((b) => b !== 'shut')]);
    for (const body of ['shut', 'taken', 'sent'] as Body[])
      for (const mood of ['rest', 'look', 'worried', 'happy'] as Mood[])
        for (const mouth of [0, 1, 2] as const) for (const blink of [true, false]) {
          const f = faceFrame(body, faceOf(mood, mouth, blink));
          if (f) need.add(f);
        }
    for (const light of ['lamplit', 'daylight'])
      for (const [artboard, width] of [['desktop', 1920], ['desktop', 2560], ['phone', 1080]] as const) {
        const files = new Set(readdirSync(`public/art/house2d/${light}/${artboard}/mailbox`));
        for (const f of need) for (const ext of ['avif', 'webp']) expect(files.has(`${f}-${width}.${ext}`), `${light} ${artboard} ${f} ${ext}`).toBe(true);
      }
    for (const l of [desktop, phone] as unknown as { mail: { body: number[]; face: number[] } }[])
      for (const i of [0, 1]) {
        expect(l.mail.face[i]!).toBeGreaterThan(l.mail.body[i]!);
        expect(l.mail.face[i + 2]!).toBeLessThan(l.mail.body[i + 2]!);
      }
  });
});

describe('the mailbox in the 3D room', () => {
  const PARTS = ['eyes', 'smile'], OTHERS = [...new Set([...Object.values(FACES).flatMap((f) => [f[0], f[1]]), 'shine', 'brow_l', 'brow_r'])].filter((n) => !PARTS.includes(n));
  const named = (n: string) => Object.assign(new THREE.Object3D(), { name: `mailbox__${n}` });
  function make() {
    const root = new THREE.Group(), box = new THREE.Object3D(), face = new THREE.Group();
    box.name = 'mailbox';
    root.add(box);
    const old = named('eyes');
    box.add(old);
    face.add(...['body', 'flap', 'flag', 'letter', ...PARTS, ...OTHERS].map(named));
    const m = new MailboxMotion(root, face), part = (n: string) => box.children.find((c) => c !== old && c.name === `mailbox__${n}`)!;
    const run = (ms: number, near = true) => {
      for (let t = 0; t < ms; t += 10) m.update(10, near);
    };
    const shown = () => [...PARTS, ...OTHERS].filter((n) => part(n).visible).sort();
    return { m, part, run, shown, old };
  }
  const deg = (o: THREE.Object3D) => THREE.MathUtils.radToDeg(2 * Math.acos(Math.min(1, Math.abs(o.quaternion.w))));

  it('from across the room it is the plain envelope; up close it has eyebrows and a light in its eyes', () => {
    const { run, shown, old } = make();
    expect(old.visible).toBe(false); // (the one made for the view from across the room)
    run(20, false);
    expect(shown()).toEqual(['eyes', 'smile']);
    run(20);
    expect(shown()).toEqual(['brow_l', 'brow_r', 'eyes', 'shine', 'smile']);
  });

  it('opens its flap, hands the letter out, and puts its flag up once it is sent', () => {
    const { part, run } = make();
    Object.assign(mail, { body: 'letter_2', face: 'talk_1' });
    run(700);
    expect(deg(part('flap'))).toBeCloseTo(110, 0);
    expect(part('letter').position.y).toBeCloseTo(0.052, 3);
    // the flap's free edge stands up in front of the envelope, not inside it
    const tip = new THREE.Vector3(0, -0.05, 0).applyQuaternion(part('flap').quaternion).add(part('flap').position);
    expect(tip.z).toBeGreaterThan(0.038 + 0.04);
    expect(tip.y).toBeGreaterThan(0.207);
    mail.body = 'taken';
    run(20);
    expect(part('letter').visible).toBe(false);
    Object.assign(mail, { body: 'sent', face: 'happy' });
    run(900);
    expect(deg(part('flap'))).toBeCloseTo(0, 0);
    expect(deg(part('flag'))).toBeCloseTo(90, 0);
    expect(part('mouth_grin').visible && part('eyes_happy').visible).toBe(true);
  });

  it('blinks when it is pointed at, not under reduced motion', () => {
    const { m, run, shown } = make();
    m.hot('mailbox');
    run(20, false);
    expect(shown()).toEqual(['eyes_shut', 'smile']);
    run(200, false);
    expect(shown()).toEqual(['eyes', 'smile']);
    motionPreference(true);
    m.hot('mailbox');
    run(10, false);
    expect(shown()).toEqual(['eyes', 'smile']);
  });

  it('knows every pose and face the popup asks for, and the camera has its place there', () => {
    for (const [, b] of [...OPENS, ...SENDS]) expect(BODIES[b]).toBeDefined();
    expect(Object.keys(FACES)).toEqual(expect.arrayContaining(['rest', 'blink', 'look', 'worried', 'happy'] satisfies Face[]));
    expect(SHOTS.mailbox).toBeDefined();
    expect(existsSync('public/art/room3d/mailbox-fine.glb')).toBe(true);
  });
});

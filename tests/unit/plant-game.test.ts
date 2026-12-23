// The laptop's plant game (#97): its rules, its best time, and that every word, picture and sound it uses exists.
import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { site } from '../../content/site';
import { ASKS, BEST_KEY, DROOP_MS, FACES, HAPPY, HEALTH, METHODS, SCORES, SCORES_KEY, TREAT_MS, faceAt, give, happiness, keepScore, lookOf, newRound, readScores, seconds } from '../../src/house/plant-game';
import { HOUSE_UI_KEYS } from '../../src/house/data';
import sounds from '../../src/generated/sound-map.json';

afterEach(() => vi.unstubAllGlobals());

describe('a round of the plant game', () => {
  it('asks for five different things out of the seven, and not always the same five', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const { asks } = newRound(0);
      expect(asks).toHaveLength(ASKS);
      expect(new Set(asks).size).toBe(ASKS);
      asks.forEach((m) => seen.add(m));
    }
    expect([...seen].sort()).toEqual([...METHODS].sort());
  });

  it('grows a stage for the right thing, and the time to the last one is the score', () => {
    let r = newRound(1000), now = 1000;
    r.asks.forEach((m, i) => {
      now += 900;
      const [next, how] = give(r, m, now);
      expect(how).toBe('right');
      expect(next.grown).toBe(i + 1);
      r = next;
    });
    expect(r.ms).toBe(4500);
    expect(give(r, 'milk', now + 5000)).toEqual([r, 'early']); // in bloom: nothing more to give
  });

  it('droops for a second at the wrong thing, keeps its stage, and hears nothing until it is over', () => {
    const r = newRound(0);
    const wrong = METHODS.find((m) => m !== r.asks[0])!;
    const [sad, how] = give(r, wrong, 100);
    expect([how, sad.grown]).toEqual(['wrong', 0]);
    expect(give(sad, r.asks[0]!, 100 + DROOP_MS - 1)[1]).toBe('early');
    expect(give(sad, r.asks[0]!, 100 + DROOP_MS)[1]).toBe('right');
  });

  it('a double press gives one thing, not two', () => {
    const r = newRound(0);
    const [one] = give(r, r.asks[0]!, 500);
    expect(give(one, r.asks[0]!, 560)).toEqual([one, 'early']);
    expect(give(one, r.asks[1]!, 500 + TREAT_MS)[1]).toBe('right');
  });
});

describe('its health and happiness', () => {
  it('go up with the right thing and down with the wrong one, never out of 0 to 100', () => {
    let r = newRound(0);
    const wrong = METHODS.find((m) => m !== r.asks[0])!;
    const [fed] = give(r, r.asks[0]!, 0);
    expect([fed.health, fed.happy]).toEqual([HEALTH.start + HEALTH.right, HAPPY.start + HAPPY.right]);
    for (let i = 0; i < 12; i++) [r] = give(r, wrong, i * DROOP_MS);
    expect([r.health, r.happy]).toEqual([HEALTH.least, 0]);
    expect(r.ms).toBeNull(); // (sulking, not over)
  });

  it('its happiness runs down while it waits, and full bloom fills both for good', () => {
    let r = newRound(0);
    expect(happiness(r, 2000)).toBe(HAPPY.start + 2 * HAPPY.perSecond);
    expect(happiness(r, 1e6)).toBe(0);
    r.asks.forEach((m, i) => ([r] = give(r, m, (i + 1) * 900)));
    expect([r.health, happiness(r, 1e6)]).toEqual([100, 100]);
  });
});

describe('the best times', () => {
  it('are the five best, the best first, and survive a closed or spoiled storage', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) });
    expect(readScores()).toEqual([]);
    kept.set(BEST_KEY, '9500'); // the one time an earlier version kept is still a best time
    expect(readScores()).toEqual([9500]);
    expect(keepScore(9000)).toEqual([[9000, 9500], 0]);
    expect(keepScore(8123.4)[1]).toBe(0);
    expect(keepScore(9100)).toEqual([[8123, 9000, 9100, 9500], 2]);
    expect(keepScore(12000)[1]).toBe(4);
    expect(keepScore(30000)).toEqual([[8123, 9000, 9100, 9500, 12000], -1]); // not one of the best
    expect(keepScore(8000)[0]).toHaveLength(SCORES);
    expect(readScores()).toEqual([8000, 8123, 9000, 9100, 9500]);
    kept.set(SCORES_KEY, 'soon');
    expect(readScores()).toEqual([]);
    kept.set(SCORES_KEY, '["a", 7000, null, -4]');
    expect(readScores()).toEqual([7000]);
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('closed'); }, setItem: () => { throw new Error('closed'); } });
    expect(readScores()).toEqual([]);
    expect(keepScore(5000)).toEqual([[5000], 0]);
    expect(seconds(8123)).toBe('8.1');
  });
});

describe('what the game shows and plays', () => {
  it('has its words in the content file, and hands them to the house', () => {
    const ui = site.ui as Record<string, string>;
    for (const m of METHODS) for (const k of ['word', 'do', 'thing', 'aside', 'thanks']) expect(ui[`plant.${k}.${m}`], `${k} ${m}`).toBeTruthy();
    for (const m of METHODS) expect(ui[`plant.do.${m}`]!.toLowerCase()).toContain(ui[`plant.word.${m}`]!.toLowerCase()); // the name read out holds the word shown
    const missing = Object.keys(ui).filter((k) => k.startsWith('plant.') && !(HOUSE_UI_KEYS as readonly string[]).includes(k));
    expect(missing).toEqual([]);
  });

  it('has every picture and sound', () => {
    for (const n of [...METHODS, 'meadow', 'pot', 'wear_scarf', 'wear_sunglasses', ...Array.from({ length: ASKS + 1 }, (_, i) => `plant_${i}`)])
      for (const ext of ['avif', 'webp']) expect(existsSync(`public/art/game/${n}.${ext}`), `${n}.${ext}`).toBe(true);
    for (const n of ['cover_field', 'cover_plant', 'cover_things']) expect(existsSync(`public/art/game/${n}.webp`), n).toBe(true); // (all lossless, a few KB)
    const known = { ...sounds.sprite, ...sounds.files };
    for (const s of ['flask-blup', 'paper-rustle', 'plastic-clack', 'yarn-thump', 'plant-song', 'plant-joke', 'plant-grow', 'plant-droop', 'plant-bloom']) expect(known).toHaveProperty(s);
  });
});

describe('its face (owner, 2026-12-23)', () => {
  const calm = { bloomed: false, mood: 'wants' as const, happy: 60, spinning: false, blink: false };
  it('answers to what it gets first, then to how it feels', () => {
    expect(lookOf(calm)).toBe('ask');
    expect(lookOf({ ...calm, blink: true })).toBe('blink');
    expect(lookOf({ ...calm, spinning: true })).toBe('ooh');
    expect(lookOf({ ...calm, spinning: true, happy: HAPPY.sulks - 1 })).toBe('sad');
    expect(lookOf({ ...calm, mood: 'wrong', happy: 0 })).toBe('yuck');
    expect(lookOf({ ...calm, mood: 'right', happy: 0 })).toBe('happy');
    expect(lookOf({ ...calm, bloomed: true })).toBe('wow');
  });
  it('has a picture for every face it can make, at every stage', () => {
    for (let stage = 0; stage <= ASKS; stage++)
      for (const mood of ['wants', 'right', 'wrong'] as const) for (const happy of [0, 90]) for (const spinning of [true, false]) for (const blink of [true, false])
        expect(FACES[faceAt(stage)]).toContain(lookOf({ bloomed: stage === ASKS, mood, happy, spinning, blink }));
    for (const [at, looks] of Object.entries(FACES)) for (const l of looks) for (const ext of ['avif', 'webp']) expect(existsSync(`public/art/game/face_${at}_${l}.${ext}`), `${at} ${l}`).toBe(true);
  });
});

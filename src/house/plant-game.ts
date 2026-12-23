// Planty Foods, the laptop's plant game (#97, owner 2026-12-22): the rules. The plant asks for five of the seven
// odd things, one at a time, in a new order every round. The right one grows it a stage; a wrong one makes it
// droop for a second. The time to full bloom is the score. It has a health and a happiness bar: both answer to
// what it is given, and its happiness also runs down while it waits. Neither ends the round. Pure: PlantGame.tsx draws it.
export const METHODS = ['milk', 'song', 'coffee', 'story', 'sunglasses', 'joke', 'scarf'] as const;
export type Method = (typeof METHODS)[number];
export const ASKS = 5; // stages from sprout to full bloom
export const DROOP_MS = 1000;
export const TREAT_MS = 620; // the right thing tips over the plant before it asks for the next
export const SCORES_KEY = 'pf:plant-scores', SCORES = 5;
export const BEST_KEY = 'pf:plant-best'; // the one best time it kept before 2026-12-23: still read, never written
export const SPIN_MS = 460; // what it wants spins by, like a fruit machine, before it lands
export const HEALTH = { start: 40, right: 12, wrong: -10, least: 10 };
export const HAPPY = { start: 60, right: 30, wrong: -30, perSecond: -5, sulks: 25 };

export type Round = {
  asks: Method[];
  /** how many it has been given: also its stage */
  grown: number;
  start: number;
  /** nothing counts until then (it is drooping, or enjoying what it got) */
  until: number;
  /** the time to full bloom, once it is there */
  ms: number | null;
  /** 0 to 100: its health, and how happy it was at `at` */
  health: number;
  happy: number;
  at: number;
};

export function newRound(now: number, random: () => number = Math.random): Round {
  const all: Method[] = [...METHODS];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return { asks: all.slice(0, ASKS), grown: 0, start: now, until: now, ms: null, health: HEALTH.start, happy: HAPPY.start, at: now };
}

const clamp = (v: number, least = 0) => Math.max(least, Math.min(100, v));
/** How happy it is now, 0 to 100: a little less with every second it waits. In bloom it stays happy. */
export const happiness = (r: Round, now: number) => (r.ms !== null ? r.happy : clamp(r.happy + (HAPPY.perSecond * Math.max(0, now - r.at)) / 1000));

/** Give it something. 'early': it is still busy with the last one, so nothing happens. */
export function give(r: Round, what: Method, now: number): [Round, 'right' | 'wrong' | 'early'] {
  if (r.ms !== null || now < r.until) return [r, 'early'];
  const happy = happiness(r, now);
  if (r.asks[r.grown] !== what) return [{ ...r, until: now + DROOP_MS, health: clamp(r.health + HEALTH.wrong, HEALTH.least), happy: clamp(happy + HAPPY.wrong), at: now }, 'wrong'];
  const grown = r.grown + 1, bloom = grown === ASKS;
  return [{ ...r, grown, until: now + TREAT_MS, ms: bloom ? now - r.start : null, health: bloom ? 100 : clamp(r.health + HEALTH.right), happy: bloom ? 100 : clamp(happy + HAPPY.right), at: now }, 'right'];
}

// Its face (owner, 2026-12-23): on the pot while it grows, on the flower once it has one (art/scripts/build_plant_game.py)
export type Look = 'ask' | 'blink' | 'ooh' | 'happy' | 'yuck' | 'sad' | 'wow';
const GROWING: Look[] = ['ask', 'blink', 'ooh', 'happy', 'yuck', 'sad'];
export const FACES: Record<string, Look[]> = { pot: GROWING, '4': GROWING, '5': ['happy', 'wow'] };
/** Where its face is at a stage. */
export const faceAt = (stage: number) => (stage >= 4 ? String(stage) : 'pot');
/** The face it makes: what it just got comes first, then how it feels, then what it is up to. */
export function lookOf(o: { bloomed: boolean; mood: 'wants' | 'right' | 'wrong'; happy: number; spinning: boolean; blink: boolean }): Look {
  if (o.bloomed) return o.blink ? 'happy' : 'wow';
  if (o.mood !== 'wants') return o.mood === 'right' ? 'happy' : 'yuck';
  if (o.happy < HAPPY.sulks) return 'sad';
  return o.spinning ? 'ooh' : o.blink ? 'blink' : 'ask';
}

export const seconds = (ms: number) => (ms / 1000).toFixed(1);

/** The best times on this device, ms, the best first (none: no bloom yet, or storage is closed). */
export function readScores(): number[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(SCORES_KEY) ?? 'null') ?? [Number(localStorage.getItem(BEST_KEY))];
    return Array.isArray(kept) ? kept.filter((n): n is number => Number.isFinite(n) && n > 0).sort((a, b) => a - b).slice(0, SCORES) : [];
  } catch {
    return [];
  }
}

/** Puts `ms` among them: them all, and its place (0 is the best; -1: not one of the best). */
export function keepScore(ms: number): [number[], number] {
  const was = readScores(), mine = Math.round(ms), at = was.filter((n) => n <= mine).length;
  if (at >= SCORES) return [was, -1];
  const all = [...was.slice(0, at), mine, ...was.slice(at)].slice(0, SCORES);
  try {
    localStorage.setItem(SCORES_KEY, JSON.stringify(all));
  } catch {
    /* private mode: they last as long as the popup */
  }
  return [all, at];
}

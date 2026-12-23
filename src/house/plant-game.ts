// Planty Foods, the laptop's plant game (#97, owner 2026-12-22): the rules. The plant asks for five of the seven
// odd things, one at a time, in a new order every round. The right one grows it a stage; a wrong one makes it
// droop for a second. The time to full bloom is the score. It has a health and a happiness bar: both answer to
// what it is given, and its happiness also runs down while it waits. Neither ends the round. Pure: PlantGame.tsx draws it.
export const METHODS = ['milk', 'song', 'coffee', 'story', 'sunglasses', 'joke', 'scarf'] as const;
export type Method = (typeof METHODS)[number];
export const ASKS = 5; // stages from sprout to full bloom
export const DROOP_MS = 1000;
export const TREAT_MS = 620; // the right thing tips over the plant before it asks for the next
export const BEST_KEY = 'pf:plant-best';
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

export const seconds = (ms: number) => (ms / 1000).toFixed(1);

/** The best time on this device, ms (null: none yet, or storage is closed). */
export function readBest(): number | null {
  try {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

/** Keeps `ms` if it beats the best; true if it does. */
export function keepBest(ms: number): boolean {
  const best = readBest();
  if (best !== null && best <= ms) return false;
  try {
    localStorage.setItem(BEST_KEY, String(Math.round(ms)));
  } catch {
    /* private mode: no best time is kept */
  }
  return true;
}

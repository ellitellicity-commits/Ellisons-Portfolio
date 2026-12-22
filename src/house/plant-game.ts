// The plant game's rules (#97, owner 2026-12-22): the plant asks for five of the seven odd things, one at a
// time, in a new order every round. The right one grows it a stage; a wrong one makes it droop for a second.
// The time to full bloom is the score. Pure: PlantGame.tsx draws it.
export const METHODS = ['milk', 'song', 'coffee', 'story', 'sunglasses', 'joke', 'scarf'] as const;
export type Method = (typeof METHODS)[number];
export const ASKS = 5; // stages from sprout to full bloom
export const DROOP_MS = 1000;
export const TREAT_MS = 620; // the right thing tips over the plant before it asks for the next
export const BEST_KEY = 'pf:plant-best';

export type Round = {
  asks: Method[];
  /** how many it has been given: also its stage */
  grown: number;
  start: number;
  /** nothing counts until then (it is drooping, or enjoying what it got) */
  until: number;
  /** the time to full bloom, once it is there */
  ms: number | null;
};

export function newRound(now: number, random: () => number = Math.random): Round {
  const all: Method[] = [...METHODS];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return { asks: all.slice(0, ASKS), grown: 0, start: now, until: now, ms: null };
}

/** Give it something. 'early': it is still busy with the last one, so nothing happens. */
export function give(r: Round, what: Method, now: number): [Round, 'right' | 'wrong' | 'early'] {
  if (r.ms !== null || now < r.until) return [r, 'early'];
  if (r.asks[r.grown] !== what) return [{ ...r, until: now + DROOP_MS }, 'wrong'];
  const grown = r.grown + 1;
  return [{ ...r, grown, until: now + TREAT_MS, ms: grown === ASKS ? now - r.start : null }, 'right'];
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

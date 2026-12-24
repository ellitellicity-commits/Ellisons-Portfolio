// PomodoroCritter's critter, on its block (owner, 2026-12-23: "it should actually be on the block, and it should SLIP off the
// block, while trying to come back onto it and sleep again"). It naps on the slope with its feet against the tomato timer.
// The timer rings: it jumps, slides down over the timer and off the low end, hangs there by its paws, scrambles up again
// (and slips back once), is proud of itself, yawns and sleeps. Later it nods off the slope by itself, now and then.
// Pictures from Blender, each made on the block with the shadow it throws there (render_block_frames.py --critter), moved
// along the slope here. Plain functions of the time, so the flat house's block and the 3D room's (block-show.ts) tip with it.

export const CRITTER = ['sleep', 'yawn', 'jolt', 'glow', 'slide_0', 'slide_1', 'hang_0', 'hang_1', 'climb_0', 'climb_1'] as const;
export type Critter = (typeof CRITTER)[number];
/** A picture's side, and where its top left corner is, in the block's picture (its side: 1). As render_block_frames.py prints. */
export const BOX = 368 / 800;
const at = (x: number, y: number): [number, number] => [(x - 240) / 800, (y - 240) / 800];
export const HOME: Record<Critter, [number, number]> = {
  sleep: at(526, 294), yawn: at(526, 287), jolt: at(498, 248), glow: at(528, 282), slide_0: at(269, 529), slide_1: at(269, 529),
  hang_0: at(162, 757), hang_1: at(162, 757), climb_0: at(267, 528), climb_1: at(267, 528),
};
/** 1 m down the slope, and 1 m off it, in block pictures; how far down each was made. */
const DOWN = [-4.409, 4.158] as const, OFF = [-4.409, -4.158] as const;
const MADE: Partial<Record<Critter, [down: number, off: number]>> = { sleep: [0.029, 0.015], yawn: [0.028, 0.016], jolt: [0.027, 0.026], glow: [0.027, 0.0165], slide_0: [0.1, 0.016], slide_1: [0.1, 0.016], climb_0: [0.1, 0.0165], climb_1: [0.1, 0.0165] };
/** The block's low corner, which it hangs from: from the middle of its picture there (block pictures). */
export const FROM_CORNER = [-0.076, 0.112] as const;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** ms into a round: it slides, is over the edge, pulls itself up, is on the slope, slips back, goes on, is there, yawns, sleeps. */
const SLIDES = 420, OVER = 980, PULLS = 2050, UP = 2300, BACK = 3050, ON = 3300, THERE = 4250, YAWNS = 5050, SLEEPS = 5900;
export const EVERY_MS = 16000, NODS_AT = 7000;
/** When its rounds begin: `rings` is when the timer rings (null: it does not, in this visit's later looks). None begins after `stop`. */
export type Rounds = { rings: number | null; stop: number | null };
function round(u: number, { rings, stop }: Rounds): { v: number; rung: boolean } | null {
  const first = rings ?? NODS_AT, n = Math.floor((u - first) / EVERY_MS), begins = first + n * EVERY_MS, v = u - begins;
  if (!(n >= 0) || v >= SLEEPS || (stop !== null && begins >= stop)) return null;
  return { v, rung: n === 0 && rings !== null };
}

/** What is heard of it, ms into a round: a held scream as it goes, and its way up again (scripts/synth-critter.py). */
const CRIES = [[SLIDES - 40, 'critter-wail'], [PULLS, 'critter-climb']] as const;
/** What it cries out between two moments. */
export function cries(was: number, u: number, rounds: Rounds): string[] {
  const v = round(u, rounds)?.v;
  return v === undefined ? [] : CRIES.filter(([at]) => v >= at && v - (u - was) < at).map(([, name]) => name);
}

/** Its picture, how far that is moved (block pictures), turned (degrees) and squashed; `on`: where its middle is on the slope, m
 *  down it and off it (null: it hangs), for the 3D room, whose block is seen a little from the side. */
export type CritterLook = { pose: Critter; x: number; y: number; turn: number; tall: number; on: [down: number, off: number] | null };
const look = (pose: Critter, down?: number, off = 0, turn = 0, tall = 1): CritterLook => {
  const made = MADE[pose], d = down === undefined || !made ? 0 : down - made[0];
  return { pose, x: d * DOWN[0] + off * OFF[0], y: d * DOWN[1] + off * OFF[1], turn, tall, on: made ? [made[0] + d, made[1] + off] : null };
};
/** `u`: ms since the block was up; Infinity: it sleeps, still (reduced motion). */
export function critterAt(u: number, rounds: Rounds): CritterLook {
  if (u === Infinity) return look('sleep');
  const r = round(u, rounds);
  if (!r) return look('sleep', undefined, 0, 1.2 * Math.sin(u / 900), 1 + 0.018 * Math.sin(u / 620));
  const { v, rung } = r, bump = (d: number) => 0.005 * smooth((d - 0.04) / 0.012) * smooth((0.092 - d) / 0.012); // the timer it goes over
  if (v < SLIDES) {
    if (!rung) return look('sleep', 0.029 + 0.006 * smooth(v / SLIDES), 0, -26 * smooth(v / SLIDES)); // it nods, and tips
    return look('jolt', 0.027 + 0.004 * (v / SLIDES), 0.012 * Math.sin((Math.PI * v) / SLIDES) - 0.008 * smooth((v - 300) / 120), 5 * Math.sin(v / 26), 1);
  }
  if (v < OVER) {
    const d = mix(0.032, 0.122, clamp((v - SLIDES) / (OVER - SLIDES)) ** 1.8);
    return look(Math.floor(v / 95) % 2 ? 'slide_1' : 'slide_0', d, bump(d), 4 * Math.sin(v / 40));
  }
  if (v < PULLS) {
    const w = v - OVER, sway = Math.exp(-w / 700);
    return { ...look(w < 190 || Math.floor(w / 165) % 2 ? 'hang_1' : 'hang_0'), y: 0.03 * Math.sin(Math.min(1, w / 220) * Math.PI), turn: 13 * sway * Math.cos(w / 135), tall: 1 + 0.05 * Math.sin(Math.min(1, w / 260) * Math.PI) };
  }
  if (v < UP) return { ...look('hang_0'), y: -0.085 * smooth((v - PULLS) / (UP - PULLS)), x: 0.02 * smooth((v - PULLS) / (UP - PULLS)), turn: 8 * smooth((v - PULLS) / (UP - PULLS)) };
  if (v < THERE) {
    // paw over paw: it goes on in little pulls
    const pull = (k: number, n: number) => { const s = k * n, f = Math.floor(s); return (f + smooth((s - f) * 1.6)) / n; };
    const d = v < BACK ? mix(0.114, 0.066, pull((v - UP) / (BACK - UP), 4)) : v < ON ? mix(0.066, 0.098, ((v - BACK) / (ON - BACK)) ** 1.5) : mix(0.098, 0.03, pull((v - ON) / (THERE - ON), 5));
    if (v >= BACK && v < ON) return look('slide_0', d, bump(d), 6 * Math.sin(v / 30));
    return look(Math.floor((v - (v < BACK ? UP : ON)) / 188) % 2 ? 'climb_1' : 'climb_0', d, bump(d), 3 * Math.sin(v / 60));
  }
  if (v < YAWNS) return look('glow', undefined, 0.012 * Math.max(0, Math.sin(((v - THERE) / 400) * Math.PI)) * (v < THERE + 400 ? 1 : 0.4), 3 * Math.sin(v / 90));
  return look('yawn', undefined, 0, 4 * smooth((v - YAWNS) / 500), 1 + 0.05 * Math.sin(clamp((v - YAWNS) / (SLEEPS - YAWNS)) * Math.PI));
}
/** How far the block tips to its low end under it, degrees. */
export function tips(u: number, rounds: Rounds): number {
  const v = u === Infinity ? -1 : round(u, rounds)?.v ?? -1;
  if (v < OVER) return 0;
  const w = v - OVER;
  return 5 * smooth(w / 160) * (1 + 0.35 * Math.exp(-w / 260) * Math.sin(w / 70)) * (1 - smooth((v - PULLS) / 420));
}

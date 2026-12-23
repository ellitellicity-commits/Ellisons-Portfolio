// The building blocks' intros (#100; owner, 2026-12-22: "a cool and fun intro depending on each of the objects (projects)
// themes"): what the block does and what flies around it, as plain functions of the time since it came up, so the flat
// house (pictures: render_block_frames.py), the 3D room (the real block: src/room3d/block-show.ts) and the props over both
// (BlockPopup.tsx; render_block_intros.py) all keep to the same moment. The words are on their page from the start.
import { FLY_MS } from './flask-pose';

export type BlockId = 'block_golazo26' | 'block_vault' | 'block_floodnet-jamaica' | 'block_pomodorocritter';
export const BLOCKS_SHOWN: BlockId[] = ['block_golazo26', 'block_vault', 'block_floodnet-jamaica', 'block_pomodorocritter'];
export const isBlock = (id: string | null | undefined): id is BlockId => BLOCKS_SHOWN.includes(id as BlockId);

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
const out = (x: number) => 1 - (1 - clamp(x)) ** 3;
/** A bump that dies away: 0 at first, swinging `n` times. */
const settle = (t: number, ms: number, n: number) => (t <= 0 || t >= ms ? 0 : Math.sin((t / ms) * Math.PI * 2 * n) * (1 - t / ms) ** 2);

/** The block whose popup is open, and when its intro began (null: over, or already seen in this visit). */
export const block: { id: BlockId | null; began: number | null } = { id: null, began: null };
export const LASTS: Record<BlockId, number> = { block_golazo26: 2700, block_vault: 3000, 'block_floodnet-jamaica': 3600, block_pomodorocritter: 3400 };
/** ms since it was up; Infinity once the intro is over. */
export const since = (now: number) => (block.began === null ? Infinity : now - block.began >= FLY_MS + LASTS[block.id!] ? Infinity : now - block.began - FLY_MS);

/** Its parts at `t`: the ball's and the vault dial's turns (degrees), the door (degrees open), how far the tide has run
 *  (radians) and how high it goes (0 .. 1), the tomato dial (degrees wound); and the whole of it: hop (m), lean and nod
 *  (degrees). */
export type BlockPose = { ball: number; dial: number; door: number; tide: number; swell: number; wound: number; hop: number; lean: number; nod: number };
export const DOOR_OPEN = 112;
const HIT = 520, OPENS_AT = 950, RINGS = 1560;
export function blockPose(id: BlockId, t: number, clock = 0): BlockPose {
  const p: BlockPose = { ball: 0, dial: 0, door: 0, tide: clock / 420, swell: 0, wound: 0, hop: 0, lean: 0, nod: 0 };
  if (id === 'block_golazo26') {
    // the ball thumps it: it is knocked back and rocks upright again
    p.nod = -15 * settle(t - HIT, 900, 1.5);
    p.hop = 0.012 * Math.max(0, settle(t - HIT, 700, 1.5));
    p.ball = 360 * out((t - HIT) / 1500);
  } else if (id === 'block_vault') {
    p.dial = t < 480 ? 300 * smooth(t / 480) : 300 - 210 * smooth((t - 520) / 360);
    p.door = DOOR_OPEN * (t === Infinity ? 1 : smooth((t - OPENS_AT) / 430) + 0.09 * settle(t - OPENS_AT - 430, 500, 1.5));
    p.nod = 3 * settle(t - OPENS_AT, 600, 1.5);
  } else if (id === 'block_floodnet-jamaica') {
    p.swell = t === Infinity ? 0.35 : 0.35 + 0.65 * smooth(t / 700) * (1 - smooth((t - 2600) / 900));
    const afloat = t === Infinity ? 0 : smooth((t - 500) / 700) * (1 - smooth((t - 2500) / 700));
    p.hop = 0.012 * afloat * (1 + Math.sin(t / 260));
    p.lean = 5 * afloat * Math.sin(t / 380);
  } else {
    // wound all the way, it ticks back a step at a time, then rings
    p.wound = t === Infinity ? 0 : t < 0 ? 60 : 60 - 10 * Math.min(6, Math.floor(t / 250));
    const ring = t - RINGS;
    p.lean = ring > 0 && ring < 520 ? 3.2 * Math.sin(ring / 11) * (1 - ring / 520) : 0;
    p.hop = 0.016 * Math.max(0, settle(ring, 620, 1.5));
  }
  return p;
}

/** The flat house's rendered picture nearest to that pose. */
export const FRAMES: Record<BlockId, string[]> = {
  block_golazo26: ['rest'], block_vault: ['rest', 'dial_1', 'dial_2', 'door_1', 'door_2', 'door_3'],
  'block_floodnet-jamaica': ['rest', 'tide_1', 'tide_2', 'tide_3', 'tide_4', 'tide_5'], block_pomodorocritter: ['rest', 'wound_1', 'wound_2', 'wound_3'],
};
export function blockFrame(id: BlockId, p: BlockPose): string {
  if (id === 'block_vault') {
    if (p.door > 4) return p.door > 92 ? 'door_3' : p.door > 48 ? 'door_2' : 'door_1';
    return ['rest', 'dial_1', 'dial_2'][Math.round(p.dial / 30) % 3]!;
  }
  if (id === 'block_floodnet-jamaica') return p.swell < 0.05 ? 'rest' : `tide_${(Math.floor((p.tide / (Math.PI * 2)) * 5) % 5) + 1}`;
  if (id === 'block_pomodorocritter') return p.wound > 45 ? 'wound_3' : p.wound > 25 ? 'wound_2' : p.wound > 5 ? 'wound_1' : 'rest';
  return 'rest';
}

// ---------------------------------------------------------------- where it is held
/** Its picture is a square VIEW metres wide, its middle in the middle (render_block_frames.py, VIEW). */
export const VIEW: Record<BlockId, number> = { block_golazo26: 0.16, block_vault: 0.215, 'block_floodnet-jamaica': 0.26, block_pomodorocritter: 0.165 };
/** The part of the picture that all its frames but the first are (left, top, right, bottom; render_block_frames.py, PART). */
export const PART: Partial<Record<BlockId, [number, number, number, number]>> = { block_vault: [0.15, 0.44, 0.46, 0.74], block_pomodorocritter: [0.35, 0.36, 0.63, 0.66] };
export type Square = { x: number; y: number; side: number };
export function heldBlock(vw: number, vh: number): Square {
  const tall = vw / vh <= 0.8, side = tall ? Math.min(vh * 0.33, vw * 0.84) : Math.min(vh * 0.74, vw * 0.42);
  return { x: tall ? vw / 2 : vw * 0.25, y: tall ? 92 + side * 0.56 : vh * 0.55, side };
}

// ---------------------------------------------------------------- what flies around it
export type Look = { x: number; y: number; size?: number; turn?: number; show?: number; src?: string };
export type Prop = { key: string; src: string; /** px */ w: number; behind?: boolean; at: (t: number) => Look | null };
export type Cue = [ms: number, sound: string];
const rnd = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const fall = (t: number, vx: number, vy: number, g: number) => ({ dx: vx * t, dy: vy * t + (g * t * t) / 2 });

export function props(id: BlockId, vw: number, vh: number): { props: Prop[]; cues: Cue[] } {
  const c = heldBlock(vw, vh), s = c.side;
  if (id === 'block_golazo26') {
    // kicked in from the corner, spinning; it thumps the G and flies on over the page
    const from = { x: Math.min(vw + s * 0.3, c.x + s * 2), y: vh + s * 0.3 }, hit = { x: c.x + s * 0.04, y: c.y + s * 0.1 };
    const ball: Prop = { key: 'ball', src: 'ball_1', w: s * 0.42, at: (t) => {
      if (t < 0 || t > 1500) return null;
      const src = `ball_${(Math.floor(t / 70) % 4) + 1}`;
      if (t < HIT) {
        const k = t / HIT, u = 1 - k, bend = { x: c.x + s * 1.1, y: c.y - s * 0.75 };
        return { x: u * u * from.x + 2 * u * k * bend.x + k * k * hit.x, y: u * u * from.y + 2 * u * k * bend.y + k * k * hit.y, size: 1.9 - 0.9 * k, turn: -k * 200, src };
      }
      const f = fall((t - HIT) / 1000, -s * 0.9, -s * 2.4, s * 6.4);
      return { x: hit.x + f.dx, y: hit.y + f.dy, size: 1, turn: -200 - (t - HIT) * 0.5, src };
    } };
    const confetti = Array.from({ length: 34 }, (_, i): Prop => ({ key: `c${i}`, src: `confetti_${(i % 3) + 1}`, w: s * (0.035 + 0.025 * rnd(i)), at: (t) => {
      const u = (t - HIT - 40 - 120 * rnd(i + 50)) / 1000;
      if (u < 0 || u > 2.1) return null;
      const a = -Math.PI / 2 + (rnd(i + 9) - 0.5) * 2.6, v = s * (1.1 + 1.3 * rnd(i + 20)), drag = 1 - Math.exp(-2.2 * u);
      return { x: c.x + (Math.cos(a) * v * drag) / 2.2 + Math.sin(u * 5 + i) * s * 0.025, y: c.y - s * 0.12 + (Math.sin(a) * v * drag) / 2.2 + s * 0.42 * u * u, turn: u * 420 * (rnd(i + 3) - 0.5) * 2, show: Math.min(1, (2.1 - u) / 0.3), size: 0.55 + 0.45 * Math.abs(Math.cos(u * 7 + i)) };
    } }));
    return { props: [...confetti, ball], cues: [[60, 'sail-fwip'], [HIT, 'wood-thud'], [HIT + 40, 'plant-bloom'], [HIT + 120, 'pile-clatter']] };
  }
  if (id === 'block_vault') {
    // the coins tumble out of the open door, over the edge of its page
    const mouth = { x: c.x - s * 0.18, y: c.y + s * 0.07 };
    const coins = Array.from({ length: 16 }, (_, i): Prop => ({ key: `k${i}`, src: 'coin_1', w: s * (0.085 + 0.02 * rnd(i)), at: (t) => {
      const u = (t - 1230 - i * 62) / 1000;
      if (u < 0 || u > 1.35) return null;
      const f = fall(u, s * (rnd(i + 4) - 0.42) * 1.5, -s * (0.9 + 0.75 * rnd(i + 8)), s * 4.4);
      return { x: mouth.x + f.dx, y: mouth.y + f.dy, size: Math.min(1, 0.4 + u * 4), turn: (rnd(i + 2) - 0.5) * 260 * u, src: `coin_${(Math.floor(u * 13 + i) % 4) + 1}`, show: 1 };
    } }));
    return { props: coins, cues: [[0, 'nameplate-tick'], [120, 'nameplate-tick'], [240, 'nameplate-tick'], [360, 'nameplate-tick'], [560, 'nameplate-tick'], [720, 'nameplate-tick'], [880, 'controller-click'], [OPENS_AT, 'mailbox-creak-open'], [1260, 'trophy-tink'], [1480, 'trophy-tink'], [1720, 'trophy-tink'], [2010, 'trophy-tink']] };
  }
  if (id === 'block_floodnet-jamaica') {
    // rain; the sea comes up over the foot of the window; the satellite passes and sees it; the sea goes down again
    const W = Math.max(vw, 900), rows = [1, 2, 3].map((n): Prop[] => [0, 1].map((half): Prop => ({ key: `s${n}${half}`, src: `sea_${n}`, w: W * 1.01, behind: n === 1, at: (t) => {
      if (t < 200 || t > 3500) return null;
      const up = smooth((t - 200 - n * 90) / 1000) * (1 - smooth((t - 2500 + n * 60) / 900)), h = W * 0.25;
      const slide = (((t * (0.03 + 0.022 * n) * (n % 2 ? 1 : -1)) % W) + W) % W;
      return { x: slide + (half - 0.5) * W, y: vh + h * 0.5 - up * h * (0.98 - 0.2 * (n - 1)) + Math.sin(t / 300 + n) * 5 };
    } }))).flat();
    const rain = Array.from({ length: 40 }, (_, i): Prop => ({ key: `r${i}`, src: 'drop', w: 7 + 8 * rnd(i), behind: i % 2 === 0, at: (t) => {
      const u = (t - 1500 * rnd(i + 30)) / 620;
      return u < 0 || u > 1 || t > 2300 ? null : { x: vw * rnd(i + 11) - u * 24, y: -40 + u * (vh + 60), turn: 5, show: 0.85 };
    } }));
    const sat: Prop = { key: 'sat', src: 'satellite', w: s * 0.42, at: (t) => {
      const u = (t - 600) / 2300;
      return u < 0 || u > 1 ? null : { x: -s * 0.3 + u * (vw + s * 0.6), y: Math.max(118, c.y - s * 0.62) - Math.sin(u * Math.PI) * 34, turn: -10 + 22 * u };
    } };
    return { props: [...rain, sat, ...rows], cues: [[0, 'flask-blup'], [160, 'flask-blup'], [330, 'flask-blup'], [420, 'sail-fwip'], [900, 'plastic-clack'], [1300, 'flask-blup'], [2500, 'sail-fwip']] };
  }
  // the critter dozes on top of its timer; it rings: awake; then it glows
  const seat = { x: c.x + s * 0.25, y: c.y - s * 0.4 };
  const critter: Prop = { key: 'critter', src: 'critter_sleepy', w: s * 0.44, at: (t) => {
    const ring = t - RINGS, mood = ring < 0 ? 'sleepy' : ring < 620 ? 'awake' : 'glowing';
    if (t === Infinity) return { ...seat, src: 'critter_glowing' };
    const hop = ring < 0 ? 0 : s * 0.2 * Math.max(0, Math.sin((ring / 420) * Math.PI)) * (ring < 420 ? 1 : ring < 840 ? 0.45 : 0);
    return { x: seat.x, y: seat.y - hop + (ring < 0 ? Math.sin(t / 420) * s * 0.006 : 0), turn: ring < 0 ? 5 + 2 * Math.sin(t / 420) : 0, size: 0.6 + 0.4 * out((t + 300) / 300), show: clamp((t + 300) / 160), src: `critter_${mood}` };
  } };
  const stars = Array.from({ length: 12 }, (_, i): Prop => ({ key: `s${i}`, src: 'star', w: s * (0.06 + 0.035 * rnd(i)), behind: i % 3 === 0, at: (t) => {
    const u = (t - RINGS - 560 - 30 * i) / 1000;
    if (u < 0 || u > 1.05) return null;
    const a = (i / 12) * Math.PI * 2 + 0.3, far = s * (0.3 + 0.34 * out(u / 0.7));
    return { x: seat.x + Math.cos(a) * far * 1.1, y: seat.y + Math.sin(a) * far * 0.85, turn: u * 160 * (i % 2 ? 1 : -1), size: Math.min(1, u * 6), show: Math.min(1, (1.05 - u) / 0.3) };
  } }));
  return { props: [critter, ...stars], cues: [...Array.from({ length: 6 }, (_, i): Cue => [250 * (i + 1), 'nameplate-tick']), [RINGS, 'mailbox-tap'], [RINGS + 110, 'mailbox-tap'], [RINGS + 220, 'mailbox-tap'], [RINGS + 640, 'plant-bloom']] };
}

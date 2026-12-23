// A trophy held up over its plaque (#100): its place on the screen. The flat house shows rendered pictures of it
// (art/scripts/render_trophy_held.py, which has the same numbers), the 3D room holds up the real one in exactly the same
// place (src/room3d/trophy-show.ts).
import type { TROPHIES } from './objects';

export type TrophyId = (typeof TROPHIES)[number];
export const TROPHY_VIEW: [w: number, h: number] = [0.21, 0.275]; // m
export const TROPHY_BASE = 0.07; // its foot, this much of the picture up from its lower edge

/** Its picture on the screen, px: over the plaque, in the middle. */
export function heldTrophy(vw: number, vh: number) {
  const tall = vw / vh <= 0.8, top = tall ? 112 : 56, height = Math.min(vh * (tall ? 0.45 : 0.5), vw * 0.95), width = (height * TROPHY_VIEW[0]) / TROPHY_VIEW[1];
  return { left: (vw - width) / 2, top, width, height };
}

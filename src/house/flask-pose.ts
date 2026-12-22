// The flask that is talking (#100; owner, 2026-12-22: "the Flasks actually TALK"): its place on the screen and its face.
// Its popup (FlaskPopup.tsx) moves it; the flat house shows rendered pictures of it (render_flask_frames.py), the 3D
// room holds up the real one in exactly the same place (src/room3d/flask-talk.ts).
import type { Mouth } from './voice';

export type FlaskId = 'flask_paper' | 'flask_ra';
export type FlaskFace = 'rest' | 'talk_1' | 'talk_2' | 'blink' | 'happy' | 'happy_talk' | 'yawn';
export const isFlask = (id: string | null | undefined): id is FlaskId => id === 'flask_paper' || id === 'flask_ra';

/** Its face now, and whether it sleeps (it breathes slowly) or bubbles over (it bounces). */
export const flask: { face: FlaskFace; asleep: boolean; talking: boolean } = { face: 'rest', asleep: false, talking: false };

/** Which of its parts make each face (build_flask_faces.py); its own stitched smile stays under the mouths. */
export const FLASK_FACES: Record<FlaskFace, [eyes: string, mouth: string | null]> = {
  rest: ['eyes', null], talk_1: ['eyes', 'mouth_small'], talk_2: ['eyes', 'mouth_open'], blink: ['eyes_shut', null],
  happy: ['eyes_happy', 'mouth_grin'], happy_talk: ['eyes_happy', 'mouth_open'], yawn: ['eyes_shut', 'mouth_yawn'],
};

export function flaskFace({ asleep, yawning, happy, mouth, blink }: { asleep: boolean; yawning: boolean; happy: boolean; mouth: Mouth; blink: boolean }): FlaskFace {
  if (yawning) return 'yawn';
  if (asleep) return 'blink';
  if (happy) return mouth ? 'happy_talk' : 'happy';
  return mouth === 2 ? 'talk_2' : mouth ? 'talk_1' : blink ? 'blink' : 'rest';
}

// the pictures' own measures (render_flask_frames.py)
export const VIEW_M = 0.2, BASE = 0.9, ASPECT = 800 / 960;
export const FACE: [number, number, number, number] = [0.3, 0.64, 0.74, 0.85];
/** Where its neck opens, in its picture. */
export const NECK: [number, number] = [0.51, 0.09];

/** Its picture on the screen, px: at the left of its words, or over them where the window is upright. */
export function heldFlask(vw: number, vh: number) {
  const tall = vw / vh <= 0.8;
  const height = tall ? Math.min(vh * 0.34, vw * 0.8) : Math.min(vh * 0.76, vw * 0.4);
  const width = height * ASPECT;
  return { left: tall ? (vw - width) / 2 : vw * 0.25 - width / 2, top: tall ? 100 : (vh - height) / 2 + vh * 0.05, width, height };
}
export const FLY_MS = 560;

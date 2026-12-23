// Pelari, Runonrise's mascot (owner, 2026-12-23: "its own mascot, based on Runonrise's name, colour schematics and idea"): a little
// runner with one sail for a crest. A Blender render a pose (art/scripts/build_rise.py, render_rise.py).
// It runs up the sails in the hero folder's opening (SailCutscene.tsx), and sits on the folder's edge after that (owner,
// 2026-12-23: "it should look more native"): those pictures carry the shadow it throws on the folder.
import type { CSSProperties } from 'react';
import './rise.css';

export const POSES = ['run_0', 'run_1', 'run_2', 'run_3', 'leap', 'cheer', 'wave_0', 'wave_1'] as const;
export const SEATED = ['sit_0', 'sit_1', 'sit_2', 'sit_blink', 'sit_think_0', 'sit_think_1', 'sit_slip_0', 'sit_slip_1', 'sit_wave', 'sit_cheer'] as const;
export type Pose = (typeof POSES)[number];
export type Seated = (typeof SEATED)[number];
/** A picture is this many times its height, and its soles (seated: the edge it sits on) are this far up it (render_rise.py). */
const SPAN = 1.84, FOOT = 0.06, SIT_SPAN = 1.9, SEAT = 0.265;

/** `m`: its height, px, without the crest; its soles, or the edge it sits on, are at `x`, `y` of whatever holds it. */
export default function Rise({ m, x = 0, y = 0, pose }: { m: number; x?: number; y?: number; pose?: Pose | Seated }) {
  const sits = pose?.startsWith('sit'), size = m * (sits ? SIT_SPAN : SPAN), up = 1 - (sits ? SEAT : FOOT);
  return (
    <div
      className={`rise${sits ? ' is-seated' : ''}`}
      data-pose={pose ?? 'wave_0'}
      aria-hidden="true"
      style={{ left: x - size / 2, top: y - size * up, width: size, height: size, '--sole': `${up * 100}%` } as CSSProperties}
    >
      {(sits ? SEATED : POSES).map((p) => (
        <picture key={p}>
          <source type="image/avif" srcSet={`/art/house2d/rise/${p}.avif?v=${__ART_V__}`} />
          <img src={`/art/house2d/rise/${p}.webp?v=${__ART_V__}`} data-is={p} data-on={(sits && p === pose) || undefined} alt="" draggable={false} />
        </picture>
      ))}
    </div>
  );
}

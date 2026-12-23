// Pelari, Runonrise's mascot (owner, 2026-12-23: "its own mascot, based on Runonrise's name, colour schematics and idea"): a little
// runner with one sail for a crest. A Blender render a pose (art/scripts/build_rise.py, render_rise.py).
// It runs up the sails in the hero folder's opening (SailCutscene.tsx), and stands and waves beside the folder after that.
import type { CSSProperties } from 'react';
import './rise.css';

export const POSES = ['run_0', 'run_1', 'run_2', 'run_3', 'leap', 'cheer', 'wave_0', 'wave_1'] as const;
export type Pose = (typeof POSES)[number];
/** A picture is this many times its height, and its soles are this far up it (render_rise.py). */
const SPAN = 1.84, FOOT = 0.06;

/** `m`: its height, px, without the crest; its soles stand at `x`, `y` of whatever holds it. */
export default function Rise({ m, x = 0, y = 0, pose, waving, className = '' }: { m: number; x?: number; y?: number; pose?: Pose; waving?: boolean; className?: string }) {
  const size = m * SPAN;
  return (
    <div
      className={`rise${waving ? ' is-waving' : ''} ${className}`}
      data-pose={pose ?? 'wave_0'}
      aria-hidden="true"
      style={{ left: x - size / 2, top: y - size * (1 - FOOT), width: size, height: size, '--sole': `${(1 - FOOT) * 100}%` } as CSSProperties}
    >
      {(waving ? (['wave_0', 'wave_1', 'cheer'] as const) : POSES).map((p) => (
        <picture key={p}>
          <source type="image/avif" srcSet={`/art/house2d/rise/${p}.avif?v=${__ART_V__}`} />
          <img src={`/art/house2d/rise/${p}.webp?v=${__ART_V__}`} data-is={p} alt="" draggable={false} />
        </picture>
      ))}
    </div>
  );
}

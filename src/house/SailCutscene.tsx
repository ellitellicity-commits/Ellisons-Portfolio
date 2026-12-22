// The Runonrise folder's opening (DESIGN.md, "the sail cutscene"; owner and Runonrise co-founder, 2026-12-10; #100):
// the room dims, the mark's three sails sweep in one after another, full of wind, and settle into the mark's own
// arrangement in front of the folder; there the supplied file takes their place, and the folder opens.
// Once per visit, in the flat house and the 3D room alike. A click or any key skips it. Never under reduced motion.
// The sails are Blender renders (art/scripts/render_sails.py); only position, rotation, scale and opacity move here.
import { useEffect, useRef, useState } from 'react';
import { KEY } from './sails-due';
import './sails.css';

export const SAILS_MS = 1650;
const EACH_MS = 780, NEXT_MS = 210, HAND_MS = 1240; // one sail's way in, the next one's start, the hand-over
const FRAME = 1.25; // a frame is this many times the mark's height (render_sails.py)
/** Where each comes from, in mark heights from its place, and how it is turned out there. */
const FROM = [
  { x: -3.4, y: 1.1, bend: -0.9, z: -38, s: 1.9 },
  { x: -1.2, y: -2.6, bend: 0.8, z: 26, s: 2.1 },
  { x: 3.6, y: -0.8, bend: -0.7, z: 34, s: 1.9 },
];
export type Mark = { /** px, the mark's middle and its height on the folder */ x: number; y: number; h: number };

export default function SailCutscene({ at, wait = 0, onSail, onLand, onDone }: { at: Mark; /** ms until it starts */ wait?: number; onSail: () => void; onLand: () => void; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const calls = useRef({ onSail, onLand, onDone });
  calls.current = { onSail, onLand, onDone };

  useEffect(() => {
    const el = root.current!, timers: ReturnType<typeof setTimeout>[] = [], moves: Animation[] = [];
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      try {
        sessionStorage.setItem(KEY, '1');
      } catch {
        /* no storage: it plays again next time */
      }
      calls.current.onDone();
    };
    const later = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));
    const play = () => {
      if (over) return;
      setOn(true);
      el.querySelectorAll<HTMLElement>('.sail').forEach((sail, i) => {
        const f = FROM[i]!, steps = 10, frames: Keyframe[] = [];
        for (let k = 0; k <= steps; k++) {
          const t = k / steps, left = (1 - t) ** 2.2; // quick in, gentle to rest
          const arc = Math.sin(Math.PI * Math.min(1, left)) * f.bend;
          const turn = Math.sin(left * Math.PI * 1.5) * 34;
          frames.push({ opacity: Math.min(1, t * 6), transform: `translate(${(f.x * left + (Math.abs(f.y) > Math.abs(f.x) ? arc : 0)) * at.h}px, ${(f.y * left + (Math.abs(f.y) > Math.abs(f.x) ? 0 : arc)) * at.h}px) rotateY(${turn}deg) rotate(${f.z * left}deg) scale(${1 + (f.s - 1) * left})` });
        }
        moves.push(sail.animate(frames, { duration: EACH_MS, delay: i * NEXT_MS, fill: 'both' }));
        const pose = (p: number) => () => (sail.dataset.pose = String(p));
        later(i * NEXT_MS, () => calls.current.onSail());
        later(i * NEXT_MS + EACH_MS * 0.5, pose(1));
        later(i * NEXT_MS + EACH_MS * 0.86, pose(2));
      });
      later(HAND_MS, () => {
        el.dataset.landed = 'true';
        calls.current.onLand();
      });
      later(SAILS_MS, end);
    };
    // (the frames are fetched while the folder is on its way; a slow line never holds the folder up for long)
    const start = performance.now();
    const ready = Promise.all([...el.querySelectorAll('img')].map((i) => i.decode().catch(() => undefined)));
    void Promise.race([ready, new Promise((r) => setTimeout(r, wait + 900))]).then(() => later(Math.max(0, wait - (performance.now() - start)), play));
    const key = (e: KeyboardEvent) => {
      if (['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      end();
    };
    addEventListener('keydown', key, true);
    el.addEventListener('pointerdown', end);
    return () => {
      over = true;
      timers.forEach(clearTimeout);
      moves.forEach((m) => m.cancel());
      removeEventListener('keydown', key, true);
      el.removeEventListener('pointerdown', end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const size = at.h * FRAME;
  return (
    <div ref={root} className="sails" data-on={on || undefined} aria-hidden="true">
      <div className="sails-mark" style={{ left: at.x - size / 2, top: at.y - size / 2, width: size, height: size }}>
        {[1, 2, 3].map((i) => (
          <div key={i} className="sail" data-pose="0">
            {[0, 1, 2].map((p) => (
              <picture key={p}>
                <source type="image/avif" srcSet={`/art/house2d/sails/sail_${i}_${p}.avif?v=${__ART_V__}`} />
                <img src={`/art/house2d/sails/sail_${i}_${p}.webp?v=${__ART_V__}`} alt="" draggable={false} />
              </picture>
            ))}
          </div>
        ))}
        {/* at rest it is always the supplied file, as it is */}
        <img className="sails-file" src="/brand/runonrise-mark.png" alt="" draggable={false} style={{ height: at.h }} />
      </div>
    </div>
  );
}

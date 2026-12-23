// The Runonrise folder's opening (DESIGN.md, "the sail cutscene"; owner and Runonrise co-founder, 2026-12-10; #100):
// the room dims, the mark's three sails sweep in one after another, full of wind, and settle into the mark's own
// arrangement in front of the folder; there the supplied file takes their place, and the folder opens.
// Runonrise's own mascot (Rise.tsx) runs in with them on a trail of light, up the first sail's slope and from tip to tip
// as each one lands, and leaps: the file comes in the glow of that leap (owner, 2026-12-23: "more glow emphasis, and its
// own mascot").
// Once per visit, in the flat house and the 3D room alike. A click or any key skips it. Never under reduced motion.
// The sails are Blender renders (art/scripts/render_sails.py); only position, rotation, scale and opacity move here.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Rise, { type Pose } from './Rise';
import { KEY } from './sails-due';
import './sails.css';

export const SAILS_MS = 2500;
const EACH_MS = 780, NEXT_MS = 210, HAND_MS = 1700, LIGHT_MS = 2150; // one sail's way in, the next one's start, the hand-over, the room's light back
const FRAME = 1.25; // a frame is this many times the mark's height (render_sails.py)
/** Where each comes from, in mark heights from its place, and how it is turned out there. */
const FROM = [
  { x: -3.4, y: 1.1, bend: -0.9, z: -38, s: 1.9 },
  { x: -1.2, y: -2.6, bend: 0.8, z: 26, s: 2.1 },
  { x: 3.6, y: -0.8, bend: -0.7, z: 34, s: 1.9 },
];
export type Mark = { /** px, the mark's middle and its height on the folder */ x: number; y: number; h: number };

/** The runner's way, soles, in mark heights from the mark's middle: [ms, x, y, how high it arcs on the way there, pose]. The
 *  sails' own foot and tips, measured in the supplied file (632 x 744). */
const FOOT = [-0.406, 0.47], TIPS = [[0.039, -0.059], [0.227, -0.265], [0.405, -0.484]] as const;
type Step = [ms: number, x: number, y: number, arc: number, pose: Pose | 'run'];
/** `from`: where it comes in; `stand`: where it stands at the end, clear of the mark. */
const way = (from: number, stand: number): Step[] => [
  [0, from, FOOT[1]! + 0.16, 0, 'run'],
  [700, FOOT[0]!, FOOT[1]!, 0.05, 'run'],
  [1040, ...TIPS[0], 0, 'run'],
  [1250, ...TIPS[1], 0.16, 'leap'],
  [1460, ...TIPS[2], 0.16, 'leap'],
  [1530, ...TIPS[2], 0, 'run'],
  [1840, 0.42, -0.62, 0, 'cheer'],
  [2160, stand, 0.48, 0.1, 'cheer'],
  [SAILS_MS, stand, 0.48, 0, 'wave_0'],
];
const STRIDE_MS = 78, SPARKS = 20, MOTES = 14;
/** Where it is `ms` in, and its pose. */
function runner(steps: Step[], ms: number) {
  const i = Math.max(1, steps.findIndex((s) => s[0] >= ms)), [t0, x0, y0] = steps[i - 1]!, [t1, x1, y1, arc, pose] = steps[i]!;
  let t = Math.min(1, (ms - t0) / (t1 - t0));
  if (i === 6) t = 1 - (1 - t) ** 2; // the leap slows at its top, and falls faster and faster
  if (i === 7) t = t ** 1.8;
  const run = `run_${Math.floor(ms / STRIDE_MS) % 4}` as Pose;
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t - arc * 4 * t * (1 - t), pose: pose === 'run' ? run : pose };
}

export default function SailCutscene({ at, wait = 0, onSail, onLand, onDone }: { at: Mark; /** ms until it starts */ wait?: number; onSail: () => void; onLand: () => void; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const m = Math.max(64, at.h * 0.26), steps = way(-at.x / at.h - 0.4, Math.max(0.64, 0.42 + (0.5 * m) / at.h));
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
      // ---- the runner
      const him = el.querySelector<HTMLElement>('.rise')!, path: Keyframe[] = [], N = 72;
      for (let k = 0; k <= N; k++) {
        const ms = (k / N) * SAILS_MS, p = runner(steps, ms), next = runner(steps, Math.min(SAILS_MS, ms + 20));
        const lean = ms < 2160 ? Math.max(-14, Math.min(10, (next.y - p.y) * 260)) : 0;
        const squash = (ms > 1460 && ms < 1530) || (ms > 2150 && ms < 2230) ? 0.84 : 1;
        path.push({ transform: `translate(${p.x * at.h}px, ${p.y * at.h}px) rotate(${lean}deg) scale(${2 - squash}, ${squash})` });
      }
      moves.push(him.animate(path, { duration: SAILS_MS, fill: 'both' }));
      for (let ms = 0; ms < SAILS_MS; ms += STRIDE_MS / 2) later(ms, () => (him.dataset.pose = runner(steps, ms).pose));
      later(2330, () => (him.dataset.pose = 'wave_1'));
      later(LIGHT_MS, () => (el.dataset.out = 'true'));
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
      <div className="sails-halo" style={{ left: at.x - at.h * 1.9, top: at.y - at.h * 1.9, width: at.h * 3.8, height: at.h * 3.8 }} />
      <div className="sails-mark" style={{ left: at.x - size / 2, top: at.y - size / 2, width: size, height: size }}>
        {[1, 2, 3].map((i) => (
          <div key={i} className={`sail is-${i}`} data-pose="0">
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
      {/* the light it leaves behind it, and the burst at the top of its leap */}
      <div className="sails-stage" style={{ left: at.x, top: at.y }}>
        {Array.from({ length: SPARKS }, (_, k) => {
          const ms = 60 + (k / SPARKS) * 1500, p = runner(steps, ms), d = m * (0.5 + 0.35 * ((k * 7) % 5) / 4);
          return <i key={k} className="sails-spark" style={{ left: p.x * at.h, top: p.y * at.h - m * 0.4, width: d, height: d, animationDelay: `${ms}ms` }} />;
        })}
        <i className="sails-ring" style={{ left: 0.42 * at.h, top: -0.62 * at.h - m * 0.5, width: at.h * 1.5, height: at.h * 1.5 }} />
        {Array.from({ length: MOTES }, (_, k) => {
          const a = (k / MOTES) * 2 * Math.PI + (k % 2) * 0.2, r = at.h * (0.55 + 0.3 * ((k * 5) % 7) / 6);
          return <i key={k} className="sails-mote" style={{ left: 0.42 * at.h, top: -0.62 * at.h - m * 0.5, '--dx': `${Math.cos(a) * r}px`, '--dy': `${Math.sin(a) * r * 0.8}px` } as CSSProperties} />;
        })}
        <Rise m={m} />
      </div>
    </div>
  );
}

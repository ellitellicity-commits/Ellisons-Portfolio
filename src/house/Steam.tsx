// The toy engine's steam in the flat house: a puff of cotton wool every other frame of its lap, left where it came out,
// rising and thinning in held steps like the lap itself (#76, #80). In the 3D room it is the real thing (room3d/train.ts).
import { useEffect, useState } from 'react';
import type { Pt } from './quad';

type Puff = { id: number; x: number; y: number; big: number };
let next = 1;

export default function Steam({ state, path, laps, toots }: { /** the engine's frame: path_01 .. path_23, or parked */ state: string; path: Pt[]; /** frames in a lap */ laps: number; toots: number }) {
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const add = (k: number, big: number) => {
    const p = path[Math.round((k / laps) * (path.length - 1))];
    if (p) setPuffs((all) => [...all.slice(-9), { id: next++, x: p[0], y: p[1], big }]);
  };
  useEffect(() => {
    const k = Number(/^path_(\d+)$/.exec(state)?.[1]);
    // (not in the tunnel, near the end of the lap: the hill keeps it)
    if (k % 2 === 1 && k < laps * 0.72) add(k, 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  useEffect(() => {
    if (toots && !matchMedia('(prefers-reduced-motion: reduce)').matches) add(0, 1.8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toots]);
  return (
    <>
      {puffs.map((p) => (
        <img
          key={p.id}
          className="house-puff"
          src={`/art/house2d/puff_${(p.id % 3) + 1}.webp?v=${__ART_V__}`}
          alt=""
          draggable={false}
          style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, ['--big' as string]: p.big }}
          onAnimationEnd={() => setPuffs((all) => all.filter((q) => q.id !== p.id))}
        />
      ))}
    </>
  );
}

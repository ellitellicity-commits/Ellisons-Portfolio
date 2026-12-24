// The island comes as a puzzle (owner, 2026-12-24, #125): 48 jigsaw pieces fly in, some bump into each other, some land in
// the wrong place and slowly make their way to the right one. Everything is in the island's own pixels, so it fits any
// window; every bump is seen and heard at the same moment. Loaded with the TV (tv.ts), never by the plain HTML.
import { wake } from '../house/ctx';
import { store } from '../state/store';
import { BUMPS, SWAPS, W, WHOLE, home, plan, type Beat, type Key } from './puzzle-plan';

const px = (v: number) => `calc(var(--px) * ${v.toFixed(2)})`;
let moves: Animation[] = [], beats: Beat[] = [];
/** The pieces on the table, waiting. */
export function lay(loading: HTMLElement) {
  const box = loading.querySelector<HTMLElement>('.tv-puzzle')!, one = loading.querySelector('.tv-picture')!.getBoundingClientRect().width / W;
  const made = plan(innerWidth / one, innerHeight / one);
  beats = made.beats;
  const top = new Set([...BUMPS.flatMap((p) => [p.a, p.b]), ...SWAPS.flat()] as number[]);
  moves = [...box.querySelectorAll<HTMLElement>('.tv-piece')].map((el, i) => {
    const way = made.ways[i]!, [hx, hy] = home(i);
    if (top.has(i)) el.style.zIndex = '1';
    const frame = (k: Key, t: number) => ({ offset: t / WHOLE, easing: k.e ?? 'linear', transform: `translate(${px(k.x - hx)}, ${px(k.y - hy)}) rotate(${k.a.toFixed(1)}deg) scale(${k.s})` });
    const move = el.animate([{ ...frame(way[0]!, 0), easing: 'linear' }, ...way.map((k) => frame(k, k.t)), frame(way.at(-1)!, WHOLE)], { duration: WHOLE, fill: 'both' });
    move.pause();
    return move;
  });
  for (const b of beats) {
    if (b.what !== 'bump') continue;
    const el = document.createElement('i');
    el.className = 'tv-bump';
    Object.assign(el.style, { left: px(b.x), top: px(b.y), animationDelay: `${b.t}ms` });
    box.append(el);
  }
  box.classList.add('is-laid');
}
export function play() {
  for (const m of moves) m.play();
  sounds();
}

// ---------- what it sounds like: an old arcade's, made here from square waves, so there is nothing to wait for
let out: GainNode | null = null;
/** Enough: it is whole already, or the visitor has gone in. */
export const hush = () => out?.gain.setTargetAtTime(0, out.context.currentTime, 0.02);
function sounds() {
  const ctx = store.getState().muted ? null : wake(), t0 = performance.now();
  if (!ctx) return;
  const gain = (out = ctx.createGain());
  gain.gain.value = 0.7;
  gain.connect(ctx.destination);
  const off = store.subscribe((s) => s.muted && hush());
  setTimeout(() => (off(), gain.disconnect()), WHOLE + 1500);
  // (a browser takes a moment to let it play; the pieces don't wait for that)
  void Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 600))]).then(() => {
    if (ctx.state !== 'running') return;
    const zero = ctx.currentTime - (performance.now() - t0) / 1000;
    const tone = (ms: number, from: number, to: number, long: number, loud: number) => {
      const at = zero + ms / 1000;
      if (at < ctx.currentTime) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(from, at);
      o.frequency.exponentialRampToValueAtTime(to, at + long);
      g.gain.setValueAtTime(loud, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + long);
      o.connect(g).connect(gain);
      o.start(at);
      o.stop(at + long + 0.02);
    };
    tone(40, 220, 880, 0.16, 0.12); // the press itself
    let k = 0;
    const steps = [0, 2, 4, 7, 9];
    for (const b of beats) {
      if (b.what === 'bump') tone(b.t, 210, 55, 0.16, 0.3), tone(b.t, 1200, 300, 0.05, 0.1);
      else if (b.what === 'wrong') tone(b.t, 233, 220, 0.09, 0.1), tone(b.t + 120, 175, 160, 0.13, 0.1);
      else {
        const f = 392 * 2 ** ((steps[k % 5]! + 12 * Math.floor(k / 20)) / 12); // each a step up, higher as it fills
        tone(b.t, f, f, 0.05, 0.06);
        k++;
      }
    }
    [523, 659, 784, 1047].forEach((f, i) => tone(WHOLE - 200 + i * 70, f, f, i === 3 ? 0.25 : 0.08, 0.12));
    document.documentElement.dataset.puzzle = 'heard';
  });
}

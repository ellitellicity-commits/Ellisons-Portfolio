// The island comes as a puzzle (owner, 2026-12-24, #125): 38 jigsaw pieces of every size and shape fly in, some bump into each other, some land in
// the wrong place and slowly make their way to the right one. Everything is in the island's own pixels, so it fits any
// window; every bump is seen and heard at the same moment. Loaded with the TV (tv.ts), never by the plain HTML.
import { wake } from '../house/ctx';
import { store } from '../state/store';
import art from '../generated/tv-loading.json';
import { H, W, cut, type Piece } from './puzzle-cut';
import { BUMPS, SWAPS, WHOLE, middle, plan, type Beat, type Key } from './puzzle-plan';

const px = (v: number) => `calc(var(--px) * ${v.toFixed(2)})`;
let moves: Animation[] = [], beats: Beat[] = [];
/** The pieces cut out of the picture, each on a canvas of its own, one dot to a pixel: light falls on their upper left edges. */
function cutOut(day: HTMLImageElement): { pieces: Piece[]; canvases: HTMLCanvasElement[] } {
  const { of, pieces } = cut(), sheet = document.createElement('canvas');
  Object.assign(sheet, { width: W, height: H });
  const pen = sheet.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(day, 0, 0, W, H);
  const from = pen.getImageData(0, 0, W, H).data;
  const canvases = pieces.map(({ x, y, w, h }, i) => {
    const el = document.createElement('canvas'), to = new ImageData(w, h);
    Object.assign(el, { className: 'tv-piece', width: w, height: h });
    const mine = (u: number, v: number) => u >= 0 && v >= 0 && u < W && v < H && of[v * W + u] === i;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const gx = x + u, gy = y + v, k = (v * w + u) * 4;
      if (!mine(gx, gy)) continue;
      const lit = !mine(gx - 1, gy) || !mine(gx, gy - 1), dark = !mine(gx + 1, gy) || !mine(gx, gy + 1);
      for (let c = 0; c < 3; c++) to.data[k + c] = lit ? [255, 240, 208][c]! : from[(gy * W + gx) * 4 + c]! * (dark ? 0.45 : 1);
      to.data[k + 3] = 255;
    }
    el.getContext('2d')!.putImageData(to, 0, 0);
    Object.assign(el.style, { left: px(x), top: px(y), width: px(w), height: px(h) });
    return el;
  });
  return { pieces, canvases };
}
/** The pieces on the table, waiting. Without the picture there is no puzzle, and the island is simply there. */
export async function lay(loading: HTMLElement) {
  const day = new Image();
  day.src = `/art/loading/tv/day.webp?v=${art.v}`; // (the boot script has it on the way already)
  await day.decode();
  const box = loading.querySelector<HTMLElement>('.tv-puzzle')!, one = loading.querySelector('.tv-picture')!.getBoundingClientRect().width / W;
  const { pieces, canvases } = cutOut(day), made = plan(pieces, innerWidth / one, innerHeight / one);
  beats = made.beats;
  const top = new Set([...BUMPS.flatMap((p) => [p.a, p.b]), ...SWAPS.flat()]);
  box.replaceChildren(...canvases);
  moves = canvases.map((el, i) => {
    const way = made.ways[i]!, [hx, hy] = middle(pieces[i]!);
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

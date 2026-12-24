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
  ends = performance.now() + WHOLE;
  join();
}

// ---------- what it sounds like: an old arcade's, made here from square waves and noise, so there is nothing to wait for.
// In the key of the menu's music (E and A major), which follows it.
let out: GainNode | null = null, ends = 0, heard = false;
/** How long until it is whole, in ms. */
const left = () => Math.max(0, ends - performance.now());
/** Enough: the visitor has gone in, or (`ring`) had it made whole at once, which is heard as well. */
export function hush(ring = false) {
  const early = left() > 250;
  ends = 0;
  if (!out) return;
  const ctx = out.context as AudioContext;
  out.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
  out = null;
  if (ring && early && !store.getState().muted && ctx.state === 'running') tada(instrument(ctx), ctx.currentTime + 0.03);
}
type Instrument = ReturnType<typeof instrument>;
function instrument(ctx: AudioContext) {
  const gain = ctx.createGain(), even = ctx.createDynamicsCompressor(); // (many at once stay clear, not harsh)
  gain.gain.value = 0.65;
  gain.connect(even).connect(ctx.destination);
  const off = store.subscribe((s) => s.muted && gain.gain.setTargetAtTime(0, ctx.currentTime, 0.02));
  setTimeout(() => (off(), even.disconnect()), WHOLE + 2500);
  // noise in steps, as an old console makes it
  const grit = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate), d = grit.getChannelData(0);
  for (let i = 0, v = 0; i < d.length; i++) d[i] = v = i % 8 ? v : Math.random() < 0.5 ? -1 : 1;
  const voice = (src: OscillatorNode | AudioBufferSourceNode, at: number, long: number, loud: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(loud, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + long);
    src.connect(g).connect(gain);
    src.start(at);
    src.stop(at + long + 0.02);
  };
  return {
    gain,
    tone(at: number, from: number, to: number, long: number, loud: number) {
      if (at < ctx.currentTime) return; // (over before it could be heard)
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(from, at);
      o.frequency.exponentialRampToValueAtTime(to, at + long);
      voice(o, at, long, loud);
    },
    noise(at: number, rate: number, long: number, loud: number) {
      if (at < ctx.currentTime) return;
      const n = ctx.createBufferSource();
      n.buffer = grit;
      n.playbackRate.value = rate;
      voice(n, at, long, loud);
    },
  };
}
/** Two pieces crash: a crunch, a thump that a small speaker plays too, and three bits that fly off. */
function crash({ tone, noise }: Instrument, at: number, k: number) {
  noise(at, 0.9 + (k % 3) * 0.2, 0.24, 0.3);
  tone(at, 520 - (k % 3) * 60, 85, 0.2, 0.34);
  [1319, 988, 1661].forEach((f, i) => tone(at + 0.07 + i * 0.055, f * (1 + (k % 2) * 0.12), f * 0.6, 0.05, 0.09));
}
/** It is whole: the last piece clicks in, up the chord, and the chord rings. */
function tada({ tone, noise }: Instrument, at: number) {
  noise(at, 2, 0.06, 0.25);
  [440, 554.4, 659.3, 880].forEach((f, i) => tone(at + i * 0.07, f, f, 0.1, 0.2));
  [440, 659.3, 880, 1108.7].forEach((f) => tone(at + 0.28, f, f, 0.9, 0.12));
  [1760, 2217.5, 2637].forEach((f, i) => tone(at + 0.36 + i * 0.08, f, f, 0.12, 0.05));
}
/** Heard from now on, wherever it has got to: from the start if the browser lets the page play, else from the visitor's first
 *  press. False if there is nothing to join: it is heard already, or whole. */
export function join(): boolean {
  const ctx = store.getState().muted || heard || !left() ? null : wake();
  if (!ctx) return false;
  // (a browser takes a moment to let it play; the pieces don't wait for that)
  void Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 600))]).then(() => {
    if (ctx.state !== 'running' || heard || !left()) return;
    heard = true;
    const all = instrument(ctx), { tone, noise } = all, zero = ctx.currentTime - (WHOLE - left()) / 1000;
    out = all.gain;
    let homes = 0, bumps = 0;
    const steps = [0, 2, 4, 7, 9];
    for (const b of beats) {
      const at = zero + b.t / 1000;
      if (b.what === 'bump') crash(all, at, bumps++);
      else if (b.what === 'wrong') tone(at, 247, 233, 0.1, 0.16), tone(at + 0.12, 185, 165, 0.16, 0.16);
      else {
        const f = 329.6 * 2 ** ((steps[homes % 5]! + 12 * Math.floor(homes / 20)) / 12); // each a step up, higher as it fills
        noise(at, 2.5, 0.025, 0.12); // (it clicks in)
        tone(at, f, f, 0.07, 0.1);
        homes++;
      }
    }
    tada(all, zero + WHOLE / 1000);
    document.documentElement.dataset.puzzle = 'heard';
  });
  return true;
}

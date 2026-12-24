// The way out of the TV (owner, 2026-12-23, #125): the loading screen is what the TV on the bookcase shows, seen from
// so close that it fills the window. When the house is in, the camera draws back from the glass, turning as it goes, to
// where the room is always seen from. One warp does it: the TV's picture, the sharp corner of the room round it and the
// room itself all move by it, and at the end it is no warp at all. Loaded with the loading screen, never by the plain HTML.
import art from '../generated/tv-loading.json';
import { wake } from '../house/ctx';
import { store } from '../state/store';
export { hush, lay, play } from './puzzle';
import { left } from './puzzle';
import { box, cornersAt, css, landing, through, warp } from './warp';

const MS = 2100;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v: number) => Math.max(0, Math.min(1, v));

const corners = new Map<string, Promise<HTMLImageElement | null>>();
/** The corner of the room round the TV, fetched while the island shows. */
export function ready(theme: string) {
  const load = (type: string) =>
    new Promise<HTMLImageElement>((ok, no) => {
      const img = new Image();
      img.alt = '';
      img.src = `/art/loading/tv/room_${theme}.${type}?v=${art.v}`;
      img.decode().then(() => ok(img), no);
    });
  if (reduced()) return Promise.resolve(null); // (one fades into the other)
  if (!corners.has(theme)) corners.set(theme, load('avif').catch(() => load('webp')).catch(() => null));
  return corners.get(theme)!;
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Out of the TV and into the room. False if its picture isn't here (the old dissolve does it then). */
export const pullBack = (loading: HTMLElement, root: HTMLElement) => move(loading, root, document.documentElement.dataset.theme!, true);
/** From the room into the TV, the same way back. False if the room has no TV in sight, or its picture isn't here. */
export async function pushIn(loading: HTMLElement, root: HTMLElement, theme: string) {
  if (!landing(root.querySelector('.house-stage')?.getBoundingClientRect() ?? null, innerWidth, innerHeight).room) return false;
  const went = await move(loading, root, theme, false);
  tidy(loading);
  return went;
}
/** As it was before the camera moved. */
export function tidy(loading: HTMLElement) {
  loading.querySelector('.tv-room')?.remove();
  loading.querySelector('.tv-picture')?.removeAttribute('style');
}

async function move(loading: HTMLElement, root: HTMLElement, theme: string, out: boolean): Promise<boolean> {
  const img = await Promise.race([ready(theme), new Promise<null>((r) => setTimeout(() => r(null), 1200))]);
  const picture = loading.querySelector<HTMLElement>('.tv-picture');
  if (!img || !picture) return false;
  const html = document.documentElement;
  if (!out) html.dataset.loading = 'out'; // (there to be measured; it is put in its place before it is seen)
  const stageEl = root.querySelector<HTMLElement>('.house-stage');
  const w = innerWidth, h = innerHeight;
  const { stage, room } = landing(stageEl?.getBoundingClientRect() ?? null, w, h);
  const p = picture.getBoundingClientRect();
  const from = box(p.left, p.top, p.width, p.height);
  const to = art.quad.map(([x, y]) => [stage.left + x! * stage.width, stage.top + y! * stage.height] as const);
  // the corner of the room, as wide as it needs to be to stay sharp
  const [x0, y0, x1, y1] = art.region as [number, number, number, number];
  const wide = Math.min(img.naturalWidth, 1400), high = (wide * img.naturalHeight) / img.naturalWidth;
  Object.assign(img.style, { width: `${wide}px`, height: `${high}px` });
  img.className = 'tv-room';
  img.style.opacity = out ? '1' : '0';
  img.setAttribute('aria-hidden', 'true');
  loading.insertBefore(img, picture);
  const region = box(stage.left + x0 * stage.width, stage.top + y0 * stage.height, (x1 - x0) * stage.width, (y1 - y0) * stage.height);
  html.dataset.loading = room ? 'out' : 'near';

  const frame = (u: number) => {
    const now = cornersAt(u, from, to);
    const m = warp(to, now);
    const size = (now[1]![0] - now[0]![0]) / p.width;
    picture.style.transform = css(warp(box(0, 0, p.width, p.height), now));
    picture.style.opacity = String(clamp((size - 0.16) / 0.2)); // the glass, its shine and its bezel take over
    img.style.transform = css(warp(box(0, 0, wide, high), region.map((c) => through(m, c))));
    if (room && stageEl) stageEl.style.transform = u < 1 ? css(warp(box(0, 0, stage.width, stage.height), box(stage.left, stage.top, stage.width, stage.height).map((c) => through(m, c)).map(([x, y]) => [x - stage.left, y - stage.top] as const))) : '';
  };
  Object.assign(picture.style, { left: '0', top: '0', width: `${p.width}px`, height: `${p.height}px`, margin: '0' });
  frame(out ? 0 : 1);
  let hurry = 1; // a click or a key on the way: the rest goes quickly
  const faster = () => (hurry = 4);
  loading.addEventListener('pointerdown', faster);
  addEventListener('keydown', faster);
  await new Promise<void>((done) => {
    let t = 0, last = performance.now();
    const late = last + MS * 1.5;
    const step = (time: number) => {
      // a slow moment holds it still, it never jumps; a machine that is slow all along keeps to the clock instead (at two
      // frames a second it took twenty seconds)
      t += (Math.min(time > late ? Infinity : 50, Math.max(0, time - last)) * hurry) / MS;
      last = time;
      const u = ease(clamp(t));
      frame(out ? u : 1 - u);
      if (!out) img.style.opacity = String(clamp(t * 8)); // (over the room it is a sharper picture of)
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
    // no frames at all (a window left in the background), or hardly any: it lands all the same
    setTimeout(() => t < 1 && ((t = 1), frame(out ? 1 : 0), done()), MS * 3);
  });
  loading.removeEventListener('pointerdown', faster);
  removeEventListener('keydown', faster);
  if (stageEl) stageEl.style.transform = '';
  return true;
}

// ---------- its sounds (owner, 2026-12-23): arcade music while the menu is open, once it is asked for, and a fanfare on the way out
const ext = () => (new Audio().canPlayType('audio/webm; codecs="opus"') ? 'webm' : 'm4a');
const files = new Map<string, Promise<ArrayBuffer | null>>(), buffers = new Map<string, Promise<AudioBuffer | null>>();
const file = (name: string) => {
  if (!files.has(name)) files.set(name, fetch(`/audio/${name}.${ext()}`, { priority: 'high' }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
  return files.get(name)!;
};
const buffer = (name: string, ctx: AudioContext) => {
  if (!buffers.has(name)) buffers.set(name, file(name).then((b) => b && ctx.decodeAudioData(b)).catch(() => null));
  return buffers.get(name)!;
};
/** The menu's sounds before anything of the house: they were asked for after it, and on a real connection the music came ten
 *  seconds after the press (owner, 2026-12-24). */
export function early() {
  if (store.getState().muted) return;
  void file('intro-music').then(() => file('intro-powerup'));
  const ctx = wake();
  if (ctx) void buffer('intro-music', ctx); // (made ready to play as well, which takes a moment)
}
/** Whether the browser lets the page be heard without a press (most don't, before the first). */
export async function mayPlay() {
  const ctx = wake();
  for (let i = 0; ctx && ctx.state !== 'running' && i < 6; i++) await new Promise((r) => setTimeout(r, 50));
  return !ctx || ctx.state === 'running';
}

const LOOP = (32 * 4 * 60) / 145; // s: 32 bars at 145 beats a minute, exactly; what the file has after that is padding
/** Low under the puzzle, whose crashes are heard over it; up when it is whole. */
function level(gain: AudioParam, ctx: BaseAudioContext, fade = 0.08) {
  const now = ctx.currentTime, wait = left() / 1000;
  gain.cancelScheduledValues(now).setTargetAtTime(wait ? 0.4 : 0.55, now, fade);
  if (wait) gain.setTargetAtTime(0.55, now + wait + 0.5, 0.35);
}
/** The puzzle was made whole at once: so is the music. */
export const up = () => playing && level(playing.gain.gain, playing.gain.context);
let playing: { src: AudioBufferSourceNode; gain: GainNode } | null = null, wanted = false;
export function music(on: boolean) {
  wanted = on;
  const ctx = on || playing ? wake() : null;
  if (!ctx) return;
  if (!on) {
    if (ctx.state !== 'running') playing?.src.disconnect(); // (never heard: it doesn't start now to fade out)
    playing?.gain.gain.cancelScheduledValues(ctx.currentTime).setTargetAtTime(0, ctx.currentTime, 0.1);
    playing?.src.stop(ctx.currentTime + 0.7);
    playing = null;
    delete document.documentElement.dataset.music;
    return;
  }
  void buffer('intro-music', ctx).then((buf) => {
    if (!buf || !wanted || playing || store.getState().muted) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    Object.assign(src, { buffer: buf, loop: true, loopStart: 0, loopEnd: Math.min(LOOP, buf.duration) });
    gain.gain.value = 0;
    level(gain.gain, ctx, 0.4); // (it fades in, from the press on)
    src.connect(gain).connect(ctx.destination);
    src.start();
    playing = { src, gain };
    // (it says so once it can be heard)
    const heard = () => void (playing?.src === src && ctx.state === 'running' && (document.documentElement.dataset.music = 'on'));
    ctx.addEventListener('statechange', heard);
    heard();
  });
}
// a tab that is out of sight is silent
document.addEventListener('visibilitychange', () => {
  if (!playing) return;
  const { gain, context } = playing.gain;
  if (document.hidden) gain.cancelScheduledValues(context.currentTime).setTargetAtTime(0, context.currentTime, 0.1);
  else level(gain, context), wake();
});

/** As the camera leaves: it lands with it (scripts/synth-powerup.py). Muted, or not here in time: silence, never late. */
export function fanfare() {
  const ctx = store.getState().muted ? null : wake();
  if (!ctx) return;
  const by = performance.now() + 250;
  void buffer('intro-powerup', ctx).then((buf) => {
    if (!buf || performance.now() > by || store.getState().muted) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf;
    gain.gain.value = 0.8;
    src.connect(gain).connect(ctx.destination);
    src.start();
    src.onended = store.subscribe((s) => s.muted && gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03));
    document.documentElement.dataset.fanfare = 'played';
  });
}

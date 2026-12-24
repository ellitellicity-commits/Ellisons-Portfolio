// The way out of the TV (owner, 2026-12-23, #125): the loading screen is what the TV on the bookcase shows, seen from
// so close that it fills the window. When the house is in, the camera draws back from the glass, turning as it goes, to
// where the room is always seen from. One warp does it: the TV's picture, the sharp corner of the room round it and the
// room itself all move by it, and at the end it is no warp at all. Loaded with the loading screen, never by the plain HTML.
import art from '../generated/tv-loading.json';
import { wake } from '../house/ctx';
import { store } from '../state/store';
import { box, cornersAt, css, landing, through, warp } from './warp';

const MS = 2100;
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v: number) => Math.max(0, Math.min(1, v));

let corner: Promise<HTMLImageElement | null> | null = null;
/** The corner of the room round the TV, fetched while the island shows. */
export function ready(theme: string) {
  const load = (type: string) =>
    new Promise<HTMLImageElement>((ok, no) => {
      const img = new Image();
      img.alt = '';
      img.src = `/art/loading/tv/room_${theme}.${type}?v=${art.v}`;
      img.decode().then(() => ok(img), no);
    });
  corner ??= load('avif').catch(() => load('webp')).catch(() => null);
}

/** Out of the TV and into the room. False if its picture isn't here (the old dissolve does it then). */
export async function pullBack(loading: HTMLElement, root: HTMLElement, onRoom: () => void): Promise<boolean> {
  const img = await Promise.race([corner, new Promise<null>((r) => setTimeout(() => r(null), 1200))]);
  const picture = loading.querySelector<HTMLElement>('.tv-picture');
  if (!img || !picture) return false;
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
  img.setAttribute('aria-hidden', 'true');
  loading.insertBefore(img, picture);
  const region = box(stage.left + x0 * stage.width, stage.top + y0 * stage.height, (x1 - x0) * stage.width, (y1 - y0) * stage.height);
  const html = document.documentElement;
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
  frame(0);
  let hurry = 1; // a click or a key on the way: the rest goes quickly
  const faster = () => (hurry = 4);
  loading.addEventListener('pointerdown', faster);
  addEventListener('keydown', faster);
  let sounded = false;
  await new Promise<void>((done) => {
    let t = 0, last = performance.now();
    const late = last + MS * 1.5;
    const step = (time: number) => {
      // a slow moment holds it still, it never jumps; a machine that is slow all along keeps to the clock instead (at two
      // frames a second it took twenty seconds)
      t += (Math.min(time > late ? Infinity : 50, Math.max(0, time - last)) * hurry) / MS;
      last = time;
      frame(ease(clamp(t)));
      if (!sounded && t > 0.42) {
        sounded = true;
        onRoom();
      }
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
    // no frames at all (a window left in the background), or hardly any: it lands all the same
    setTimeout(() => t < 1 && ((t = 1), frame(1), done()), MS * 3);
  });
  loading.removeEventListener('pointerdown', faster);
  removeEventListener('keydown', faster);
  if (stageEl) stageEl.style.transform = '';
  return true;
}

// ---------- the harp (owner: "more of a harp playing once it is done loading, just that") ----------
let harp: Promise<AudioBuffer | null> | null = null;
/** "Sound on" was pressed: the harp is fetched, and plays when the room appears. */
export function tune() {
  const ctx = wake();
  if (!ctx) return;
  const ext = new Audio().canPlayType('audio/webm; codecs="opus"') ? 'webm' : 'm4a';
  harp ??= fetch(`/audio/harp-welcome.${ext}`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then((b) => ctx.decodeAudioData(b))
    .catch(() => null);
}
/** As the room appears. Not here yet, or muted: silence, never late. */
export function playHarp() {
  const ctx = harp && !store.getState().muted ? wake() : null;
  if (!ctx) return;
  const by = performance.now() + 250;
  void harp!.then((buf) => {
    if (!buf || performance.now() > by || store.getState().muted) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf;
    src.connect(gain).connect(ctx.destination);
    src.start();
    const off = store.subscribe((s) => s.muted && gain.gain.setTargetAtTime(0, ctx.currentTime, 0.03));
    src.onended = off;
    document.documentElement.dataset.harp = 'played';
  });
}

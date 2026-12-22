// The photos' flight (Step 5, #80 and #94; DESIGN.md, Photo prints): in both views a copy of the photo,
// white border and all, lifts off its print's paper as it is seen on the rug, turns to face the visitor
// and comes to rest in the gallery; and drops back onto the stack the same way. Two can be in the air at
// once: one going down while the next comes up. Only the copies move; the photo itself shows once it is
// there. Never under reduced motion (photo-stories.ts).
import printQuads from '../generated/print-quads.json';
import { quadMatrix, type Pt } from './quad';
import { FLIGHT_MS } from './tidy';

/** Four corners on the screen (px), clockwise from the photo's top left: x, y, x, y ... */
type Quad = readonly number[];
/** The prints as they lie on the rug: where the flat house's picture is on the screen, or the 3D room's
 *  own prints, wherever they were thrown (it knows them by their names in Blender). */
export type Rug = { stage: DOMRect; artboard: 'desktop' | 'phone'; live?: () => Record<string, number[]> };

export const LIFT_MS = 560; // up is a little slower than down: it is the moment to look at
const EYE = 1400; // px: how far the eye is from the screen, for a photo turning in the air
const SWING = 0.75; // radians a photo is turned away at the rug's end of a shuffle
const SOFT = 7; // px: as blurred as the room (house.css), where it leaves or joins it
const WAIT_MS = 250; // for the picture to arrive, at most
/** The photos' files, named as their prints are in Blender. */
export const PRINT: Record<string, string> = { 'on-the-beach': 'beach', 'bramhacks-2025': 'bram-hacks-2025' };

const flying = new Set<() => void>();
/** Ends the flights still in the air, as if they had landed. */
export const land = () => [...flying].forEach((end) => end());

/** The print a photo of the gallery is of, by its name in Blender. */
export const printOf = (photo: HTMLElement) => {
  const file = /\/photos\/(.+)-\d+\.\w+$/.exec(photo.querySelector('img')?.getAttribute('src') ?? '')?.[1] ?? '';
  return PRINT[file] ?? file;
};

function onRug(rug: Rug, pose: 'rest' | 'stack', name: string): Quad | undefined {
  if (rug.live) return rug.live()[name];
  const { left, top, width, height } = rug.stage;
  return (printQuads as Record<string, Record<string, Record<string, Quad>>>)[rug.artboard]?.[pose]?.[name]?.map((v, i) => (i % 2 ? top + v * height : left + v * width));
}

/** A flat card of w x h px whose middle is at cx, cy, leaning `lean` and turned `swing` about its upright, both radians, as the eye sees it. */
export function facing(cx: number, cy: number, w: number, h: number, lean: number, swing: number): number[] {
  return [[-w, -h], [w, -h], [w, h], [-w, h]].flatMap(([a, b]) => {
    const [dx, dy] = [a! / 2, b! / 2];
    const x = dx * Math.cos(lean) - dy * Math.sin(lean), y = dx * Math.sin(lean) + dy * Math.cos(lean);
    const near = EYE / (EYE - x * Math.sin(swing));
    return [cx + x * Math.cos(swing) * near, cy + y * near];
  });
}

/** How far a photo leans where it rests (its `rotate` in degrees, set by photo-stories.ts). */
const leanOf = (el: HTMLElement) => (Number(el.dataset.lean ?? 0) * Math.PI) / 180;

/**
 * Lifts a photo off the rug to its place in the gallery, or drops it back onto the stack.
 * @param dir 1 or -1: it is one of a shuffle, turning that way; 0: the gallery opens or closes on it
 * @param off called as it leaves (its copy is on the screen now), `done` when it is there
 */
export function fly(way: 'up' | 'down', photo: HTMLElement, rug: Rug, dir: -1 | 0 | 1, done: () => void, off?: () => void) {
  const frame = photo.querySelector<HTMLElement>('picture')!, shown = photo.querySelector('img')!, name = printOf(photo);
  const start = onRug(rug, way === 'up' && !dir ? 'rest' : 'stack', name);
  const w = frame.offsetWidth, h = frame.offsetHeight;
  if (!start || !w) {
    off?.();
    return done(); // (a photo with no print of its own: no flight)
  }
  const middle = () => {
    const r = frame.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2] as const; // (it leans about its middle: that stays)
  };
  const lean = leanOf(photo), was = middle(), ms = way === 'up' ? LIFT_MS : FLIGHT_MS;
  const layer = document.createElement('div');
  layer.className = 'photo-flight';
  layer.setAttribute('aria-hidden', 'true');
  layer.style.zIndex = way === 'up' ? '711' : '710';
  const card = document.createElement('div');
  [card.style.width, card.style.height] = [`${w}px`, `${h}px`];
  const img = shown.cloneNode() as HTMLImageElement;
  img.src = shown.currentSrc || img.src; // the one it shows, already here
  img.alt = '';
  img.loading = 'eager';
  card.append(img);
  layer.append(card);
  let t0 = 0, raf = 0, over = false;
  /** k: 0 on the rug, 1 in the gallery */
  const draw = (k: number) => {
    const [cx, cy] = way === 'up' ? middle() : was;
    const there = facing(cx, cy, w, h, lean, (dir || 0.4) * SWING * (1 - k) * (way === 'up' ? 1 : -1));
    const here = (way === 'up' ? start : (onRug(rug, 'stack', name) ?? start));
    const rise = innerHeight * 0.05 * Math.sin(Math.PI * k);
    const q = here.map((v, c) => v + (there[c]! - v) * k - (c % 2 ? rise : 0));
    card.style.transform = quadMatrix(w, h, [0, 2, 4, 6].map((c) => [q[c]!, q[c + 1]!] as Pt) as unknown as [Pt, Pt, Pt, Pt]);
    // in a shuffle the room is out of focus, and the photo comes out of the blur and goes back into it
    card.style.filter = dir ? `blur(${(SOFT * (1 - k) ** 2).toFixed(2)}px)` : '';
    if (way === 'down') card.style.opacity = String(Math.min(1, k / 0.18)); // it becomes its print
  };
  const end = () => {
    if (over) return;
    over = true;
    flying.delete(end);
    cancelAnimationFrame(raf);
    layer.remove();
    done();
  };
  flying.add(end);
  const step = (now: number) => {
    if (over) return;
    t0 ||= now;
    const x = (now - t0) / ms;
    if (x >= 1) return end();
    // up: off quickly, settling slowly; down: as something let go
    const k = way === 'up' ? 1 - (1 - x) ** 3 : 1 - x * x * (3 - 2 * x);
    draw(k);
    raf = requestAnimationFrame(step);
  };
  const go = () => {
    if (over) return;
    draw(way === 'up' ? 0 : 1);
    document.body.append(layer);
    off?.();
    raf = requestAnimationFrame(step);
  };
  if (way === 'down') return go(); // at once: the gallery is gone by the next frame
  void Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, WAIT_MS))]).then(go);
}

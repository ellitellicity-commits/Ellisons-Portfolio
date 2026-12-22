// The photos' flight (Step 5, object 5, #80; DESIGN.md, Photo prints: "the prints fly up from where they
// lie into their places in the gallery", and slide back into a neat stack when it closes). In both views:
// a copy of each photo, white border and all, goes from its print's paper as it is seen on the rug to its
// place in the gallery's pile, or back. Only the copies move; the pile itself shows once they are there.
// Never under reduced motion (photo-pile.ts).
import printQuads from '../generated/print-quads.json';
import { quadMatrix, type Pt } from './quad';
import { FLIGHT_MS } from './tidy';

/** Four corners on the screen (px), clockwise from the photo's top left: x, y, x, y ... */
type Quad = readonly number[];
/** The prints as they lie on the rug: where the flat house's picture is on the screen, or the 3D room's
 *  own prints, wherever they were thrown (it knows them by their names in Blender). */
export type Rug = { stage: DOMRect; artboard: 'desktop' | 'phone'; live?: () => Record<string, number[]> };

const STAGGER = 25; // ms between one photo and the next
const PAD = 10; // px: the pile's own white border (house.css)
const WAIT_MS = 250; // for the pictures to arrive, at most
/** The photos' files, named as their prints are in Blender. */
export const PRINT: Record<string, string> = { 'on-the-beach': 'beach', 'bramhacks-2025': 'bram-hacks-2025' };

let landed: (() => void) | null = null;
/** Ends a flight that is still in the air, as if it had landed. */
export const land = () => landed?.();

const printOf = (photo: HTMLElement) => {
  const file = /\/photos\/(.+)-\d+\.\w+$/.exec(photo.querySelector('img')?.getAttribute('src') ?? '')?.[1] ?? '';
  return PRINT[file] ?? file;
};

function onRug(rug: Rug, pose: 'rest' | 'stack'): Record<string, Quad> {
  if (rug.live) return rug.live();
  const { left, top, width, height } = rug.stage, all: Record<string, Quad> = {};
  for (const [name, q] of Object.entries((printQuads as Record<string, Record<string, Record<string, Quad>>>)[rug.artboard]![pose]!)) all[name] = q.map((v, i) => (i % 2 ? top + v * height : left + v * width));
  return all;
}

/** Where a photo of the pile is on the screen now: its picture and white border, without its caption. */
function inPile(photo: HTMLElement): Quad {
  const r = photo.getBoundingClientRect();
  const w = photo.offsetWidth, h = photo.offsetHeight, H = photo.querySelector('img')!.offsetHeight + 2 * PAD;
  const a = (Number(/rotate\((-?[\d.]+)deg\)/.exec(photo.style.transform)?.[1] ?? 0) * Math.PI) / 180;
  const [cx, cy] = [r.left + r.width / 2, r.top + r.height / 2]; // (turned about its middle: the middle stays)
  return [[0, 0], [w, 0], [w, H], [0, H]].flatMap(([x, y]) => {
    const [dx, dy] = [x! - w / 2, y! - h / 2];
    return [cx + dx * Math.cos(a) - dy * Math.sin(a), cy + dx * Math.sin(a) + dy * Math.cos(a)];
  });
}

/**
 * Flies the photos up from the rug into the pile, or back down onto the stack.
 * @param photos every photo of the pile, in the order the prints are made (the first on top)
 * @param depth each photo's place in the pile now, 0 on top
 */
export function fly(way: 'up' | 'down', photos: HTMLElement[], depth: number[], rug: Rug, done: () => void) {
  land();
  const names = photos.map(printOf);
  const start = onRug(rug, 'rest');
  if (!names.every((n) => start[n])) return done(); // (a photo with no print of its own: no flight)
  const from = photos.map((p, i) => (way === 'up' ? start[names[i]!]! : inPile(p)));
  const layer = document.createElement('div');
  layer.className = 'photo-flight';
  layer.setAttribute('aria-hidden', 'true');
  const sizes = photos.map((p) => [p.offsetWidth, p.querySelector('img')!.offsetHeight + 2 * PAD] as const);
  const cards = photos.map((p, i) => {
    const card = document.createElement('div');
    [card.style.width, card.style.height] = [`${sizes[i]![0]}px`, `${sizes[i]![1]}px`];
    const img = p.querySelector('img')!.cloneNode() as HTMLImageElement;
    img.src = p.querySelector('img')!.currentSrc || img.src; // the one it shows, already here
    img.alt = '';
    img.loading = 'eager';
    card.append(img);
    layer.append(card);
    return card;
  });
  const n = photos.length, each = FLIGHT_MS - (n - 1) * STAGGER;
  let t0 = 0, frame = 0, over = false;
  const draw = (t: number) => {
    // read everything first, then write
    const goal = way === 'up' ? photos.map(inPile) : ((q) => names.map((x) => q[x]!))(onRug(rug, 'stack'));
    cards.forEach((card, i) => {
      // up: the top print first; down: the bottom one first
      const turn = way === 'up' ? i : n - 1 - i;
      const x = Math.max(0, Math.min(1, (t - turn * STAGGER) / each)), k = x * x * (3 - 2 * x);
      const air = Math.sin(Math.PI * k), side = (i - (n - 1) / 2) * 22 * air, rise = innerHeight * 0.06 * air;
      const q = from[i]!.map((v, c) => v + (goal[i]![c]! - v) * k + (c % 2 ? -rise : side));
      card.style.transform = quadMatrix(...sizes[i]!, [0, 2, 4, 6].map((c) => [q[c]!, q[c + 1]!] as Pt) as unknown as [Pt, Pt, Pt, Pt]);
      // a shuffled pile lands in the stack's own order: they change places while they are apart
      card.style.zIndex = String(n - (way === 'down' && k < 0.5 ? depth[i]! : i));
    });
  };
  const end = () => {
    if (over) return;
    over = true;
    landed = null;
    cancelAnimationFrame(frame);
    layer.remove();
    done();
  };
  landed = end;
  const step = (now: number) => {
    if (over) return;
    t0 ||= now;
    if (now - t0 >= FLIGHT_MS) return end();
    draw(now - t0);
    frame = requestAnimationFrame(step);
  };
  const go = () => {
    if (over) return;
    draw(0);
    document.body.append(layer);
    frame = requestAnimationFrame(step);
  };
  if (way === 'down') return go(); // at once: the pile is gone by the next frame
  void Promise.race([Promise.allSettled(cards.map((c) => c.querySelector('img')!.decode())), new Promise((r) => setTimeout(r, WAIT_MS))]).then(go);
}

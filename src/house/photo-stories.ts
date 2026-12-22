// The photos' gallery (owner, 2026-12-22, #94): not a panel beside the room but the photo itself, lifted
// up off the rug toward the visitor while the room goes out of focus behind it (house.css), and its story
// writing itself in beside it. One photo at a time: Next drops it back under the stack as the next one
// comes up, Previous the other way; by the buttons, the arrow keys, a swipe, or a click on the photo.
// It is the page's real Photos section, laid out for this while the house shows it, and put back as it was
// when it closes. The whole story is there from the start for assistive technology: the writing only
// hides what the pen has not reached, with the CSS highlight API, so not a letter of the page is touched
// (a browser without it shows the whole story at once). Any click, or Enter or Space, writes the rest at
// once. Reduced motion: each photo and its story simply appear. Loaded on demand.
import { fly, land, printOf, type Rug } from './photo-flight';

export type StoryStrings = { next: string; prev: string; count: string };

const LEAN = [-1.2, 1.4, -1.6, 1.1, -1.4]; // degrees (DESIGN.md: at most 2)
const PEN_MS = 13; // a letter
const BREATH_MS = 220; // between the title and the story
const UNWRITTEN = 'pf-unwritten';

/** The pictures and the handwriting, fetched as soon as the prints are pointed at, so they are here when they are to fly. */
export function warm() {
  for (const img of document.querySelectorAll<HTMLImageElement>('#photos .photo img')) img.loading = 'eager';
  void document.fonts?.load("20px 'Kalam Note'");
}

/** Writes an element's text in, letter by letter. Returns what finishes it at once; `done` is called either way. */
export function write(el: Element, done: () => void): () => void {
  const api = (globalThis as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights;
  const texts: Text[] = [];
  for (const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); w.nextNode(); ) texts.push(w.currentNode as Text);
  let raf = 0, over = false;
  const end = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    api?.delete(UNWRITTEN);
    done();
  };
  if (!api || typeof Highlight === 'undefined' || !texts.length) {
    end();
    return end;
  }
  const last = texts.at(-1)!;
  // when each text starts: the pen lifts for a moment between one and the next
  let at = 0;
  const from = texts.map((t) => ((at += t.length * PEN_MS + BREATH_MS), at - t.length * PEN_MS - BREATH_MS));
  let t0 = 0;
  const step = (now: number) => {
    if (over) return;
    t0 ||= now;
    const i = from.findLastIndex((f) => now - t0 >= f), text = texts[Math.max(0, i)]!;
    const n = Math.min(text.length, Math.floor((now - t0 - from[Math.max(0, i)]!) / PEN_MS));
    if (text === last && n >= text.length) return end();
    const rest = document.createRange();
    rest.setStart(text, n);
    rest.setEnd(last, last.length);
    api.set(UNWRITTEN, new Highlight(rest));
    raf = requestAnimationFrame(step);
  };
  step(performance.now());
  return end;
}

/**
 * @param rug the prints lying on the rug now (null: in the box): the photos come up from there, and go back
 * @param on.lift the photo that is up now, by its print's name in Blender (as it leaves the rug)
 * @param on.turn one photo makes way for the next
 */
export function stories(section: HTMLElement, s: StoryStrings, rug?: () => Rug | null, on: { lift?: (print: string) => void; turn?: () => void } = {}): () => void {
  const grid = section.querySelector<HTMLElement>('.photos');
  const photos = grid ? [...grid.querySelectorAll<HTMLElement>(':scope > .photo')] : [];
  if (!grid || !photos.length) return () => {};
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const n = photos.length;
  let now = 0;
  let finish: (() => void) | null = null; // the pen is still writing

  const controls = document.createElement('div');
  controls.className = 'photo-story-controls';
  const button = (text: string, dir: 1 | -1) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-house btn-small';
    b.textContent = text;
    b.addEventListener('click', () => turn(dir));
    return b;
  };
  const status = document.createElement('p');
  status.className = 'photo-story-count';
  status.setAttribute('aria-live', 'polite');
  controls.append(button(s.prev, -1), status, button(s.next, 1));
  grid.after(controls);
  grid.dataset.stories = '';
  photos.forEach((p, i) => (p.dataset.lean = String(still ? 0 : LEAN[i % LEAN.length])));
  for (const p of photos) {
    const img = p.querySelector('img')!;
    p.style.setProperty('--lean', `${p.dataset.lean}deg`);
    p.style.setProperty('--shape', (Number(img.getAttribute('width')) / Number(img.getAttribute('height')) || 4 / 3).toFixed(4));
  }

  /** Shows the photo that is up now: at once, or from the rug (`dir` as in photo-flight.ts). */
  const show = (dir: -1 | 0 | 1) => {
    const photo = photos[now]!;
    photos.forEach((p) => p.toggleAttribute('data-now', p === photo));
    status.textContent = s.count.replace('{n}', String(now + 1)).replace('{total}', String(n));
    section.closest('.house-panel')?.scrollTo(0, 0);
    if (still) return;
    const tell = () => {
      delete photo.dataset.flying;
      let done = false;
      const end = write(photo.querySelector('.photo-story')!, () => {
        done = true;
        finish = null;
      });
      if (!done) finish = end;
    };
    const from = rug?.();
    if (!from) return tell();
    photo.dataset.flying = ''; // it shows once its copy is there
    fly('up', photo, from, dir, tell, () => on.lift?.(printOf(photo)));
  };
  show(0);

  function turn(dir: 1 | -1) {
    finish?.();
    land(); // (a quick second press is never lost)
    finish?.();
    on.turn?.();
    const from = still ? null : rug?.();
    if (from) fly('down', photos[now]!, from, dir, () => {});
    now = (now + dir + n) % n;
    show(dir);
  }

  const key = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') turn(1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') turn(-1);
    else if ((e.key === 'Enter' || e.key === ' ') && finish && !(e.target as Element).closest('button, a')) finish();
    else return;
    e.preventDefault();
  };
  // a swipe either way; a tap or click writes the rest at once, and on the photo, once it is all there, turns to the next
  let down: [number, number] | null = null;
  const press = (e: PointerEvent) => (down = [e.clientX, e.clientY]);
  const release = (e: PointerEvent) => {
    if (!down) return;
    const dx = e.clientX - down[0], dy = e.clientY - down[1];
    down = null;
    if (e.pointerType !== 'mouse' && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) turn(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
      if (finish) finish();
      else if ((e.target as Element).closest('picture')) turn(1);
    }
  };
  section.addEventListener('keydown', key);
  grid.addEventListener('pointerdown', press);
  grid.addEventListener('pointerup', release);

  return () => {
    land();
    finish?.();
    const to = still ? null : rug?.();
    if (to) fly('down', photos[now]!, to, 0, () => {});
    section.removeEventListener('keydown', key);
    grid.removeEventListener('pointerdown', press);
    grid.removeEventListener('pointerup', release);
    for (const p of photos) {
      p.style.removeProperty('--lean');
      p.style.removeProperty('--shape');
      if (!p.getAttribute('style')) p.removeAttribute('style');
      for (const a of ['data-now', 'data-flying', 'data-lean']) p.removeAttribute(a);
    }
    delete grid.dataset.stories;
    controls.remove();
  };
}

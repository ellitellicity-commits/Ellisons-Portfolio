// The photos as a pile of prints (owner, 2026-12-12: "act as if the photos are in a pile, and I keep
// shifting photos in the popup"). Applied to the real Photos section while it sits in the house's
// panel, and undone when the panel closes: the plain page's grid is never changed. The top print shows
// its caption; the others peek out underneath. Next sends the top print to the bottom of the pile,
// Previous brings the bottom one back up: by the buttons, the arrow keys, a swipe, or a click on the
// top print. Prints lean at most 2 degrees (DESIGN.md), and lie straight under reduced motion.
// Loaded on demand, only when the photos open.

import { fly, land, type Rug } from './photo-flight';

export type PileStrings = { next: string; prev: string; count: string };

const LEAN = [-1.2, 1.8, -2, 1.4, -1.6, 2];
const NUDGE: [number, number][] = [[0, 0], [12, 8], [-14, 14], [16, 20], [-10, 26], [8, 30]];

/** The pictures, fetched as soon as the prints are pointed at, so they are here when they are to fly. */
export function warm() {
  for (const img of document.querySelectorAll<HTMLImageElement>('#photos .photo img')) img.loading = 'eager';
}

/** @param rug the prints lying on the rug now (null: in the box): the photos fly up from there, and back */
export function pile(section: HTMLElement, s: PileStrings, onShuffle?: (dir: 1 | -1) => void, rug?: () => Rug | null): () => void {
  const grid = section.querySelector<HTMLElement>('.photos');
  const prints = grid ? [...grid.querySelectorAll<HTMLElement>(':scope > .photo')] : [];
  if (!grid || prints.length < 2) return () => {};
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let order = prints.map((_, i) => i); // order[0] is on top

  const controls = document.createElement('div');
  controls.className = 'photo-pile-controls';
  const button = (text: string, go: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn btn-secondary btn-small';
    b.textContent = text;
    b.addEventListener('click', go);
    return b;
  };
  const status = document.createElement('p');
  status.className = 'photo-pile-count';
  status.setAttribute('aria-live', 'polite');
  controls.append(button(s.prev, () => shift(-1)), status, button(s.next, () => shift(1)));
  grid.after(controls);
  grid.dataset.pile = '';

  const place = (el: HTMLElement, depth: number) => {
    const [x, y] = NUDGE[Math.min(depth, NUDGE.length - 1)]!;
    const r = still ? 0 : LEAN[order[depth]! % LEAN.length]!;
    return `translate(${x}px, ${y}px) rotate(${r}deg)`;
  };
  const lay = () => {
    order.forEach((p, depth) => {
      const el = prints[p]!;
      el.style.transform = place(el, depth);
      el.style.zIndex = String(prints.length - depth);
      const top = depth === 0;
      el.toggleAttribute('data-top', top);
      el.inert = !top;
      if (top) el.removeAttribute('aria-hidden');
      else el.setAttribute('aria-hidden', 'true');
    });
    status.textContent = s.count.replace('{n}', String(order[0]! + 1)).replace('{total}', String(prints.length));
  };
  lay();
  const up = still ? null : rug?.();
  if (up) {
    grid.dataset.flying = ''; // the pile shows once its photos are there
    fly('up', prints, prints.map((_, i) => i), up, () => delete grid.dataset.flying);
  }

  function shift(dir: 1 | -1) {
    land();
    onShuffle?.(dir);
    const moving = prints[dir === 1 ? order[0]! : order[order.length - 1]!]!;
    const from = moving.style.transform;
    const zFrom = moving.style.zIndex;
    // the pile's order changes at once (so a quick second press is never lost); the print's flight
    // only shows it: out to the side, then under the pile (Next) or onto it (Previous)
    order = dir === 1 ? [...order.slice(1), order[0]!] : [order[order.length - 1]!, ...order.slice(0, -1)];
    lay();
    if (still) return;
    const out = `translate(${dir === 1 ? 70 : -70}%, -4%) rotate(${dir * 8}deg)`;
    const zTo = moving.style.zIndex;
    moving.getAnimations().forEach((a) => a.cancel());
    moving.animate(
      [
        { transform: from, zIndex: zFrom },
        { offset: 0.45, transform: out, zIndex: zFrom },
        { offset: 0.46, transform: out, zIndex: zTo },
        { transform: moving.style.transform, zIndex: zTo },
      ],
      { duration: 440, easing: 'cubic-bezier(.3,.7,.4,1)' },
    );
  }

  const key = (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') shift(1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') shift(-1);
    else return;
    e.preventDefault();
  };
  // a swipe either way, or a tap on the top print
  let down: [number, number] | null = null;
  const press = (e: PointerEvent) => {
    if ((e.target as Element).closest('.photo[data-top]')) down = [e.clientX, e.clientY];
  };
  const release = (e: PointerEvent) => {
    if (!down) return;
    const dx = e.clientX - down[0];
    const dy = e.clientY - down[1];
    down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) shift(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) shift(1);
  };
  section.addEventListener('keydown', key);
  grid.addEventListener('pointerdown', press);
  grid.addEventListener('pointerup', release);

  return () => {
    land();
    const down = still ? null : rug?.();
    if (down) fly('down', prints, prints.map((_, i) => order.indexOf(i)), down, () => {});
    section.removeEventListener('keydown', key);
    grid.removeEventListener('pointerdown', press);
    grid.removeEventListener('pointerup', release);
    for (const el of prints) {
      el.getAnimations().forEach((a) => a.cancel());
      el.style.removeProperty('transform');
      el.style.removeProperty('z-index');
      if (!el.getAttribute('style')) el.removeAttribute('style');
      el.removeAttribute('data-top');
      el.removeAttribute('aria-hidden');
      el.inert = false;
    }
    delete grid.dataset.pile;
    controls.remove();
  };
}

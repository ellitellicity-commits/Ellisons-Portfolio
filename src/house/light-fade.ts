// Lamplight to daylight in the flat house (DESIGN.md, Room: "a 600ms cross-fade between the theme renders"): the new
// light's pictures are fetched first, then the browser itself holds the old view and fades to the new one (a view
// transition). Browsers without it, and reduced motion, switch at once. In the 3D room the light itself blends
// (room3d/look.ts, AgxPass.hold).
import { flushSync } from 'react-dom';

const FETCH_MS = 700, SETTLE_MS = 900; // never kept waiting longer than this
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const art = () => document.querySelector<HTMLElement>('.house-art');
const imgs = () => [...(art()?.querySelectorAll('img') ?? [])];

export async function changeLight(from: string, to: string, apply: () => void) {
  const html = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm || html.dataset.room3d === 'on' || !art() || !document.startViewTransition) return apply();
  let at: PointerEvent | null = null;
  const moved = (e: PointerEvent) => void (at = e);
  addEventListener('pointermove', moved, true);
  const next = imgs().map((i) => {
    const n = new Image();
    n.src = (i.currentSrc || i.src).replace(`/${from}/`, `/${to}/`);
    return n.decode().catch(() => undefined);
  });
  await Promise.race([Promise.all(next), wait(FETCH_MS)]);
  html.dataset.light = 'changing';
  const t = document.startViewTransition(async () => {
    flushSync(apply);
    const start = performance.now();
    // (nothing is drawn while the old view is held, so this waits on time, not on frames)
    do await wait(15);
    while (performance.now() - start < SETTLE_MS && (art()?.querySelector('.is-pending') || imgs().some((i) => !i.complete)));
  });
  await t.finished.catch(() => undefined);
  delete html.dataset.light;
  removeEventListener('pointermove', moved, true);
  // while it fades the browser takes the pointer off everything, and gives it back only when it moves again: what lies
  // under a resting pointer is told that it is there
  if (!at) return;
  const { clientX, clientY, pointerId, pointerType } = at as PointerEvent;
  document.elementFromPoint(clientX, clientY)?.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, clientX, clientY, pointerId, pointerType, relatedTarget: html }));
}

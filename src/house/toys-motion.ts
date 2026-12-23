// The toys' own moves: out of the box, back in, and a spring back when dropped. Loaded on demand
// (fetched once the house is idle, before anyone can open the box), not with the house's first view.
import { BlockFrames } from './blocks-motion';
import { ControllerFrames } from './controller-motion';
import { FlaskFrames } from './flasks-motion';
import { PrintFrames } from './prints-motion';

/** What the toys out on the rug do in the flat house: each kind its own, told of the same things. */
export class ToyFrames {
  private readonly kinds: [BlockFrames, FlaskFrames, ControllerFrames, PrintFrames];
  constructor(show: (id: string, state: string) => void, el: (id: string) => HTMLElement | null, middle: (id: string) => [number, number] | null) {
    this.kinds = [new BlockFrames(show, el), new FlaskFrames(show, el), new ControllerFrames(show, el, middle), new PrintFrames(show)];
  }
  /** On this toy now (null: none): the pointer or the focus; the keyboard's focus; the open panel. */
  hot(id: string | null) {
    for (const k of this.kinds) k.hot(id);
  }
  lean(id: string | null) {
    this.kinds[1].lean(id);
    this.kinds[2].lean(id);
  }
  present(id: string | null) {
    for (const k of this.kinds) k.present(id);
  }
  /** In the air or in the hand: the prints are squared up into a stack. */
  lifted(id: string) {
    this.kinds[3].gather(id);
  }
  /** It lies still: out of the box, or put down again. */
  settled(id: string) {
    for (const k of this.kinds) k.settled(id);
  }
  reset() {
    for (const k of this.kinds) k.reset();
  }
}

/**
 * A toy leaving the box: from the box mouth (dx, dy px from where it lands), up in an arc, onto
 * its pad, then one or two damped bounces. `onLand` fires on each touch of the rug (for sounds).
 */
export function spill(el: HTMLElement, dx: number, dy: number, delay: number, bounces: number, onLand: (n: number) => void): Animation {
  const rise = Math.max(60, Math.abs(dy) * 0.6 + 40);
  const b1 = Math.min(28, rise * 0.22), b2 = b1 * 0.35;
  const frames: Keyframe[] = [
    { offset: 0, transform: `translate(${dx}px, ${dy}px) scale(0.55)`, opacity: 0, easing: 'cubic-bezier(.2,.7,.4,1)' },
    { offset: 0.08, opacity: 1 },
    { offset: 0.42, transform: `translate(${dx * 0.45}px, ${Math.min(dy, 0) * 0.45 - rise}px) scale(0.9)`, easing: 'cubic-bezier(.5,0,.9,.6)' },
    { offset: 0.72, transform: 'translate(0, 0) scale(1, 0.94)', easing: 'cubic-bezier(.2,.7,.4,1)' },
    { offset: 0.84, transform: `translate(0, ${-b1}px) scale(1)`, easing: 'cubic-bezier(.5,0,.9,.6)' },
    { offset: bounces > 1 ? 0.93 : 1, transform: 'translate(0, 0) scale(1, 0.97)' },
    ...(bounces > 1
      ? [
          { offset: 0.965, transform: `translate(0, ${-b2}px) scale(1)` },
          { offset: 1, transform: 'translate(0, 0) scale(1)' },
        ]
      : []),
  ];
  const duration = 1100;
  const a = el.animate(frames, { duration, delay, fill: 'backwards' });
  setTimeout(() => onLand(1), delay + duration * 0.72);
  setTimeout(() => onLand(2), delay + duration * (bounces > 1 ? 0.93 : 1));
  return a;
}

/** A toy going back into the box: a short hop to the mouth, shrinking away. */
export function putAway(el: HTMLElement, dx: number, dy: number, delay = 0, from = 'translate(0, 0)'): Animation {
  return el.animate(
    [
      { transform: `${from} scale(1)`, opacity: 1 },
      { offset: 0.5, transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 40}px) scale(0.8)`, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.4)`, opacity: 0 },
    ],
    { duration: 380, delay, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' },
  );
}

/** Tidy up, one toy (owner, 2026-12-17): picked up, carried over the box, dropped in behind its
 *  front rim (`rim`: the rim's height from the toy's centre, px; the toy is cut off below it). */
export function putBack(el: HTMLElement, dx: number, rim: number, delay: number, ms: number): Animation {
  const hh = (el.getBoundingClientRect().height / 2) * 0.9; // its half height as carried (scale 0.9)
  const over = rim - hh - 22; // held over the box, its bottom clear of the rim
  const end = rim + hh + 2; // fallen in, wholly below the rim
  const at = (c: number, scale = 0.9, turn = 0) => ({
    transform: `translate(${dx}px, ${c}px) rotate(${turn}deg) scale(${scale})`,
    clipPath: `inset(0% 0% ${Math.min(100, (Math.max(0, c + hh - rim) / (2 * hh)) * 100).toFixed(1)}% 0%)`,
  });
  return el.animate(
    [
      { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', clipPath: 'inset(0% 0% 0% 0%)', easing: 'cubic-bezier(.2,.7,.4,1)' },
      { offset: 0.2, transform: 'translate(0px, -16px) rotate(-5deg) scale(1.04)', clipPath: 'inset(0% 0% 0% 0%)', easing: 'cubic-bezier(.45,0,.55,1)' },
      { offset: 0.72, ...at(over, 0.9, 4), easing: 'cubic-bezier(.5,0,1,1)' },
      { offset: 0.86, ...at(over + (end - over) * 0.35, 0.9, 2), easing: 'cubic-bezier(.3,0,1,1)' },
      { ...at(end) },
    ],
    { duration: ms, delay, fill: 'forwards' },
  );
}

/** Dropped away from the box: spring back to the pad. */
export function springBack(el: HTMLElement, from: string): Animation {
  return el.animate(
    [{ transform: from }, { offset: 0.7, transform: 'translate(0, 0) scale(1, 0.96)' }, { transform: 'translate(0, 0) scale(1)' }],
    { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1)' },
  );
}

const CARRIED = 40; // px
export type DragState = { id: string; x: number; y: number; moved: boolean; over: boolean };
/** A drag's move (spilled toys only): past 6 px the toy and its button follow the pointer.
 *  Returns whether it is over the toy box, where the rim lights up: over the box as drawn (`box`, its
 *  outline, as fractions of the stage: x, y, x, y ...), and carried there, not nudged where it lay: some
 *  toys lie in front of the box (#85). */
export function dragMove(d: DragState, e: PointerEvent, btn: HTMLElement, toy: HTMLElement | null | undefined, box: readonly number[] | undefined, stage: DOMRect | undefined): boolean {
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.moved && Math.hypot(dx, dy) < 6) return d.over;
  if (!d.moved) toy?.getAnimations().forEach((a) => a.cancel()); // still rocking or landing: it follows the hand at once
  d.moved = true;
  const move = `translate(${dx}px, ${dy}px)`;
  if (toy) toy.style.transform = `${move} scale(1.05)`;
  btn.style.transform = move;
  if (!box || !stage || Math.hypot(dx, dy) < CARRIED) return (d.over = false);
  const x = (e.clientX - stage.left) / stage.width, y = (e.clientY - stage.top) / stage.height;
  let inside = false;
  for (let i = 0, j = box.length - 2; i < box.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [box[i]!, box[i + 1]!, box[j]!, box[j + 1]!];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return (d.over = inside);
}

/** The inviting rattle (DESIGN.md, Toy box, Ambient Motion Rule): if nobody has opened the box
 *  8 s after arriving, it rattles once to invite a click, at most three times in all, 20 s apart,
 *  never while a panel or dialog is open. Silent until the first click (the sound engine's own rule).
 *  One rattle is two quick lifts of the lid: `step` counts four steps (odd = lifted; 2D: its hover
 *  frame). Never once the box has been `opened`. Returns a cancel function. */
export function invite(step: (f: (n: number) => number) => void, opened: { current: boolean }, sound: () => void): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
  const timers = [8000, 28000, 48000].map((ms) =>
    setTimeout(() => {
      if (opened.current || document.querySelector('.house-panel, .lap-popup, .mb-popup, .fold-popup, dialog[open]')) return;
      sound();
      for (const at of [0, 120, 240, 360]) timers.push(setTimeout(() => step((n) => n + 1), at));
    }, ms),
  );
  return () => timers.forEach(clearTimeout);
}

/** The box jolts slightly as the lid comes down (DESIGN.md, Toy box): a 2 px dip and back. */
export function jolt(el: HTMLElement | null) {
  el?.animate([{ transform: 'none' }, { transform: 'translateY(2px) rotate(-0.3deg)', offset: 0.35 }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
}

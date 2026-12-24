// A place chosen on the blueprint or in All sections is gone to the way a visitor would (owner, 2026-12-24): each thing
// on the way is pressed in turn, once it is there and at rest, so it answers with its own motion (the toy box opens and
// the toys spill out, then the block comes up; the desk comes close, then its laptop opens). Loaded on demand.
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export type Trip = {
  /** what is pressed, in order: object ids */
  steps: string[];
  press: (id: string, el: HTMLElement) => void;
  /** a step never came: its section opens at once instead */
  lost: () => void;
};

const BEAT = 220; // the room is seen for a moment between two things
const PATIENCE = 9000;

const buttonOf = (id: string, room: (id: string) => HTMLElement | undefined) =>
  document.querySelector<HTMLElement>(`.house-closeup [data-id="${id}"], .house-carousel [data-id="${id}"]`) ?? room(id) ?? null;

/** Still arriving: a close-up or the folders on their way in, or a toy in the air. (What never ends, such as a gleam, does not count.) */
const moving = (id: string, el: HTMLElement) =>
  [el.closest('.house-closeup, .house-carousel'), document.querySelector(`.house-art [data-group="${id}"]`)].some((at) =>
    at?.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime !== Infinity));

/** Returns how to call it off; so does any press or key of the visitor's: from there on it is their hand again. */
export function travel({ steps, press, lost }: Trip, room: (id: string) => HTMLElement | undefined): () => void {
  const beat = reducedMotion() ? 0 : BEAT;
  let at = 0, since = performance.now(), rest = since;
  const stop = () => {
    clearInterval(timer);
    removeEventListener('pointerdown', stop, true);
    removeEventListener('keydown', stop, true);
  };
  const timer = window.setInterval(() => {
    const now = performance.now(), id = steps[at]!, el = buttonOf(id, room);
    if (now - since > PATIENCE) {
      stop();
      return lost();
    }
    if (!el?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || moving(id, el)) return void (rest = now);
    if (now - rest < beat) return;
    since = rest = now;
    if (++at === steps.length) stop();
    press(id, el);
  }, 40);
  addEventListener('pointerdown', stop, true);
  addEventListener('keydown', stop, true);
  return stop;
}

// The 2D house's choreography (Step 3, #41; DESIGN.md, 2D house, "The spill"): transforms and
// opacity only, nothing animates layout. Choreographed arcs with spring-like bounces, not a
// physics engine (physics in the 3D room is on hold, #36). Reduced motion never calls these.

export const LID_FRAMES = ['closed', 'open_f04', 'open_f08', 'open_f12', 'open'] as const;
/** Ease-out over 600 ms: the lid moves fast, then settles. */
export const LID_TIMES = [0, 90, 200, 340, 600];

/** Steps through rendered frames (lid, engine) at the given times. Returns a cancel function. */
export function flipbook(frames: readonly string[], times: readonly number[], show: (frame: string) => void, done?: () => void): () => void {
  const timers = frames.map((f, i) => setTimeout(() => show(f), times[i] ?? i * 80));
  const end = setTimeout(() => done?.(), (times.at(-1) ?? frames.length * 80) + 10);
  return () => {
    for (const t of timers) clearTimeout(t);
    clearTimeout(end);
  };
}

/** Evenly spaced times with an ease-in-out, for the engine's ride. */
export function easedTimes(n: number, duration: number): number[] {
  return Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? 1 : i / (n - 1);
    const e = x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
    return Math.round(e * duration);
  });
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

/** Dropped away from the box: spring back to the pad. */
export function springBack(el: HTMLElement, from: string): Animation {
  return el.animate(
    [{ transform: from }, { offset: 0.7, transform: 'translate(0, 0) scale(1, 0.96)' }, { transform: 'translate(0, 0) scale(1)' }],
    { duration: 320, easing: 'cubic-bezier(.2,.8,.3,1)' },
  );
}

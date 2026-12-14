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

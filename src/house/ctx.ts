// The page's one AudioContext: made by the first press that asks for sound ("Sound on" on the loading screen's TV, or the
// first click inside the house), so the browser lets it play, and shared by both (src/plain/tv.ts, audio.ts).
let ctx: AudioContext | null = null;

export function wake(): AudioContext | null {
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  ctx ??= new Ctx();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

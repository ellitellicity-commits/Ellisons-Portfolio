// The house's sound hooks. Nothing is fetched or played before the first click inside the house
// (unlock loads the Web Audio engine, audio.ts), and mute always wins. Every sound has a visual
// change alongside it; sound is never the only signal.
import { store } from '../state/store';
import type { PlayOptions } from './audio';

let unlocked = false;
type Engine = { play(name: string, opts?: PlayOptions): void; stop(name: string): void; hover(objectId: string): void };
let engine: Engine | null = null;
let loading = false;

export const sound = {
  /** Called from the first click inside the house. */
  unlock() {
    if (unlocked) return;
    unlocked = true;
    if (loading) return;
    loading = true;
    void import('./audio')
      .then((m) => {
        engine = m.createEngine();
      })
      .catch(() => {
        /* no sound; the house works the same */
      });
  },
  play(name: string, opts?: PlayOptions) {
    if (unlocked && !store.getState().muted) engine?.play(name, opts);
  },
  stop(name: string) {
    engine?.stop(name);
  },
  hover(objectId: string) {
    if (unlocked && !store.getState().muted) engine?.hover(objectId);
  },
};

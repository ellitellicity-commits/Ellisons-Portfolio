// The house's sound hooks. Nothing is fetched or played before the first click inside the house
// (unlock loads the Web Audio engine, audio.ts), and mute always wins. Every sound has a visual
// change alongside it; sound is never the only signal.
import { store } from '../state/store';
import type { PlayOptions } from './audio';

let unlocked = false;
type Engine = { play(name: string, opts?: PlayOptions): void; stop(name: string): void; ready(names: string[]): void; pen(ms: number): void; hover(objectId: string): void; ambience(name: string | null, level: number): void };
let amb: [string | null, number] = [null, 0];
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
        engine.ambience(...amb);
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
  /** Fetched now, for a moment that will not wait. */
  ready(names: string[]) {
    if (unlocked && !store.getState().muted) engine?.ready(names);
  },
  /** The pencil on the paper for the next `ms`; 0: it is lifted. */
  pen(ms: number) {
    if (unlocked && !store.getState().muted) engine?.pen(ms);
  },
  /** The island's ambience loop and its level (0 to 1); waits for the first click, like every sound. */
  ambience(name: string | null, level: number) {
    amb = [name, level];
    engine?.ambience(name, level);
  },
  hover(objectId: string) {
    if (unlocked && !store.getState().muted) engine?.hover(objectId);
  },
};

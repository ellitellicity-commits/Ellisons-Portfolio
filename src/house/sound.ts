// The house's sound hooks. Checkpoint 6 (#41) puts the Web Audio engine behind these calls; until
// then they only keep the rules in one place: nothing plays before the first click inside the
// house (unlock), and mute always wins.
import { store } from '../state/store';

let unlocked = false;
type Engine = { play(name: string): void; hover(objectId: string): void };
let engine: Engine | null = null;

export const sound = {
  /** Called from the first click inside the house. */
  unlock() {
    unlocked = true;
  },
  setEngine(e: Engine) {
    engine = e;
  },
  play(name: string) {
    if (unlocked && !store.getState().muted) engine?.play(name);
  },
  hover(objectId: string) {
    if (unlocked && !store.getState().muted) engine?.hover(objectId);
  },
};

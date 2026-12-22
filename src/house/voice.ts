// The talking objects (owner, 2026-12-22, #100): what one says writes itself out while it babbles, a made-up
// syllable at a time, and its mouth moves with it. The words are always there to read: the voice says nothing
// that isn't written, and muted or under reduced motion they still say it all.
import { sound } from './sound';

/** How a speaker sounds: how high (1 as made), and how long a letter takes, ms. */
export type Voice = { pitch: number; ms: number };
/** 0 shut, 1 a little open, 2 wide. */
export type Mouth = 0 | 1 | 2;
export type Step = { shown: number; mouth: Mouth; wait: number; syllable: boolean };

const VOWEL = /[aeiouy]/i, OPEN = /[ao]/i;

/** The whole line, letter by letter: a syllable on each new vowel, a breath at commas and stops. */
export function steps(text: string, { ms }: Voice): Step[] {
  let since = Infinity; // ms since the last syllable began
  return [...text].map((c, i) => {
    const vowel = VOWEL.test(c) && !VOWEL.test(text[i - 1] ?? ''), syllable = vowel && since >= 95;
    const wait = /[.!?]/.test(c) ? ms * 11 : /[,;:]/.test(c) ? ms * 6 : ms;
    since = (syllable ? 0 : since) + wait;
    return { shown: i + 1, mouth: VOWEL.test(c) ? (OPEN.test(c) ? 2 : 1) : /[a-z']/i.test(c) && since < 95 ? 1 : 0, wait, syllable };
  });
}

/** Says it; returns a stop. `on` gets how many letters show and the mouth; the last call has it all, mouth shut. */
export function speak(text: string, voice: Voice, on: (shown: number, mouth: Mouth) => void, done?: () => void): () => void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    on(text.length, 0);
    done?.();
    return () => {};
  }
  const line = steps(text, voice);
  let i = 0, timer = 0;
  const next = () => {
    const s = line[i++];
    if (!s) {
      on(text.length, 0);
      done?.();
      return;
    }
    on(s.shown, s.mouth);
    if (s.syllable) sound.play('voice', { rate: voice.pitch * (0.94 + Math.random() * 0.12) });
    timer = window.setTimeout(next, s.wait);
  };
  next();
  return () => clearTimeout(timer);
}

// Pelari, Runonrise's mascot, where it sits (owner, 2026-12-23: "a small but cute dialogue as well"; "sit down on the folder"): on the open
// folder's edge in the 3D room (FolderPopup.tsx) and on the folder in the flat house's carousel (FolderCarousel.tsx).
// It says hello by itself once a visit; a click makes it hop and say the next thing. Its words are real text, said
// letter by letter in its own babble (voice.ts). In between it swings its legs, thinks, waves, and now and then slips and
// catches itself. Under reduced motion it sits still and its words are simply there.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Rise, { type Seated } from './Rise';
import { speak } from './voice';

const LINES = ['pelari.1', 'pelari.2', 'pelari.3'], VOICE = { pitch: 1.85, ms: 26 };
const STAYS_MS = 4200, HOP_MS = 520;
let greeted = false; // this visit

type Beat = [pose: Seated, ms: number];
const SWING: Beat[] = [['sit_0', 260], ['sit_1', 420], ['sit_0', 260], ['sit_2', 420]];
const REST: Beat[] = [['sit_0', 900], ['sit_blink', 130], ['sit_0', 700]];
const THINK: Beat[] = [['sit_think_0', 1100], ['sit_think_1', 620], ['sit_think_0', 900], ['sit_think_1', 620], ['sit_blink', 140]];
const SLIP: Beat[] = [['sit_slip_0', 230], ['sit_slip_1', 420], ['sit_slip_0', 200], ['sit_slip_1', 160], ['sit_0', 380], ['sit_blink', 200], ['sit_0', 260], ['sit_blink', 140]];
const WAVE: Beat[] = [['sit_wave', 300], ['sit_0', 170], ['sit_wave', 300], ['sit_0', 170], ['sit_wave', 420]];
/** What it does when nobody asks, over and over; and while it talks (never a slip in the middle of a word). */
const IDLE: Beat[] = [...SWING, ...SWING, ...REST, ...THINK, ...SWING, ...REST, ...SLIP, ...REST, ...SWING, ...WAVE, ...REST];
const TALKS: Beat[] = [['sit_cheer', 520], ...SWING, ...SWING, ['sit_blink', 130], ...SWING, ...SWING];

export default function Pelari({ t, m, quiet = false, className = '', style }: { t: (key: string) => string; m: number; /** something else is open: it does not start by itself */ quiet?: boolean; className?: string; style?: CSSProperties }) {
  const [at, setAt] = useState<number | null>(null); // the line it says (null: it says nothing)
  const [turn, setTurn] = useState(0);
  const [shown, setShown] = useState(0);
  const [hop, setHop] = useState(false);
  const next = useRef(0);
  const say = () => {
    setAt(next.current);
    setTurn((n) => n + 1);
    next.current = (next.current + 1) % LINES.length;
  };

  useEffect(() => {
    if (quiet || greeted) return;
    const timer = setTimeout(() => {
      greeted = true;
      say();
    }, 700);
    return () => clearTimeout(timer);
  }, [quiet]);

  const words = at === null ? '' : t(LINES[at]!);
  useEffect(() => {
    if (!words) return;
    let gone = 0;
    setShown(0);
    setHop(true);
    const down = window.setTimeout(() => setHop(false), HOP_MS);
    const stop = speak(words, VOICE, (n) => setShown(n), () => {
      gone = window.setTimeout(() => setAt(null), STAYS_MS);
    });
    return () => {
      stop();
      clearTimeout(down);
      clearTimeout(gone);
    };
  }, [words, turn]);

  // what it does with itself
  const [pose, setPose] = useState<Seated>('sit_0');
  const talking = at !== null;
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const beats = talking ? TALKS : IDLE;
    let n = 0, timer = 0;
    const go = () => {
      const [p, ms] = beats[n++ % beats.length]!;
      setPose(p);
      timer = window.setTimeout(go, ms);
    };
    go();
    return () => clearTimeout(timer);
  }, [talking, turn]);

  return (
    <div className={`pelari ${className}`} style={style}>
      <button type="button" className="pelari-button" data-hop={hop || undefined} style={{ width: m * 1.1, height: m * 1.75, top: -m * 1.35 }} aria-label={t('label.pelari')} onClick={say}>
        <Rise m={m} x={m * 0.55} y={m * 1.35} pose={pose} />
      </button>
      <div className="pelari-says" role="status">
        {words && (
          <p className="pelari-bubble" key={turn}>
            <span className="sr-only">{words}</span>
            <span aria-hidden="true">
              {words.slice(0, shown)}
              <span className="pelari-unsaid">{words.slice(shown)}</span>
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

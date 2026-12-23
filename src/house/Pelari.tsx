// Pelari, Runonrise's mascot, where it stands and waves (owner, 2026-12-23: "a small but cute dialogue as well"): on the open
// folder's edge in the 3D room (FolderPopup.tsx) and on the folder in the flat house's carousel (FolderCarousel.tsx).
// It says hello by itself once a visit; a click makes it hop and say the next thing. Its words are real text, said
// letter by letter in its own babble (voice.ts); under reduced motion they are simply there.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Rise from './Rise';
import { speak } from './voice';

const LINES = ['pelari.1', 'pelari.2', 'pelari.3'], VOICE = { pitch: 1.85, ms: 26 };
const STAYS_MS = 4200, HOP_MS = 520;
let greeted = false; // this visit

export default function Pelari({ t, m, quiet = false, className = '', style }: { t: (key: string) => string; m: number; /** something else is open: it does not start by itself */ quiet?: boolean; className?: string; style?: CSSProperties }) {
  const [at, setAt] = useState<number | null>(null); // the line it says (null: it only waves)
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

  return (
    <div className={`pelari ${className}`} style={style}>
      <button type="button" className="pelari-button" data-hop={hop || undefined} style={{ width: m * 1.1, height: m * 1.5 }} aria-label={t('label.pelari')} onClick={say}>
        <Rise waving m={m} x={m * 0.55} y={m * 1.5} pose={hop ? 'cheer' : undefined} />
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

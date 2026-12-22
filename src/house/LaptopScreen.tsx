// The open laptop's screen (Step 5, #80, object 13): the owner's own Java, typed out live in a small editor.
// The typing is decorative: hidden from assistive technology, silent. Under reduced motion the code is already there.
// Loaded on demand. On wide screens it lies exactly over the laptop's display, in the flat house and in the
// 3D room; on narrow ones it sits in the panel, under the stickers' heading.
// Beside the typing (under it, in the panel) waits the plant game (#97); a round takes the whole screen.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CODE, CODE_FILE, STEP_MS, typedAt } from './laptop-code';
import PlantGame from './PlantGame';
import { quadMatrix, type Pt } from './quad';
import './laptop.css';

export const SCREEN_W = 960, SCREEN_H = 600; // the display's own 16:10
const WORD = /\b(package|public|private|class|enum|int|boolean|void|return|if|this|true|false)\b|\/\/[^\n]*|\b\d+\b/g;

function coloured(text: string) {
  const out: (string | { c: string; t: string })[] = [];
  let at = 0;
  for (const m of text.matchAll(WORD)) {
    out.push(text.slice(at, m.index), { c: m[0].startsWith('//') ? 'note' : /^\d/.test(m[0]) ? 'num' : 'key', t: m[0] });
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return out.map((p, i) => (typeof p === 'string' ? p : <span key={i} className={`lap-${p.c}`}>{p.t}</span>));
}

export default function LaptopScreen({ quad, t }: { t: (key: string) => string; /** the display's corners in the stage, px (none: in the panel) */ quad?: readonly [Pt, Pt, Pt, Pt] }) {
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [n, setN] = useState(still ? CODE.length : 0);
  const [playing, setPlaying] = useState(false);
  const view = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (still) return;
    const t0 = performance.now();
    const timer = setInterval(() => {
      const k = typedAt(performance.now() - t0);
      setN(k);
      if (k >= CODE.length) clearInterval(timer);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [still]);
  useEffect(() => {
    if (!still && view.current) view.current.scrollTop = view.current.scrollHeight; // the line being typed stays in view
  }, [n, still, playing]);
  const text = CODE.slice(0, n);
  const lines = text.split('\n').length;
  const style: CSSProperties | undefined = quad && { width: SCREEN_W, height: SCREEN_H, transform: quadMatrix(SCREEN_W, SCREEN_H, quad) };
  return (
    <div className={quad ? 'lap-screen is-placed' : 'lap-screen'} style={style} data-typed={n >= CODE.length || undefined} data-playing={playing || undefined}>
      <div className="lap-editor" aria-hidden="true">
        <div className="lap-bar">{CODE_FILE}</div>
        <div className="lap-code" ref={view}>
          <pre className="lap-lines">{Array.from({ length: lines }, (_, i) => i + 1).join('\n')}</pre>
          <pre>
            {coloured(text)}
            <span className="lap-caret" />
          </pre>
        </div>
      </div>
      <PlantGame t={t} onPlaying={setPlaying} />
    </div>
  );
}

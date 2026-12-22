// The open laptop's screen (Step 5, #80, object 13): the owner's own Java, typed out live in a small editor.
// The typing is decorative: hidden from assistive technology, silent. Under reduced motion the code is already there.
// Loaded on demand. It is one of three things on the laptop's screen, its section's own popup (House.tsx, PanelView):
// this editor, the plant game (#97) and the coursework itself.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CODE, CODE_FILE, STEP_MS, typedAt } from './laptop-code';
import './laptop.css';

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

export default function LaptopScreen() {
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const [n, setN] = useState(still ? CODE.length : 0);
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
  }, [n, still]);
  const text = CODE.slice(0, n);
  const lines = text.split('\n').length;
  return (
    <div className="lap-editor" aria-hidden="true" data-typed={n >= CODE.length || undefined}>
        <div className="lap-bar">{CODE_FILE}</div>
        <div className="lap-code" ref={view}>
          <pre className="lap-lines">{Array.from({ length: lines }, (_, i) => i + 1).join('\n')}</pre>
          <pre>
            {coloured(text)}
            <span className="lap-caret" />
          </pre>
        </div>
      </div>
  );
}

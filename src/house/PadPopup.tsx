// The controller's own popup (#100): its light comes on and the hackathons run as a game's menu on a screen above it. Every
// project's name and every result is on the screen from the first moment; the one picked is shown whole beside them, with
// its team's own pictures. The up and down keys go through them, and the real stick leans with every move. The words
// are the page's own; each project's card is moved here while it is shown.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { FLY_MS } from './flask-pose';
import { heldPad, pad } from './pad';
import { sound } from './sound';
import './pad.css';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FRAMES = ['rest', 'up', 'down', 'press'] as const;
type Entry = { name: string; node: Element; event: string; result: string; n: number };

/** The section as the page has it: each hackathon, its result and its projects. */
function read() {
  let n = 0;
  return [...document.querySelectorAll('#hackathons .event')].map((e) => {
    const event = e.querySelector('h3')?.textContent ?? '', result = e.querySelector('.result')?.textContent ?? '';
    return { event, result, entries: [...e.querySelectorAll('article')].map((node): Entry => ({ name: node.querySelector('h4')?.textContent ?? '', node, event, result, n: n++ })) };
  });
}

type Props = {
  title: string;
  t: (key: string) => string;
  label: string;
  vw: number;
  vh: number;
  /** the flat house's pictures of it; none in the 3D room, which holds up the real one */
  art?: { base: string; from?: { x: number; y: number; h: number } };
  onClose: () => void;
};

export default function PadPopup({ title, t, label, vw, vh, art, onClose }: Props) {
  const [events] = useState(read);
  const all = events.flatMap((e) => e.entries);
  const [at, setAt] = useState(0);
  const [frame, setFrame] = useState<(typeof FRAMES)[number]>('rest');
  const menu = useRef<HTMLElement>(null), slot = useRef<HTMLDivElement>(null), main = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null);
  const back = useRef(0);
  const now = all[at], r = heldPad(vw, vh);

  /** The controller does it too, for a moment. */
  const does = useCallback((lean: -1 | 0 | 1, press = false) => {
    if (still()) return;
    Object.assign(pad, { lean, press });
    setFrame(press ? 'press' : lean > 0 ? 'up' : 'down');
    clearTimeout(back.current);
    back.current = window.setTimeout(() => {
      Object.assign(pad, { lean: 0, press: false });
      setFrame('rest');
    }, 190);
  }, []);
  const go = (n: number) => {
    if (n === at || !all[n]) return;
    sound.play('controller-click');
    does(n < at ? 1 : -1);
    setAt(n);
  };
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const n = (at + by + all.length) % all.length;
    go(n);
    menu.current?.querySelector<HTMLElement>(`[data-n="${n}"]`)?.focus();
  };

  useEffect(() => {
    menu.current?.querySelector<HTMLElement>('[data-n="0"]')?.focus({ preventScroll: true });
    return () => {
      clearTimeout(back.current);
      Object.assign(pad, { lean: 0, press: false });
    };
  }, []);
  useLayoutEffect(() => {
    const node = now?.node;
    if (!node || !slot.current) return;
    const home = document.createComment('pf:hackathon');
    node.before(home);
    slot.current.append(node);
    if (main.current) main.current.scrollTop = 0;
    return () => home.replaceWith(node);
  }, [now]);
  // the flat house's controller comes up off the rug
  useLayoutEffect(() => {
    if (!art || !body.current || still()) return;
    const from = art.from ?? { x: vw / 2, y: vh, h: r.height * 0.3 };
    body.current.animate(
      [{ transform: `translate(${from.x - r.left - r.width / 2}px, ${from.y - r.top - r.height / 2}px) scale(${from.h / r.height}) rotate(-24deg)` }, { transform: 'translate(0, -6px) scale(1.03)', offset: 0.82 }, { transform: 'none' }],
      { duration: FLY_MS, easing: 'cubic-bezier(.3,.1,.25,1)' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="pd-popup" role="dialog" aria-label={label} data-entry={at}>
      <button type="button" className="btn btn-house btn-small house-closeup-back mb-leave" onClick={onClose}>
        {t('backToRoom')}
      </button>
      <div className="pd-screen" style={{ bottom: r.height + 4 }}>
        <h2>{title}</h2>
        <nav ref={menu} className="pd-menu" aria-label={title} onKeyDown={onKey}>
          {events.map((e) => (
            <div key={e.event} className="pd-event">
              <h3>{e.event}</h3>
              {e.result && <p>{e.result}</p>}
              {e.entries.map((x) => (
                <button key={x.n} type="button" data-n={x.n} aria-current={x.n === at || undefined} onClick={() => go(x.n)}>{x.name}</button>
              ))}
            </div>
          ))}
        </nav>
        <div ref={main} className="pd-main" role="region" aria-label={now?.name} tabIndex={0} onPointerDown={() => does(0, true)}>
          <p className="pd-from"><b>{now?.event}</b>{now?.result && <span>{now.result}</span>}</p>
          <div ref={slot} />
        </div>
      </div>
      {art && (
        <div ref={body} className="pd-body" aria-hidden="true" style={r}>
          {FRAMES.map((f) => (
            <picture key={f}>
              <source type="image/avif" srcSet={`${art.base}/${f}.avif?v=${__ART_V__}`} />
              <img data-on={frame === f || f === 'rest' || undefined} src={`${art.base}/${f}.webp?v=${__ART_V__}`} alt="" draggable={false} />
            </picture>
          ))}
        </div>
      )}
    </div>
  );
}

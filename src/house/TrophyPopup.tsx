// A trophy's own popup (#100): it comes up off the shelf to the visitor over a brass plaque with its engraving and the
// resume's own words, the page's real entry moved here while it is open. The first one taken down in a visit gets confetti.
// The names of all four stand under it.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FLY_MS } from './flask-pose';
import { sound } from './sound';
import { heldTrophy, TROPHY_BASE, type TrophyId } from './trophy-held';
import './trophy.css';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let cheered = false; // in this visit

type Props = {
  id: TrophyId;
  /** the achievement's entry on the page */
  entryId: string;
  title: string;
  t: (key: string) => string;
  label: string;
  vw: number;
  vh: number;
  /** the flat house's pictures of it; none in the 3D room, which holds up the real one */
  art?: { base: string; /** where it stands on the shelf, px */ from?: DOMRect };
  all: { id: TrophyId; name: string }[];
  onGo: (id: TrophyId) => void;
  onClose: () => void;
};

export default function TrophyPopup({ id, entryId, title, t, label, vw, vh, art, all, onGo, onClose }: Props) {
  const slot = useRef<HTMLUListElement>(null), body = useRef<HTMLDivElement>(null);
  const [cheer] = useState(() => (cheered || still() ? [] : Array.from({ length: 34 }, (_, i) => ({ i, x: (i * 61.8) % 100, wait: (i * 137) % 900, ms: 1700 + ((i * 271) % 1100), turn: ((i * 97) % 720) - 360, w: 13 + ((i * 7) % 10) }))));
  useEffect(() => void (cheered = true), []); // (not while it is drawn: a first draft may be thrown away)
  const r = heldTrophy(vw, vh);

  useLayoutEffect(() => {
    const node = document.getElementById(entryId);
    if (!node || !slot.current) return;
    const home = document.createComment(`pf:${entryId}`);
    node.before(home);
    slot.current.append(node);
    slot.current.parentElement!.scrollTop = 0;
    slot.current.parentElement!.focus({ preventScroll: true });
    return () => home.replaceWith(node);
  }, [entryId]);
  useEffect(() => void sound.play('trophy-tink'), [id]);
  // up off the shelf, the first from its own place on it
  const first = useRef(true);
  useLayoutEffect(() => {
    const from = first.current ? art?.from : undefined;
    first.current = false;
    if (!art || !body.current || still()) return;
    const start = from
      ? { transform: `translate(${from.left + from.width / 2 - r.left - r.width / 2}px, ${from.bottom - r.top - r.height * (1 - TROPHY_BASE)}px) scale(${from.height / r.height})` }
      : { transform: 'translateY(50px) scale(0.8)', opacity: 0 };
    body.current.animate([start, { transform: 'translateY(-8px) scale(1.03)', opacity: 1, offset: 0.8 }, { transform: 'none' }], { duration: FLY_MS, easing: 'cubic-bezier(.3,.1,.25,1)' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const src = art && `${art.base}/${id}`;
  return (
    <div className="tp-popup" role="dialog" aria-label={label} data-trophy={id}>
      <div className="tp-glow" aria-hidden="true" style={{ left: vw / 2, top: r.top + r.height * 0.5, width: r.height * 2.4, height: r.height * 2.4 }} />
      {src && (
        <div ref={body} className="tp-body" aria-hidden="true" style={r}>
          <picture>
            <source type="image/avif" srcSet={`${src}.avif?v=${__ART_V__}`} />
            <img src={`${src}.webp?v=${__ART_V__}`} alt="" draggable={false} />
          </picture>
          {/* a light runs over its brass, and only over it */}
          <i key={id} className="tp-shine" style={{ maskImage: `url(${src}.webp?v=${__ART_V__})`, WebkitMaskImage: `url(${src}.webp?v=${__ART_V__})` }} />
        </div>
      )}
      {cheer.map((c) => (
        <img key={c.i} className="tp-confetti" src={`/art/house2d/intros/confetti_${(c.i % 3) + 1}.webp?v=${__ART_V__}`} style={{ left: `${c.x}%`, width: c.w, animationDelay: `${c.wait}ms`, animationDuration: `${c.ms}ms`, ['--turn' as string]: `${c.turn}deg` }} alt="" draggable={false} />
      ))}
      <button type="button" className="btn btn-house btn-small house-closeup-back mb-leave" onClick={onClose}>
        {t('putBack')}
      </button>
      <div className="tp-under" style={{ top: r.top + r.height * (1 - TROPHY_BASE) + 14 }}>
        <div className="tp-plaque" tabIndex={-1}>
          <ul ref={slot} className="plain-list" />
        </div>
        <nav className="tp-nav" aria-label={title}>
          {all.map((x) => (
            <button key={x.id} type="button" className="btn btn-house btn-small" aria-current={x.id === id || undefined} onClick={() => x.id !== id && onGo(x.id)}>{x.name}</button>
          ))}
        </nav>
      </div>
    </div>
  );
}

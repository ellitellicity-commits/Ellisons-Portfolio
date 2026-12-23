// A building block's own popup (#100; owner, 2026-12-22: "For the Projects, have a cool and fun intro depending on each of
// the objects (projects) themes!"). The block comes up in front of the visitor and its intro plays around it once in a
// visit, while the project's real words are on the page beside it from the first moment: nobody has to wait for it, and any
// key or click ends it. The arrows go on to the next project. What happens when: block-intro.ts.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { block, blockFrame, blockPose, FRAMES, heldBlock, LASTS, PART, props, since } from './block-intro';
import type { BlockId } from './blocks';
import { FLY_MS } from './flask-pose';
import { sound } from './sound';
import './block.css';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const seen = new Set<BlockId>(); // its intro has played in this visit

export type BlockPopupProps = {
  id: BlockId;
  /** the project's own card, on the page beside it */
  cardId: string;
  t: (key: string) => string;
  label: string;
  vw: number;
  vh: number;
  /** the flat house's pictures of it: <base>/<block>_<frame>; none in the 3D room, which holds up the real one */
  art?: { base: string; /** where it lies on the rug, px */ from?: { x: number; y: number; h: number } };
  /** which project of how many */
  n: number;
  total: number;
  onStep: (by: 1 | -1) => void;
  onClose: () => void;
};

export default function BlockPopup({ id, cardId, t, label, vw, vh, art, n, total, onStep, onClose }: BlockPopupProps) {
  const slot = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), word = useRef<HTMLParagraphElement>(null);
  const els = useRef(new Map<string, HTMLImageElement>());
  const [frame, setFrame] = useState('rest');
  const [playing, setPlaying] = useState(false);
  const { props: all, cues } = useMemo(() => props(id, vw, vh), [id, vw, vh]);
  const live = useRef(all);
  live.current = all;

  // ---- the intro's clock: everything on the screen follows from it
  useLayoutEffect(() => {
    const play = !seen.has(id) && !still();
    seen.add(id);
    Object.assign(block, { id, began: play ? performance.now() : null });
    setPlaying(play);
    let raf = 0, clock = 0, last = performance.now(), was = '';
    const cue = [...cues];
    const look = (now: number) => {
      const t = since(now);
      clock += Math.min(100, now - last);
      last = now;
      while (cue.length && t !== Infinity && t >= cue[0]![0]) sound.play(cue.shift()![1]);
      if (t === Infinity && block.began !== null) {
        block.began = null;
        setPlaying(false);
      }
      const p = blockPose(id, still() ? Infinity : t, clock), f = blockFrame(id, p);
      if (f !== was) setFrame((was = f));
      if (body.current) {
        const s = heldBlock(innerWidth, innerHeight).side;
        body.current.style.transform = `translateY(${-p.hop * s * 4.3}px) perspective(${s * 3}px) rotateX(${-p.nod}deg) rotate(${-p.lean}deg)`;
      }
      for (const x of live.current) {
        const el = els.current.get(x.key), at = el && x.at(t);
        if (!el) continue;
        el.style.opacity = String(at ? at.show ?? 1 : 0);
        if (!at) continue;
        el.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%) rotate(${at.turn ?? 0}deg) scale(${at.size ?? 1})`;
        if (at.src && el.dataset.src !== at.src) {
          el.dataset.src = at.src;
          el.src = pic(at.src);
        }
      }
      if (word.current) {
        const on = t !== Infinity && t > 560 && t < 2300;
        if (word.current.dataset.on !== String(on)) word.current.dataset.on = String(on);
      }
      if (!still()) raf = requestAnimationFrame(look);
    };
    look(performance.now());
    return () => {
      cancelAnimationFrame(raf);
      Object.assign(block, { id: null, began: null });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  // any key or click ends it (and still does what it does)
  const skip = useCallback(() => {
    if (block.began !== null && performance.now() - block.began > 250) block.began = -LASTS[id] - FLY_MS - 1e6;
  }, [id]);
  useEffect(() => {
    if (!playing) return;
    addEventListener('pointerdown', skip, true);
    addEventListener('keydown', skip, true);
    return () => {
      removeEventListener('pointerdown', skip, true);
      removeEventListener('keydown', skip, true);
    };
  }, [playing, skip]);

  // ---- the project's real, prerendered card is its page while it is open
  useLayoutEffect(() => {
    const node = document.getElementById(cardId);
    if (!node || !slot.current) return;
    const home = document.createComment(`pf:${cardId}`);
    node.before(home);
    slot.current.append(node);
    slot.current.scrollTop = 0;
    slot.current.focus({ preventScroll: true });
    return () => home.replaceWith(node);
  }, [cardId]);
  // the flat house's block comes up off the rug
  const flight = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = flight.current;
    if (!art || !el || still()) return;
    const c = heldBlock(vw, vh), from = art.from ?? { x: c.x, y: c.y, h: c.side * 0.02 };
    el.animate(
      [{ transform: `translate(${from.x - c.x}px, ${from.y - c.y}px) scale(${from.h / c.side}) rotate(-12deg)` }, { transform: 'translate(0, 0) scale(1.03) rotate(1.5deg)', offset: 0.82 }, { transform: 'none' }],
      { duration: FLY_MS, easing: 'cubic-bezier(.3,.1,.25,1)' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const c = heldBlock(vw, vh);
  return (
    <div className={art ? 'bl-popup' : 'bl-popup is-live'} role="dialog" aria-label={label} data-block={id} data-playing={playing || undefined}>
      <div className="bl-stage" aria-hidden="true">
        {all.filter((x) => x.behind).map((x) => prop(x, els.current))}
        {art && (
          <div ref={flight} className="bl-body" style={{ left: c.x - c.side / 2, top: c.y - c.side / 2, width: c.side, height: c.side }}>
            <div ref={body} className="bl-art">
              {FRAMES[id].map((f) => {
                // (a part lies over the first picture, which then stays)
                const part = f !== 'rest' ? PART[id] : undefined, on = frame === f || (f === 'rest' && PART[id]);
                return (
                <picture key={`${id}${f}`}>
                  <source type="image/avif" srcSet={`${art.base}/${id}_${f}.avif?v=${__ART_V__}`} />
                  <img className="bl-frame" data-on={on || undefined} style={part && { left: `${part[0] * 100}%`, top: `${part[1] * 100}%`, width: `${(part[2] - part[0]) * 100}%`, height: `${(part[3] - part[1]) * 100}%` }} src={`${art.base}/${id}_${f}.webp?v=${__ART_V__}`} alt="" draggable={false} />
                </picture>
                );
              })}
            </div>
          </div>
        )}
        {id === 'block_golazo26' && (
          <p ref={word} className="bl-word" style={{ left: c.x, top: vw < 700 ? c.y - c.side * 0.3 : c.y - c.side * 0.5, fontSize: c.side * 0.2 }}>
            {[...t('project.golazo')].map((l, i) => <span key={i} style={{ ['--i' as string]: i }}>{l}</span>)}
          </p>
        )}
        {all.filter((x) => !x.behind).map((x) => prop(x, els.current))}
      </div>
      <button type="button" className="btn btn-house btn-small house-closeup-back mb-leave" onClick={onClose}>
        {t('backToRoom')}
      </button>
      <div className="bl-side">
        <div ref={slot} className="bl-page" tabIndex={-1} />
        <div className="bl-nav">
          <button type="button" className="btn btn-house btn-small" onClick={() => onStep(-1)}>{t('project.prev')}</button>
          <p aria-live="polite">{t('project.count').replace('{n}', String(n)).replace('{total}', String(total))}</p>
          <button type="button" className="btn btn-house btn-small" onClick={() => onStep(1)}>{t('project.next')}</button>
        </div>
      </div>
    </div>
  );
}

const pic = (name: string) => `/art/house2d/intros/${name}.webp?v=${__ART_V__}`;
function prop(x: { key: string; src: string; w: number }, els: Map<string, HTMLImageElement>) {
  return (
    <img key={x.key} ref={(el) => void (el ? els.set(x.key, el) : els.delete(x.key))} className="bl-prop" src={pic(x.src)} style={{ width: x.w, opacity: 0 }} alt="" draggable={false} />
  );
}

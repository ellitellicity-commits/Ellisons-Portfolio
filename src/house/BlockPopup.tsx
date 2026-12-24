// A building block's own popup (#100; owner, 2026-12-22: "For the Projects, have a cool and fun intro depending on each of
// the objects (projects) themes!"). The block comes up in front of the visitor and its intro plays around it once in a
// visit, while the project's real words are on the page beside it from the first moment: nobody has to wait for it, and any
// key or click ends it. Under the page, the names of all the projects, to go straight to each. What happens when: block-intro.ts.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { block, blockFrame, blockPose, FRAMES, heldBlock, LASTS, PART, props, RINGS, since, sinceUp, tippedBy, VIEW } from './block-intro';
import type { BlockId } from './blocks';
import { BOX, cries, CRITTER, critterAt, FROM_CORNER, HOME } from './critter';
import { FLY_MS } from './flask-pose';
import Replay from './Replay';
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
  mood: 'lamplit' | 'daylight';
  /** the flat house's pictures of it: <base>/<block>_<frame>; none in the 3D room, which holds up the real one */
  art?: { base: string; /** where it lies on the rug, px */ from?: { x: number; y: number; h: number } };
  /** every project, by its block: all their names are always in sight */
  all: { id: BlockId; name: string }[];
  onGo: (id: BlockId) => void;
  onClose: () => void;
};

export default function BlockPopup({ id, cardId, t, label, vw, vh, mood, art, all: projects, onGo, onClose }: BlockPopupProps) {
  const slot = useRef<HTMLDivElement>(null), body = useRef<HTMLDivElement>(null), word = useRef<HTMLParagraphElement>(null);
  const els = useRef(new Map<string, HTMLImageElement>()), critter = useRef<HTMLDivElement>(null), over = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState('rest');
  const [playing, setPlaying] = useState(false);
  const [take, setTake] = useState({ id, n: 0 }), again = take.id === id ? take.n : 0; // how many times this block's was played again
  const [ended, setEnded] = useState(false); // it is over, and its critter asleep
  const { props: all, cues } = useMemo(() => props(id, vw, vh), [id, vw, vh]);
  const live = useRef(all);
  live.current = all;

  // ---- the intro's clock: everything on the screen follows from it
  useLayoutEffect(() => {
    const play = (!seen.has(id) || again > 0) && !still();
    seen.add(id);
    if (take.id !== id) setTake({ id, n: 0 });
    // (played again, it is up already; the vault has a moment to shut its door first)
    const from = performance.now() - (again ? FLY_MS + (id === 'block_vault' ? -320 : 90) : 0);
    setEnded(false);
    Object.assign(block, { id, began: play ? from : null, taken: from, rounds: { rings: play ? RINGS : null, stop: null } });
    setPlaying(play);
    let raf = 0, clock = 0, last = performance.now(), was = '', done = false;
    if (id === 'block_pomodorocritter') sound.ready(['critter-wail', 'critter-climb']); // (here before it falls)
    const cue = [...cues];
    const look = (now: number) => {
      const t = since(now);
      if (id === 'block_pomodorocritter' && !still()) for (const n of cries(sinceUp(last), sinceUp(now), block.rounds)) sound.play(n);
      clock += Math.min(100, now - last);
      last = now;
      while (cue.length && t !== Infinity && t >= cue[0]![0]) sound.play(cue.shift()![1]);
      if (t === Infinity && block.began !== null) {
        block.began = null;
        setPlaying(false);
      }
      if (!done && t === Infinity && sinceUp(now) > 0 && (id !== 'block_pomodorocritter' || critterAt(sinceUp(now), block.rounds).pose === 'sleep')) setEnded((done = true));
      const p = blockPose(id, still() ? Infinity : t, clock, still() ? 0 : tippedBy(id, now)), f = blockFrame(id, p);
      if (f !== was) setFrame((was = f));
      if (body.current) {
        const s = heldBlock(innerWidth, innerHeight).side;
        const moved = `translateY(${-p.hop * s * (art ? 4.3 : 1 / VIEW[id])}px) perspective(${s * 3}px) rotateX(${-p.nod}deg) rotate(${-p.lean}deg)`;
        body.current.style.transform = moved;
        if (over.current && art) over.current.style.transform = moved;
      }
      if (critter.current) {
        const c = critterAt(still() ? Infinity : sinceUp(now), block.rounds), [x, y] = HOME[c.pose], on = critter.current;
        const h = heldBlock(innerWidth, innerHeight), seen = art ? undefined : block.slope?.(...(c.on ?? [0.1237, 0] as const));
        on.dataset.pose = c.pose;
        // (the 3D room's block says where its slope is; a picture's middle goes there, or its paws to the corner)
        const [cx, cy] = seen ? [(seen.x - h.x) / h.side + 0.5 + (c.on ? 0 : FROM_CORNER[0] + c.x), (seen.y - h.y) / h.side + 0.5 + (c.on ? 0 : FROM_CORNER[1] + c.y)] : [x + c.x + BOX / 2, y + c.y + BOX / 2];
        on.style.left = `${(cx - BOX / 2) * 100}%`;
        on.style.top = `${(cy - BOX / 2) * 100}%`;
        on.style.transform = `rotate(${c.turn - (seen ? p.lean : 0)}deg) scale(${2 - c.tall}, ${c.tall})`;
        if (!art) on.style.opacity = String(still() ? 1 : Math.min(1, Math.max(0, (sinceUp(now) + 90) / 180))); // (the real block is still on its way up)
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
      Object.assign(block, { id: null, began: null, rounds: { rings: null, stop: null } });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, again]);
  // any key or click ends it (and still does what it does)
  const skip = useCallback(() => {
    if (block.began !== null && performance.now() - block.began > 250) block.began = -LASTS[id] - FLY_MS - 1e6;
  }, [id]);
  // ...and once the critter is back on its block, it sleeps on, for whoever is reading
  useEffect(() => {
    if (id !== 'block_pomodorocritter') return;
    const calm = () => {
      if (sinceUp(performance.now()) > 0) block.rounds.stop ??= sinceUp(performance.now());
    };
    addEventListener('pointerdown', calm, true);
    addEventListener('keydown', calm, true);
    return () => {
      removeEventListener('pointerdown', calm, true);
      removeEventListener('keydown', calm, true);
    };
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
        {(art || id === 'block_pomodorocritter') && (
          <div ref={flight} className="bl-body" style={{ left: c.x - c.side / 2, top: c.y - c.side / 2, width: c.side, height: c.side }}>
            <div ref={body} className="bl-art">
              {art && FRAMES[id].map((f) => {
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
            {/* (moved as its block is, beside it: the block's soft shadow is not drawn anew for each of its breaths) */}
            {id === 'block_pomodorocritter' && (
              <div ref={over} className="bl-art is-over">
                <div ref={critter} className="bl-critter" style={{ width: `${BOX * 100}%`, height: `${BOX * 100}%` }}>
                  {CRITTER.map((c) => (
                    <picture key={c}>
                      <source type="image/avif" srcSet={`/art/house2d/${mood}/critter/${c}.avif?v=${__ART_V__}`} />
                      <img data-is={c} src={`/art/house2d/${mood}/critter/${c}.webp?v=${__ART_V__}`} alt="" draggable={false} />
                    </picture>
                  ))}
                </div>
              </div>
            )}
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
      {ended && (
        <Replay
          key={`${id}${again}`}
          t={t}
          of={id}
          className={vw / vh <= 0.8 ? 'is-across' : 'is-under'}
          style={vw / vh <= 0.8 ? undefined : { left: c.x, top: Math.min(c.y + c.side * 0.45, vh - 60) }}
          onClick={() => {
            slot.current?.focus({ preventScroll: true }); // (the button goes)
            setTake({ id, n: again + 1 });
          }}
        />
      )}
      <div className="bl-side">
        <div ref={slot} className="bl-page" tabIndex={-1} />
        <nav className="bl-nav" aria-label={t('project.all')}>
          {projects.map((p) => (
            <button key={p.id} type="button" className="btn btn-house btn-small" aria-current={p.id === id || undefined} onClick={() => p.id !== id && onGo(p.id)}>{p.name}</button>
          ))}
        </nav>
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

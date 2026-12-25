// A crocheted flask's own popup (#100; owner, 2026-12-22: "The Flasks actually TALK this time ... no real words ... it
// tells the story of each flask"). It comes up in front of the visitor and tells what is inside it, babbling, while the
// entry's real words are already there on the page beside it. The paper's flask is so excited that it bubbles over; the
// assistantship's flask had a long summer: it sleeps until it is opened, and dozes off again after its story.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BASE, FACE, flask, flaskFace, FLY_MS, heldFlask, NECK, type FlaskId } from './flask-pose';
import { sound } from './sound';
import { speak, type Mouth, type Voice } from './voice';
import './mailbox.css';
import './flask.css';

type Line = { key: string; happy?: boolean };
const STORY: Record<FlaskId, { voice: Voice; lines: Line[]; page: string }> = {
  flask_paper: { voice: { pitch: 1.5, ms: 24 }, page: '#research .card', lines: [{ key: 'flask.paper.1', happy: true }, { key: 'flask.paper.2' }, { key: 'flask.paper.3', happy: true }] },
  flask_ra: { voice: { pitch: 0.74, ms: 40 }, page: '#research-assistant', lines: [{ key: 'flask.ra.1' }, { key: 'flask.ra.2' }, { key: 'flask.ra.3' }, { key: 'flask.ra.4' }] },
};
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
type Drift = { id: number; dx: number; size: number };
let drifts = 1;

export type FlaskPopupProps = {
  id: FlaskId;
  t: (key: string) => string;
  label: string;
  vw: number;
  vh: number;
  /** the flat house's pictures of it: <base>/<flask>_<face>; none in the 3D room, which holds up the real one */
  art?: { base: string; /** where it lies on the rug, px: it comes from there */ from?: { x: number; y: number; h: number } };
  onClose: () => void;
};

export default function FlaskPopup({ id, t, label, vw, vh, art, onClose }: FlaskPopupProps) {
  const { voice, lines, page } = STORY[id], sleepy = id === 'flask_ra';
  const slot = useRef<HTMLDivElement>(null), more = useRef<HTMLButtonElement>(null), body = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0); // the line it says
  const [asleep, setAsleep] = useState(sleepy);
  const [yawning, setYawning] = useState(false);
  const [saying, setSaying] = useState(false);
  const [shown, setShown] = useState(0);
  const [mouth, setMouth] = useState<Mouth>(0);
  const [blink, setBlink] = useState(false);
  const [drift, setDrift] = useState<Drift[]>([]);
  const line = lines[at]!, words = t(line.key), last = at === lines.length - 1;

  // ---- it wakes (with a yawn), then says its line, letter by letter
  const finish = useRef<(() => void) | null>(null); // the rest of its line at once
  const said = useRef(0); // lines begun since it opened: the first waits until it is up
  const [round, setRound] = useState(0);
  useEffect(() => {
    const timers: number[] = [], after = (ms: number, f: () => void) => timers.push(window.setTimeout(f, still() ? 0 : ms));
    let stop = () => {};
    const first = !said.current++, waking = sleepy && at === 0;
    setShown(0);
    let wait = first ? FLY_MS + 140 : 100;
    if (waking && !still()) {
      wait += first ? 700 : 0; // (it is seen asleep for a moment)
      after(wait, () => {
        setAsleep(false);
        setYawning(true);
      });
      wait += 620;
    }
    after(wait, () => {
      setAsleep(false);
      setYawning(false);
      setSaying(true);
      const done = () => {
        finish.current = null;
        setSaying(false);
        if (sleepy && last) after(900, () => setAsleep(true));
      };
      finish.current = () => {
        stop();
        setShown(words.length);
        setMouth(0);
        done();
      };
      stop = speak(words, voice, (n, m) => {
        setShown(n);
        setMouth(m);
      }, done);
    });
    return () => {
      timers.forEach(clearTimeout);
      stop();
      finish.current = null;
      setMouth(0);
      setSaying(false);
      setYawning(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, round]);
  const next = useCallback(() => {
    if (finish.current) return finish.current(); // still talking: the whole line first
    if (last) {
      setAt(0);
      setRound((n) => n + 1);
    } else setAt(at + 1);
  }, [at, last]);

  // ---- it blinks now and then
  useEffect(() => {
    if (still()) return;
    let timer = 0;
    const again = () => {
      timer = window.setTimeout(() => {
        setBlink(true);
        timer = window.setTimeout(() => {
          setBlink(false);
          again();
        }, 130);
      }, 1900 + Math.random() * 2600);
    };
    again();
    return () => clearTimeout(timer);
  }, []);
  const face = flaskFace({ asleep, yawning, happy: Boolean(line.happy), mouth, blink });
  useEffect(() => void Object.assign(flask, { face, asleep, talking: saying }), [face, asleep, saying]);
  useEffect(() => () => void Object.assign(flask, { face: 'rest', asleep: false, talking: false }), []);

  // ---- the excited one bubbles over, the sleeping one snores
  const bubbling = !sleepy, snoring = asleep;
  useEffect(() => {
    if (still() || !(bubbling || snoring)) return;
    let timer = 0;
    const one = () => {
      setDrift((all) => [...all.slice(-7), { id: drifts++, dx: bubbling ? Math.random() * 2 - 1 : 0.6 + Math.random() * 0.5, size: bubbling ? 0.5 + Math.random() * 0.75 : 0.8 + Math.random() * 0.4 }]);
      if (bubbling && flask.talking && Math.random() < 0.3) sound.play('flask-blup');
      timer = window.setTimeout(one, !bubbling ? 1050 : (flask.talking ? 300 : 900) + Math.random() * 500);
    };
    timer = window.setTimeout(one, bubbling ? FLY_MS : 260);
    return () => clearTimeout(timer);
  }, [bubbling, snoring]);

  // ---- the entry's real, prerendered words are its page while it is open
  useLayoutEffect(() => {
    const node = document.querySelector(page);
    if (!node || !slot.current) return;
    const home = document.createComment(`pf:${page}`);
    node.before(home);
    slot.current.append(node);
    return () => home.replaceWith(node);
  }, [page]);
  useLayoutEffect(() => {
    more.current?.focus({ preventScroll: true });
    const from = art?.from, el = body.current;
    if (!from || !el || still()) return;
    const r = heldFlask(vw, vh), k = from.h / r.height;
    el.animate(
      [{ transform: `translate(${from.x - r.left - r.width / 2}px, ${from.y - r.top - r.height * BASE}px) scale(${k}) rotate(-9deg)`, offset: 0 }, { transform: 'translate(0, 0) scale(1.03) rotate(1.5deg)', offset: 0.82 }, { transform: 'none', offset: 1 }],
      { duration: FLY_MS, easing: 'cubic-bezier(.3,.1,.25,1)' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const r = heldFlask(vw, vh);
  const picture = (name: string, rect: readonly number[], on: boolean) => (
    <picture key={name}>
      <source type="image/avif" srcSet={`${art!.base}/${name}.avif?v=${__ART_V__}`} />
      <img className="fl-frame" data-on={on || undefined} src={`${art!.base}/${name}.webp?v=${__ART_V__}`} alt="" draggable={false}
        style={{ left: `${rect[0]! * 100}%`, top: `${rect[1]! * 100}%`, width: `${(rect[2]! - rect[0]!) * 100}%`, height: `${(rect[3]! - rect[1]!) * 100}%` }} />
    </picture>
  );
  const others = sleepy ? ['talk_1', 'talk_2', 'blink', 'yawn'] : ['talk_1', 'talk_2', 'blink', 'happy', 'happy_talk'];
  return (
    <div className={art ? 'fl-popup' : 'fl-popup is-live'} role="dialog" aria-label={label} data-flask={id} data-face={face} data-asleep={asleep || undefined} data-saying={saying || undefined}>
      <div ref={body} className="fl-body" aria-hidden="true" style={{ left: r.left, top: r.top, width: r.width, height: r.height }}>
        {art && (
          <div className="fl-art">
            {picture(`${id}_rest`, [0, 0, 1, 1], true)}
            {others.map((n) => picture(`${id}_${n}`, FACE, face === n))}
          </div>
        )}
        {drift.map((d) => (
          <img key={d.id} className={bubbling ? 'fl-bubble' : 'fl-z'} src={`/art/house2d/flasks/${bubbling ? 'bubble' : 'z'}.webp?v=${__ART_V__}`} alt="" draggable={false}
            style={{ left: `${NECK[0] * 100}%`, top: `${NECK[1] * 100}%`, ['--dx' as string]: d.dx, ['--size' as string]: d.size }}
            onAnimationEnd={() => setDrift((all) => all.filter((q) => q.id !== d.id))} />
        ))}
      </div>
      <button type="button" className="btn btn-house btn-small house-closeup-back mb-leave" onClick={onClose}>
        {t('backToRoom')}
      </button>
      <div className="mb-side fl-side">
        <div className="mb-bubble">
          {/* all of it for assistive technology at once; the writing out is only for the eye */}
          <p className="sr-only" id="fl-said" aria-live="polite">{words}</p>
          <p aria-hidden="true" className="mb-line">
            {words.slice(0, shown)}
            <span className="mb-unsaid">{words.slice(shown)}</span>
          </p>
          <button ref={more} type="button" className="btn btn-house mb-write" onClick={next} aria-describedby="fl-said">
            {t(!last ? 'flask.more' : sleepy ? 'flask.wake' : 'flask.again')}
          </button>
        </div>
        <div ref={slot} className="fl-page" tabIndex={0} role="region" aria-label={label} />
      </div>
    </div>
  );
}

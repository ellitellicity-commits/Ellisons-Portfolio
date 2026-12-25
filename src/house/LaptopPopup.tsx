// The laptop's own popup (#100, owner 2026-12-22: no more panels at the side; each object shows its own words).
// On a wide window it is the laptop's screen itself: the view looks straight at the open laptop, and this lies
// exactly on its display, in the flat house and in the 3D room. On a smaller one it fills the window. On it: the
// owner's Java being typed, Planty Foods (#97), and the coursework: the real section's own part, moved here while it is open.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import LaptopScreen from './LaptopScreen';
import PlantGame from './PlantGame';
import './laptop.css';

export const SCREEN_W = 960, SCREEN_H = 600; // the display's own 16:10
export type Glass = { left: number; top: number; width: number };
const TAPE_SPEED = 48; // px a second: every name can be read as it passes
const OPENS_MS = 820; // the laptop opens and the view moves in on it, in both views

export default function LaptopPopup({ t, label, glass, focusId, onClose }: { t: (key: string) => string; label: string; /** where the display is in the window, px (none: too small to read there) */ glass?: Glass; focusId?: string; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null), slot = useRef<HTMLDivElement>(null);
  const [lit, setLit] = useState(false);
  const [held, setHeld] = useState(false); // the skills stand still
  const [playing, setPlaying] = useState(false);
  const [played, setPlayed] = useState(false); // (its stickers light up once, not after every round)
  const onPlaying = useCallback((p: boolean) => {
    setPlaying(p);
    if (p) setPlayed(true);
  }, []);
  // on a small window a round starts at the top, and its result comes back into view under the coursework
  const before = useRef(false);
  useLayoutEffect(() => {
    if (playing) root.current?.scrollTo({ top: 0 });
    else if (before.current) root.current?.querySelector('.pg')?.scrollIntoView({ block: 'center' });
    before.current = playing;
  }, [playing]);
  const placed = Boolean(glass);
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setLit(true), placed && !matchMedia('(prefers-reduced-motion: reduce)').matches ? OPENS_MS : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the real prerendered words move in while it is open, then go home
  useLayoutEffect(() => {
    const node = document.getElementById('coursework');
    if (!node || !slot.current) return;
    const home = document.createComment('pf:coursework');
    node.before(home);
    slot.current.append(node);
    node.querySelectorAll<HTMLElement>('.sticker').forEach((s, i) => s.style.setProperty('--i', String(i)));
    // the skills glide by like a stock ticker, round and round (owner, 2026-12-23): the real list, then two copies for the
    // eye alone, so the end is never seen; the one that was clicked on the lid starts in the middle
    const list = node.querySelector<HTMLElement>('.skill-list')!, tape = document.createElement('div'), roll = document.createElement('div');
    tape.className = 'lap-tape';
    roll.className = 'lap-roll';
    list.before(tape);
    tape.append(roll);
    roll.append(list);
    for (let i = 0; i < 2; i++) {
      const copy = list.cloneNode(true) as HTMLElement;
      copy.ariaHidden = 'true';
      copy.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
      roll.append(copy);
    }
    const long = list.offsetWidth, picked = focusId && focusId !== 'coursework' ? document.getElementById(focusId) : null; // a sticker's own line
    if (picked) picked.dataset.picked = '';
    const at = picked ? picked.offsetLeft + picked.offsetWidth / 2 - tape.clientWidth / 2 : 0;
    roll.style.setProperty('--secs', `${long / TAPE_SPEED}s`);
    roll.style.setProperty('--from', `${-(((at % long) + long) % long) / TAPE_SPEED}s`);
    return () => {
      if (picked) delete picked.dataset.picked;
      tape.replaceWith(list);
      home.replaceWith(node);
    };
  }, [focusId]);

  const style: CSSProperties | undefined = glass && { left: glass.left, top: glass.top, width: SCREEN_W, height: SCREEN_H, transform: `scale(${glass.width / SCREEN_W})` };
  return (
    <div ref={root} className={placed ? 'lap-popup is-placed' : 'lap-popup'} style={style} role="dialog" aria-label={label} tabIndex={-1} data-lit={lit || undefined} data-held={held || undefined} data-playing={playing || undefined} data-played={played || undefined}>
      <div className="lap-top">
        <span className="lap-dots" aria-hidden="true"><i /><i /><i /></span>
        <button type="button" className="btn btn-house btn-small lap-close" onClick={onClose}>
          {t('backToRoom')}
        </button>
      </div>
      <div className="lap-desk">
        {lit ? <LaptopScreen /> : <div className="lap-editor" />}
        <div ref={slot} className="lap-words">
          <button type="button" className="btn btn-house btn-small lap-close lap-hold" aria-pressed={held} onClick={() => setHeld(!held)}>{t('tape.pause')}</button>
        </div>
        <PlantGame t={t} onPlaying={onPlaying} />
      </div>
      <div className="lap-sheen" aria-hidden="true" />
    </div>
  );
}

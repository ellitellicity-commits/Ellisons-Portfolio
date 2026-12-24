// A repo's folder, open in the visitor's hands in the 3D room (#100, owner 2026-12-22, 3D only; the flat house keeps
// its carousel). The real section's own entry for that repo is moved here while it is open: its name, its directories and
// files on the left sheet, its README on the coloured one. The folder itself is the room's (src/room3d/folders.ts).
// Where the window is too small for two sheets side by side, they fill it, one under the other.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { COVER_MS, FLY_MS, READABLE, SIDE_H, SIDE_W, hand, held, liftMs, markOn, sheets, HERO } from './folder-place';
import Pelari from './Pelari';
import Replay from './Replay';
import SailCutscene from './SailCutscene';
import { sailsDue } from './sails-due';
import './folder.css';

type Props = {
  t: (key: string) => string;
  label: string;
  entryId: string;
  /** the folder in the room that these words belong to */
  id: string;
  vw: number;
  vh: number;
  onClose: () => void;
  /** the Runonrise folder: the special one */
  hero?: boolean;
  /** its mark is on it: it may open (room3d/folders.ts waits for this) */
  onSeal: (on: boolean) => void;
  sounds: { onSail: () => void; onLand: () => void };
};

export default function FolderPopup({ t, label, entryId, id, vw, vh, onClose, hero = false, onSeal, sounds }: Props) {
  const root = useRef<HTMLDivElement>(null), slot = useRef<HTMLElement>(null);
  const [sails, setSails] = useState(() => hero && sailsDue());
  const [lit, setLit] = useState(false);
  const [page, setPage] = useState<HTMLElement | null>(null); // the Runonrise folder's left page: where its intro's button goes
  // ms until it is in the visitor's hands: the last one goes back into the box first
  const [there] = useState(() => (hand.out && hand.out !== id ? hand.back : 0) + liftMs(hero) + FLY_MS);
  const [wait, setWait] = useState(there); // ms until the sails start
  useLayoutEffect(() => {
    root.current?.focus({ preventScroll: true });
    onSeal(!sails);
    return () => onSeal(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // it comes out and opens; its words are there once the folder itself says it is open, not by the clock: on a slow
  // computer, or with the last one still on its way back, they lay there before it was (owner, 2026-12-24). They are
  // never held back for good.
  useEffect(() => {
    if (sails) return;
    const last = performance.now() + there + COVER_MS + 4000, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let next = 0;
    const look = () => {
      if (still || hand.open === id || performance.now() > last) setLit(true);
      else next = requestAnimationFrame(look);
    };
    look();
    return () => cancelAnimationFrame(next);
  }, [sails, there, id]);
  useLayoutEffect(() => {
    const node = document.getElementById(entryId);
    if (!node || !slot.current) return;
    const home = document.createComment(`pf:${entryId}`), files = node.querySelector<HTMLDetailsElement>('details.files');
    const was = files?.open;
    node.before(home);
    slot.current.append(node);
    if (files) files.open = true;
    const by = node.querySelector('.rr-link'), again = document.createElement('span');
    if (by) {
      again.className = 'rr-again';
      by.after(again);
      setPage(again);
    }
    return () => {
      again.remove();
      if (files) files.open = was!;
      home.replaceWith(node);
    };
  }, [entryId]);

  const Pages = hero ? 'div' : 'ul'; // a repo's entry is an item of a list; the Runonrise card is not
  const h = held(vw, vh), at = sheets(h), placed = at.files.width >= READABLE;
  const px = (n: number) => `${Math.round(n * 10) / 10}px`;
  const style = placed
    ? ({ '--l': px(at.files.left), '--r': px(at.readme.left), '--t': px(at.files.top), '--w': px(at.files.width), '--h': px(at.files.height) } as CSSProperties)
    : undefined;
  return (
    <div ref={root} className={`fold-popup${placed ? ' is-placed' : ''}${hero ? ' is-hero' : ''}`} style={style} role="dialog" aria-label={label} tabIndex={-1} data-lit={lit || undefined}>
      <button type="button" className="btn btn-house btn-small house-closeup-back fold-back" onClick={onClose}>
        {t('putBack')}
      </button>
      {/* inside the folder, on its left page (owner, 2026-12-23), in a colour of its own */}
      {page && lit && !sails && createPortal(
        <Replay
          t={t}
          of={HERO}
          className="is-page"
          onClick={() => {
            root.current?.focus({ preventScroll: true }); // (the button goes)
            setLit(false);
            setWait(COVER_MS + 60); // the folder shuts, and the sails come
            setSails(true);
            onSeal(false);
          }}
        />,
        page,
      )}
      <Pages ref={slot as never} className="fold-pages plain-list" />
      {/* Pelari, Runonrise's mascot, sits on the open folder's top edge */}
      {hero && lit && placed && (
        <Pelari t={t} className="fold-rise is-beside" m={Math.min(76, (h.y - (SIDE_H / 2) * h.px - 20) / 1.55)} style={{ left: h.x - SIDE_W * h.px * 0.2, top: h.y - (SIDE_H / 2) * h.px }} />
      )}
      {sails && (
        <SailCutscene
          at={markOn(h)}
          wait={wait}
          {...sounds}
          onDone={() => {
            setSails(false);
            onSeal(true);
          }}
        />
      )}
    </div>
  );
}

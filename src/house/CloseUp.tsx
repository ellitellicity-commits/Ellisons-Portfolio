// The drill-in close-up (#50; owner, 2026-12-11: "it is kind of hard to reach into other files").
// Clicking the folder box cuts to a Blender close-up of it with the folders raised in a staircase
// (art/scripts/render_closeup.py), and each folder's band becomes a big button with its name on it.
// The desk (#50) works the same way: both papers, the laptop and each of its stickers.
// Loaded on demand (the house's first view never needs it). Back to the room (or Escape, handled with
// the house's other keys) goes back.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { HouseObject } from './objects';
import type { TrophyFrames } from './trophies-motion';
import { floating } from './folder-place';

export type CloseUpProps = {
  /** /art/house2d/<mood>/<artboard>/closeup_<name>, without the width and extension */
  file: string;
  width: number;
  /** part id -> [x0, y0, x1, y1] in thousandths of the frame (the frame is the room's, same size) */
  parts: Record<string, number[]>;
  objects: HouseObject[];
  sw: number;
  sh: number;
  /** where the stage is in the window, px */
  left?: number;
  top?: number;
  back: string;
  onPick: (o: HouseObject, el: HTMLElement) => void;
  onBack: () => void;
  /** the part to focus on entry or on return from a panel */
  focusId?: string;
  /** each part's own silhouette (scripts/compose-closeups.ts): its rect in thousandths; the file is
   *  <maskBase>__<part>.webp. Its hover and focus ring follows the part's shape, not a box. */
  masks?: Record<string, number[]>;
  maskBase?: string;
  /** names under the parts, not over them (the trophies: their plates and faces stay clear) */
  namesBelow?: boolean;
  /** moves drawn over the picture (the trophies): each frame's rect in fractions; the files are in <frameBase>/ */
  frames?: Record<string, number[]>;
  frameBase?: string;
  /** the part whose panel is open (null: none) */
  open?: string | null;
  /** the 3D room is on and its camera goes there itself: no picture, only the buttons, once it has arrived */
  live?: boolean;
  /** the part the pointer or the focus is on (null: none) */
  onHot?: (id: string | null) => void;
};

export default function CloseUp({ file, width, parts: flat, objects, sw, sh, left = 0, top = 0, back, onPick, onBack, focusId, masks: flatMasks, maskBase, namesBelow, frames, frameBase, open = null, live, onHot }: CloseUpProps) {
  const list = useRef<HTMLUListElement>(null);
  const box = live && Boolean(flat.folder_01); // the folder box in the 3D room
  // (there the real folders float over it in rows, and their buttons with them)
  const rows = useMemo(() => (box ? floating(innerWidth, innerHeight) : null), [box, sw, sh, left, top]);
  const parts = useMemo(() => {
    if (!rows) return flat;
    const at = (x: number, y: number) => [((x - left) / sw) * 1000, ((y - top) / sh) * 1000];
    return Object.fromEntries(Object.keys(flat).sort().map((id, k) => {
      const f = rows.at[k]!;
      return [id, [...at(f.x - f.w / 2, f.y - f.h / 2), ...at(f.x + f.w / 2, f.y + f.h / 2)]];
    }));
  }, [rows, flat, sw, sh, left, top]);
  const masks = flatMasks;
  const [hot, setHot] = useState<string | null>(null);
  useEffect(() => onHot?.(hot), [hot, onHot]);
  useEffect(() => () => onHot?.(null), [onHot]);
  // ---- the trophies' own moves: every frame is in the page from the start, so none is fetched mid-move
  const moves = frames && frameBase && !live ? frames : null;
  const [frame, setFrame] = useState<string | null>(null);
  const [motion, setMotion] = useState<TrophyFrames | null>(null);
  const moving = Boolean(moves);
  useEffect(() => {
    if (!moving) return;
    let made: TrophyFrames | null = null, gone = false;
    void import('./trophies-motion').then((m) => {
      if (!gone) setMotion((made = new m.TrophyFrames(setFrame)));
    });
    return () => {
      gone = true;
      made?.dispose();
      setMotion(null);
      setFrame(null);
    };
  }, [moving]);
  useEffect(() => motion?.hot(hot), [motion, hot]);
  useEffect(() => motion?.present(open), [motion, open]);
  // the laptop is open: its own popup lies on its screen (House.tsx, PanelView)
  const laptop = open === 'desk_laptop' || Boolean(open?.startsWith('sticker_'));
  const ring = hot && masks?.[hot] && maskBase ? masks[hot] : null;
  // top to bottom, the way the eye reads down it (a part inside another, a sticker on the laptop, comes
  // after it, so it sits on top and takes the tap)
  const items = objects.filter((o) => parts[o.id]).sort((a, b) => parts[a.id]![1]! - parts[b.id]![1]!);
  const rects = items.map((o) => parts[o.id]!);
  // names under the parts; where neighbours stand too close for that (the trophies on a phone), every
  // other name goes above its part instead, so no two share a row
  const byX = namesBelow ? [...rects].sort((a, b) => a[0]! + a[2]! - b[0]! - b[2]!) : [];
  const gap = Math.min(...byX.slice(1).map((r, i) => ((r[0]! + r[2]! - byX[i]![0]! - byX[i]![2]!) / 2000) * sw));
  const stagger = gap < 132;
  const inside = (r: number[], q: number[]) => r !== q && r[0]! >= q[0]! && r[1]! >= q[1]! && r[2]! <= q[2]! && r[3]! <= q[3]!;

  useEffect(() => {
    if (open) return; // (a link led here: its popup is up already, and has the focus)
    // (opened from the box itself, not from one of its parts: the first one)
    const el = (focusId && list.current?.querySelector<HTMLButtonElement>(`[data-id="${focusId}"]`)) || list.current?.querySelector('button');
    el?.focus({ preventScroll: true });
  }, [focusId]);

  const onKey = (e: KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const all = [...(list.current?.querySelectorAll('button') ?? [])];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    const by = keys[e.key]! * (rows && /Up|Down/.test(e.key) ? rows.cols : 1); // (in rows, up and down go to the row above or below)
    all[(i + by + all.length) % all.length]?.focus();
  };

  return (
    <div className={`house-closeup${live ? ' is-live' : ''}${rows ? ' is-rows' : ''}`} data-laptop={laptop || undefined} onKeyDown={onKey}>
      {!live && <picture>
        <source type="image/avif" srcSet={`${file}-${width}.avif?v=${__ART_V__}`} />
        <img className="house-closeup-art" src={`${file}-${width}.webp?v=${__ART_V__}`} alt="" draggable={false} decoding="async" />
      </picture>}
      {moves && Object.entries(moves).map(([id, r]) => (
        <picture key={id}>
          <source type="image/avif" srcSet={`${frameBase}/${id}-${width}.avif?v=${__ART_V__}`} />
          <img
            className="house-closeup-frame"
            data-frame={id}
            data-on={frame === id || (frame === 'desk_laptop__open' && id === 'desk_laptop__open_4') || undefined /* (it stays under the view that fades in) */}
            src={`${frameBase}/${id}-${width}.webp?v=${__ART_V__}`}
            alt=""
            draggable={false}
            style={{ left: r[0]! * sw, top: r[1]! * sh, width: (r[2]! - r[0]!) * sw, height: (r[3]! - r[1]!) * sh }}
          />
        </picture>
      ))}
      {ring && moves && open !== hot && !frame && (
        <div
          key={hot}
          className={`house-glint${hot!.startsWith('papers_') ? ' is-paper' : ''}`}
          style={{ left: (ring[0]! / 1000) * sw, top: (ring[1]! / 1000) * sh, width: ((ring[2]! - ring[0]!) / 1000) * sw, height: ((ring[3]! - ring[1]!) / 1000) * sh, ['--m' as string]: `url(${maskBase}__${hot}.webp?v=${__ART_V__})` }}
        />
      )}
      {/* (while the part moves, its outline at rest would stand empty: it comes back as the part settles) */}
      {ring && !live && !frame?.startsWith(hot!) && !laptop && (
        <img
          key={`ring-${hot}`}
          className="house-closeup-ring"
          src={`${maskBase}__${hot}.webp?v=${__ART_V__}`}
          alt=""
          draggable={false}
          style={{ left: (ring[0]! / 1000) * sw, top: (ring[1]! / 1000) * sh, width: ((ring[2]! - ring[0]!) / 1000) * sw, height: ((ring[3]! - ring[1]!) / 1000) * sh }}
        />
      )}
      <ul ref={list} className="house-closeup-parts">
        {items.map((o) => {
          const r = parts[o.id]!;
          const [x0, y0, x1, y1] = r.map((v) => v / 1000) as [number, number, number, number];
          // at least 44 px each way: a part a little smaller grows evenly about its centre
          const w = Math.max(44, (x1 - x0) * sw), h = Math.max(44, (y1 - y0) * sh);
          const [name, rest] = o.label.split(' · ') as [string, string];
          const short = name.replace(/ (folder|trophy)$/, '');
          // where its name goes: above a part that holds others (the laptop, clear of its stickers);
          // only on hover or focus for a part inside another (a sticker: too small to name them all)
          const holds = rects.some((q) => inside(q, r));
          const tag = rows ? 'is-front' : holds ? 'is-above' : rects.some((q) => inside(r, q)) ? 'is-hover' : namesBelow ? (stagger && byX.indexOf(r) % 2 === 1 ? 'is-below is-up' : 'is-below') : '';
          // the laptop's name steps aside while one of its stickers shows its own there
          const quiet = holds && hot && hot !== o.id && parts[hot] && inside(parts[hot]!, r) ? ' is-quiet' : '';
          return (
            <li key={o.id}>
              <button
                type="button"
                data-id={o.id}
                className={`house-closeup-part ${tag}${quiet}${masks?.[o.id] || live ? ' has-shape' : ''}`}
                onPointerEnter={() => setHot(o.id)}
                onPointerLeave={() => setHot((h) => (h === o.id ? null : h))}
                onFocus={() => setHot(o.id)}
                onBlur={() => setHot((h) => (h === o.id ? null : h))}
                style={{ left: ((x0 + x1) / 2) * sw - w / 2, width: w, top: ((y0 + y1) / 2) * sh - h / 2, height: h }}
                onClick={(e) => onPick(o, e.currentTarget)}
              >
                <span className="house-closeup-name">{short}</span>
                <span className="sr-only">{`${name.slice(short.length)} · ${rest}`}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn btn-house btn-small house-closeup-back" onClick={onBack}>
        {back}
      </button>
    </div>
  );
}

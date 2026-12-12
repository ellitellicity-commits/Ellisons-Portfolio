// The drill-in close-up (#50; owner, 2026-12-11: "it is kind of hard to reach into other files").
// Clicking the folder box cuts to a Blender close-up of it with the folders raised in a staircase
// (art/scripts/render_closeup.py), and each folder's band becomes a big button with its name on it.
// The desk (#50) works the same way: both papers, the laptop and each of its stickers.
// Loaded on demand (the house's first view never needs it). Back to the room (or Escape, handled with
// the house's other keys) goes back.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { HouseObject } from './objects';

export type CloseUpProps = {
  /** /art/house2d/<mood>/<artboard>/closeup_<name>, without the width and extension */
  file: string;
  width: number;
  /** part id -> [x0, y0, x1, y1] in thousandths of the frame (the frame is the room's, same size) */
  parts: Record<string, number[]>;
  objects: HouseObject[];
  sw: number;
  sh: number;
  back: string;
  onPick: (o: HouseObject, el: HTMLElement) => void;
  onBack: () => void;
  /** the part to focus on entry or on return from a panel */
  focusId?: string;
};

export default function CloseUp({ file, width, parts, objects, sw, sh, back, onPick, onBack, focusId }: CloseUpProps) {
  const list = useRef<HTMLUListElement>(null);
  // top to bottom, the way the eye reads down it (a part inside another, a sticker on the laptop, comes
  // after it, so it sits on top and takes the tap)
  const items = objects.filter((o) => parts[o.id]).sort((a, b) => parts[a.id]![1]! - parts[b.id]![1]!);
  const rects = items.map((o) => parts[o.id]!);
  const inside = (r: number[], q: number[]) => r !== q && r[0]! >= q[0]! && r[1]! >= q[1]! && r[2]! <= q[2]! && r[3]! <= q[3]!;

  useEffect(() => {
    const el = list.current?.querySelector<HTMLButtonElement>(focusId ? `[data-id="${focusId}"]` : 'button');
    el?.focus({ preventScroll: true });
  }, [focusId]);

  const onKey = (e: KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (!(e.key in keys)) return;
    e.preventDefault();
    const all = [...(list.current?.querySelectorAll('button') ?? [])];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[(i + keys[e.key]! + all.length) % all.length]?.focus();
  };

  return (
    <div className="house-closeup" onKeyDown={onKey}>
      <picture>
        <source type="image/avif" srcSet={`${file}-${width}.avif`} />
        <img className="house-closeup-art" src={`${file}-${width}.webp`} alt="" draggable={false} decoding="async" />
      </picture>
      <ul ref={list} className="house-closeup-parts">
        {items.map((o) => {
          const r = parts[o.id]!;
          const [x0, y0, x1, y1] = r.map((v) => v / 1000) as [number, number, number, number];
          // at least 44 px each way: a part a little smaller grows evenly about its centre
          const w = Math.max(44, (x1 - x0) * sw), h = Math.max(44, (y1 - y0) * sh);
          const [name, rest] = o.label.split(' · ') as [string, string];
          const short = name.replace(/ folder$/, '');
          // where its name goes: above a part that holds others (the laptop, clear of its stickers);
          // only on hover or focus for a part inside another (a sticker: too small to name them all)
          const tag = rects.some((q) => inside(q, r)) ? 'is-above' : rects.some((q) => inside(r, q)) ? 'is-hover' : '';
          return (
            <li key={o.id}>
              <button
                type="button"
                data-id={o.id}
                className={`house-closeup-part ${tag}`}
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

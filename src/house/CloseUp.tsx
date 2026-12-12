// The drill-in close-up (#50; owner, 2026-12-11: "it is kind of hard to reach into other files").
// Clicking the folder box cuts to a Blender close-up of it with the folders raised in a staircase
// (art/scripts/render_closeup.py), and each folder's band becomes a big button with its name on it.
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
  // back to front: the top of the stack first, the way the eye reads down it
  const items = objects.filter((o) => parts[o.id]).sort((a, b) => parts[a.id]![1]! - parts[b.id]![1]!);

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
          const [x0, y0, x1, y1] = parts[o.id]!.map((v) => v / 1000) as [number, number, number, number];
          const h = Math.max(44, (y1 - y0) * sh); // at least 44 px: a band a little shorter grows evenly
          const [name, rest] = o.label.split(' · ') as [string, string];
          return (
            <li key={o.id}>
              <button
                type="button"
                data-id={o.id}
                className="house-closeup-part"
                style={{ left: x0 * sw, width: (x1 - x0) * sw, top: ((y0 + y1) / 2) * sh - h / 2, height: h }}
                onClick={(e) => onPick(o, e.currentTarget)}
              >
                <span className="house-closeup-name">{name.replace(/ folder$/, '')}</span>
                <span className="sr-only">{` folder · ${rest}`}</span>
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

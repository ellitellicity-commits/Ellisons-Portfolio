// The folder carousel (owner, 2026-12-12, #50): "I don't like how the files are just floating in one
// line; we should blur the screen, and then like a carousel, users will be able to scroll or press
// left or right to see which folder they want."
// The room blurs behind it (House.tsx); one folder at a time sits in the middle, its neighbours
// smaller at the sides. Left and right (the arrow buttons, the arrow keys, a scroll or a swipe) move
// along; a click on the middle folder opens it, a click on a neighbour brings it to the middle.
// Each folder is a Blender render (art/scripts/render_folder_cards.py); its name is real text.
// Loaded on demand. Back to the room (or Escape, with the house's other keys) goes back.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { HouseObject } from './objects';
import { HERO, openArt } from './folder-place';
import Pelari from './Pelari';
import Replay from './Replay';
import { sailsDue } from './sails-due';

export type FolderCarouselProps = {
  /** the folders, front of the box to back */
  items: HouseObject[];
  /** /art/house2d/<mood>/folders, the card files are <id>-640.(avif|webp) */
  dir: string;
  startId?: string;
  label: string;
  back: string;
  prev: string;
  next: string;
  onPick: (o: HouseObject, el: HTMLElement) => void;
  onBack: () => void;
  onMove?: () => void;
  t: (key: string) => string;
  /** a panel is open over it */
  busy: boolean;
  /** the sails are playing: Pelari is with them */
  sailing: boolean;
  /** play the Runonrise folder's opening again, over this card */
  onReplay: (card: HTMLElement) => void;
};

export default function FolderCarousel({ items, dir, startId, label, back, prev, next, onPick, onBack, onMove, t, busy, sailing, onReplay }: FolderCarouselProps) {
  const [index, setIndex] = useState(() => Math.max(0, items.findIndex((o) => o.id === startId)));
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const wheel = useRef(0);
  const swipe = useRef<{ x: number; id: number } | null>(null);
  const n = items.length;

  const go = (to: number, focus = true) => {
    const i = Math.min(n - 1, Math.max(0, to));
    if (i === index) return;
    setIndex(i);
    onMove?.();
    if (focus) requestAnimationFrame(() => cards.current[i]?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (!busy) cards.current[index]?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // the picture of the one in front, open, so that it is there when it is asked for
  const front = items[index]?.id ?? HERO;
  useEffect(() => {
    new Image().src = openArt(front);
  }, [front]);

  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (step) go(index + step);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(n - 1);
    else return;
    e.preventDefault();
  };

  return (
    <div
      className="house-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onKeyDown={onKey}
      onWheel={(e) => {
        // a scroll (either way) moves one folder, then waits a moment, so one flick is one folder
        const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
        const now = Date.now();
        if (Math.abs(d) < 8 || now - wheel.current < 320) return;
        wheel.current = now;
        go(index + Math.sign(d), false);
      }}
      onPointerDown={(e) => {
        if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, id: e.pointerId };
      }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (s && s.id === e.pointerId && Math.abs(e.clientX - s.x) > 40) go(index + (e.clientX < s.x ? 1 : -1), false);
      }}
    >
      <ul className="house-carousel-track">
        {items.map((o, i) => {
          const d = i - index;
          const [name, rest] = o.label.split(' · ') as [string, string];
          const short = name.replace(/ folder$/, '');
          return (
            <li key={o.id} className="house-carousel-item" data-d={Math.max(-3, Math.min(3, d))} style={{ ['--d' as string]: d }} aria-hidden={Math.abs(d) > 1 || undefined}>
              <button
                ref={(el) => {
                  cards.current[i] = el;
                }}
                type="button"
                data-id={o.id}
                className={`house-carousel-card${o.id === HERO ? ' is-hero' : ''}`}
                tabIndex={d === 0 ? 0 : -1}
                aria-current={d === 0 || undefined}
                onClick={(e) => (d === 0 ? onPick(o, e.currentTarget) : go(i))}
              >
                <picture>
                  <source type="image/avif" srcSet={`${dir}/${o.id}-640.avif?v=${__ART_V__}`} />
                  <img src={`${dir}/${o.id}-640.webp?v=${__ART_V__}`} alt="" draggable={false} decoding="async" loading={Math.abs(d) > 2 ? 'lazy' : 'eager'} />
                </picture>
                {o.id === HERO && <span className="house-carousel-gleam" aria-hidden="true" />}
                <span className="house-carousel-name">{short}</span>
                <span className="sr-only">{`${name.slice(short.length)} · ${rest} (${i + 1} of ${n})`}</span>
              </button>
              {/* (Pelari comes with the sails: before they have played it is not there yet) */}
              {o.id === HERO && d === 0 && !sailing && !sailsDue() && <Pelari t={t} className="is-over" m={64} quiet={busy} />}
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn btn-house house-carousel-step is-prev" aria-label={prev} disabled={index === 0} onClick={() => go(index - 1)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <button type="button" className="btn btn-house house-carousel-step is-next" aria-label={next} disabled={index === n - 1} onClick={() => go(index + 1)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {items[index]?.id === HERO && !busy && !sailing && !sailsDue() && (
        <Replay
          t={t}
          of={HERO}
          className="is-count"
          onClick={() => {
            const card = cards.current[index]!;
            card.focus({ preventScroll: true }); // (the button goes)
            onReplay(card);
          }}
        />
      )}
      <p className="house-carousel-count" aria-live="polite">
        {index + 1} / {n}
      </p>
      <button type="button" className="btn btn-house btn-small house-closeup-back" onClick={onBack}>
        {back}
      </button>
    </div>
  );
}

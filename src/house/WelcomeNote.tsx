// The welcome note off the wall (#46; owner, 2026-12-12: "a transition of the welcome note coming
// in, and THEN blending into the scene, and it gets popped OUT again when clicked"). The paper flies
// in on arrival with the name, the role line and the whole About intro as real text; it shrinks back
// onto its place on the wall (the room render's note takes over) at the first touch, Escape or a move
// to an object; the note on the wall pops it out again. Choppy steps, like the room's cartoon motion.
// House.tsx holds the state; this draws the paper and plays the moves. Loaded on demand.
import { useLayoutEffect, type CSSProperties, type RefObject } from 'react';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export type NoteMove = 'arrive' | 'pop' | 'settle';

export type WelcomeNoteProps = {
  move: NoteMove | null;
  name: string;
  role: string;
  intro: string;
  label: string;
  pin: string;
  style: CSSProperties;
  elRef: RefObject<HTMLDivElement | null>;
  /** the note's place on the wall, in client pixels */
  wall: () => { x: number; y: number; w: number; h: number } | null;
  onSettle: () => void;
  onDone: (move: NoteMove) => void;
};

export default function WelcomeNote({ move, name, role, intro, label, pin, style, elRef, wall, onSettle, onDone }: WelcomeNoteProps) {
  useLayoutEffect(() => {
    const el = elRef.current;
    if (!move) return;
    if (move === 'pop') requestAnimationFrame(() => el?.focus({ preventScroll: true }));
    if (!el || reducedMotion()) {
      onDone(move);
      return;
    }
    const toWall = () => {
      const w = wall(), b = el.getBoundingClientRect();
      if (!w || !b.width) return 'scale(0.2)';
      return `translate(${w.x - b.left}px, ${w.y - b.top}px) scale(${w.w / b.width}, ${w.h / b.height})`;
    };
    const steps = { duration: 420, easing: 'steps(5, end)' };
    const a =
      move === 'arrive'
        ? el.animate([{ transform: `translateY(${window.innerHeight}px) rotate(-9deg)` }, { transform: 'none' }], { duration: 640, delay: 450, easing: 'steps(6, end)', fill: 'backwards' })
        : move === 'pop'
          ? el.animate([{ transform: toWall(), opacity: 0.5 }, { transform: 'none', opacity: 1 }], { ...steps, fill: 'backwards' })
          : el.animate([{ transform: 'none', opacity: 1 }, { transform: toWall(), opacity: 0.6 }], { ...steps, fill: 'forwards' });
    a.onfinish = () => onDone(move);
    return () => {
      a.onfinish = null;
      if (move !== 'settle') a.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [move]);

  return (
    <div ref={elRef} className="house-note-pop" role="region" aria-label={label} tabIndex={-1} style={style} onClick={onSettle}>
      <p className="house-note-name" aria-hidden="true">
        {name}
      </p>
      <p className="house-note-role">{role}</p>
      <p className="house-note-intro">{intro}</p>
      <button
        type="button"
        className="house-note-pin"
        onClick={(e) => {
          e.stopPropagation();
          onSettle();
        }}
      >
        {pin}
      </button>
    </div>
  );
}

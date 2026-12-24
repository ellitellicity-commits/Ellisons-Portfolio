// "Play the intro again?" (owner, 2026-12-23): each intro plays by itself once a visit (the Runonrise folder's sails, the four
// project blocks); once it is over this pops up beside it, and a click plays it again. Never under reduced motion, where there
// is no intro to play.
import type { CSSProperties } from 'react';
import './replay.css';

type Props = { t: (key: string) => string; className?: string; style?: CSSProperties; /** whose intro: each has a colour of its own (owner, 2026-12-23) */ of: string; onClick: () => void };

export default function Replay({ t, className = '', style, of, onClick }: Props) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  return (
    <button type="button" className={`btn btn-small replay ${className}`} data-of={of} style={style} onClick={onClick}>
      {t('intro.again')}
    </button>
  );
}

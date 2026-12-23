// "Play the intro again?" (owner, 2026-12-23): each intro plays by itself once a visit (the Runonrise folder's sails, the four
// project blocks); once it is over this pops up beside it, and a click plays it again. Never under reduced motion, where there
// is no intro to play.
import type { CSSProperties } from 'react';
import './replay.css';

export default function Replay({ t, className = '', style, onClick }: { t: (key: string) => string; className?: string; style?: CSSProperties; onClick: () => void }) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  return (
    <button type="button" className={`btn btn-house btn-small replay ${className}`} style={style} onClick={onClick}>
      {t('intro.again')}
    </button>
  );
}

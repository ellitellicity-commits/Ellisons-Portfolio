// "Show names" (#50): one tag per object, nudged up where two would overlap (the desk's three items).
// Loaded on demand: only someone who turns the names on needs it.
import type { HouseObject } from './objects';
import type { Pt } from './quad';

export type NameTagsProps = {
  objects: HouseObject[];
  anchorOf: (o: HouseObject) => Pt | null;
  labelOf: (o: HouseObject) => string;
  /** a tag that hangs under its object instead of above it (the welcome note, under the name sign) */
  labelBelow: (o: HouseObject) => boolean;
  sw: number;
  sh: number;
  /** the stage's left edge and the screen's width: a tag near the edge moves in */
  left: number;
  vw: number;
};

export default function NameTags({ objects, anchorOf, labelOf, labelBelow, sw, sh, left, vw }: NameTagsProps) {
  const placed: { o: HouseObject; x: number; y: number; text: string; w: number }[] = [];
  const tags = objects
    .map((o) => ({ o, a: anchorOf(o), text: o.id === 'toybox' ? labelOf(o).split(' · ')[0]! : (labelOf(o).split(' · ')[1] ?? labelOf(o)) }))
    .filter((t): t is { o: HouseObject; a: Pt; text: string } => Boolean(t.a))
    .sort((p, q) => q.a[1] - p.a[1]); // lowest first, so the ones above move up out of the way
  const H = 34; // a tag's height with a little air (13 px text, 8 px padding)
  for (const { o, a, text } of tags) {
    const w = text.length * 7.6 + 28;
    const x = Math.min(Math.max(a[0] * sw, -left + w / 2 + 8), vw - left - w / 2 - 8);
    let y = a[1] * sh;
    for (let n = 0; n < 6 && placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(p.y - y) < H); n++) y -= H;
    placed.push({ o, x, y, text, w });
  }
  return (
    <>
      {placed.map(({ o, x, y, text }) => (
        <div key={o.id} className={labelBelow(o) ? 'house-label is-name is-below' : 'house-label is-name'} aria-hidden="true" style={{ left: x, top: y }}>
          {text}
        </div>
      ))}
    </>
  );
}

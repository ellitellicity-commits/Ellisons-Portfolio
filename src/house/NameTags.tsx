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
  /** no tag's place is higher than this (the top bar) */
  min: number;
  /** the full name shown at the thing in hand: the tags keep clear of it */
  hot: { x: number; y: number; w: number; below: boolean } | null;
};

export default function NameTags({ objects, anchorOf, labelOf, labelBelow, sw, sh, left, vw, min, hot }: NameTagsProps) {
  const placed: { o?: HouseObject; x: number; y: number; text?: string; w: number; below: boolean }[] = hot ? [hot, { ...hot, y: hot.y - (hot.w >= vw - 16 ? 17 : 0) }] : []; // (one as wide as the screen has two lines)
  const tags = objects
    .map((o) => ({ o, a: anchorOf(o), text: o.id === 'toybox' ? labelOf(o).split(' · ')[0]! : (labelOf(o).split(' · ')[1] ?? labelOf(o)) }))
    .filter((t): t is { o: HouseObject; a: Pt; text: string } => Boolean(t.a))
    // lowest first, so the ones above move up out of the way; those that hang under their object last: they move down
    .sort((p, q) => Number(labelBelow(p.o)) - Number(labelBelow(q.o)) || q.a[1] - p.a[1]);
  const H = 34; // a tag's height with a little air (13 px text, 8 px padding)
  for (const { o, a, text } of tags) {
    const w = text.length * 7.6 + 28;
    const x = Math.min(Math.max(a[0] * sw, -left + w / 2 + 8), vw - left - w / 2 - 8);
    const below = labelBelow(o);
    const y0 = below ? a[1] * sh : Math.max(a[1] * sh, min);
    const middle = (t: { y: number; below: boolean }) => t.y + (t.below ? 1 : -1) * (10 + H / 2); // (10: house.css)
    const free = (y: number) => !placed.some((p) => Math.abs(p.x - x) < (p.w + w) / 2 && Math.abs(middle(p) - middle({ y, below })) < H);
    // the nearest free place: up first (down for one that hangs under its object), then the other way; on a phone, where many
    // are close together, whichever way is nearer, so no name ends up far from its thing or runs out of wall (2026-12-25)
    const steps = Array.from({ length: vw < 600 ? 48 : 6 }, (_, i) => ((i + 1) * H) / (vw < 600 ? 4 : 2));
    const ups = steps.map((d) => y0 - d).filter((y) => y >= min), downs = steps.map((d) => y0 + d);
    const ways = vw < 600 ? steps.flatMap((d) => (y0 - d >= min ? [y0 - d, y0 + d] : [y0 + d])) : below ? downs : [...ups, ...downs];
    const y = [y0, ...ways].find(free) ?? y0;
    placed.push({ o, x, y, text, w, below });
  }
  return (
    <>
      {placed.map(({ o, x, y, text, below }) => o && (
        <div key={o.id} className={below ? 'house-label is-name is-below' : 'house-label is-name'} aria-hidden="true" style={{ left: x, top: y }}>
          {text}
        </div>
      ))}
    </>
  );
}

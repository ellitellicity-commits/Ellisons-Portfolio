// The Portfolio Forge folder on the front door, opened (owner, 2026-12-23, #125): the plan of the house, unrolled. Every
// place in the house is on it, numbered, with a list beside it: choosing either goes straight there, and what a visitor
// has found is ticked. A second sheet tells how the house was built. The words are the page's own section, moved here
// while it is open; the drawing is the Blender room from above (art/scripts/render_blueprint.py).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import plan from '../generated/blueprint.json';
import { foundSoFar } from './found';
import { sound } from './sound';
import './blueprint.css';

type Props = {
  /** the first time in a visit: the places light up one after the other, on the plan and in the list */
  tour: boolean;
  t: (key: string) => string;
  title: string;
  onGo: (place: string) => void;
  onClose: () => void;
};
const PINS = plan.pins as unknown as Record<string, [number, number]>;

/** The place whose row has the keyboard's focus: it stays marked when the pointer goes. */
const focused = () => document.activeElement?.closest<HTMLElement>('.bp-places > li')?.dataset.to ?? null;

export default function BlueprintPopup({ tour, t, title, onGo, onClose }: Props) {
  const slot = useRef<HTMLDivElement>(null);
  const [places, setPlaces] = useState<string[]>([]);
  const [hot, setHot] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'where' | 'built'>('where');
  const [found] = useState(foundSoFar);
  const go = useRef(onGo);
  const round = useRef(0); // the tour's timer
  go.current = onGo;

  useLayoutEffect(() => {
    const node = document.getElementById('blueprint'), at = slot.current;
    if (!node || !at) return;
    const home = document.createComment('pf:blueprint');
    node.before(home);
    at.append(node);
    const rows = [...node.querySelectorAll<HTMLElement>('.bp-places > li')];
    setPlaces(rows.map((li) => li.dataset.to!));
    const ticks = rows.flatMap((li) => {
      if (!found.includes(li.dataset.to!)) return [];
      li.dataset.found = '';
      const tick = document.createElement('span');
      tick.className = 'bp-tick';
      tick.innerHTML = '<i aria-hidden="true"></i>';
      tick.append(Object.assign(document.createElement('span'), { className: 'sr-only', textContent: ` (${t('plan.tick')})` }));
      li.append(tick);
      return [tick];
    });
    // (as the focus leaves a row it is on nothing yet, and then on the next one)
    const placeOf = (e: Event) => (e.target as Element).closest<HTMLElement>('.bp-places > li')?.dataset.to ?? null;
    const click = (e: MouseEvent) => {
      const to = (e.target as Element).closest('a') && placeOf(e);
      if (!to || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
      e.preventDefault();
      go.current(to);
    };
    let mine: string | null = null;
    const point = (e: Event) => {
      if (placeOf(e)) clearInterval(round.current); // (the visitor is choosing already)
      setHot((mine = placeOf(e)));
    };
    // (the mouse gone straight from the list onto a number: the number is told first, and stays lit)
    const off = () => setHot((h) => (h === mine ? focused() : h));
    at.addEventListener('click', click);
    at.addEventListener('pointerover', point);
    at.addEventListener('pointerleave', off);
    at.addEventListener('focusin', point);
    at.addEventListener('focusout', off);
    at.closest<HTMLElement>('.bp-popup')!.focus({ preventScroll: true });
    return () => {
      at.removeEventListener('click', click);
      at.removeEventListener('pointerover', point);
      at.removeEventListener('pointerleave', off);
      at.removeEventListener('focusin', point);
      at.removeEventListener('focusout', off);
      for (const x of ticks) x.remove();
      for (const li of rows) {
        delete li.dataset.found;
        delete li.dataset.hot;
      }
      home.replaceWith(node);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    for (const li of slot.current?.querySelectorAll<HTMLElement>('.bp-places > li') ?? []) li.toggleAttribute('data-hot', li.dataset.to === hot);
  }, [hot]);
  useEffect(() => void sound.play('envelope-fold'), []);
  useEffect(() => {
    if (!tour || !places.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let i = -10; // (the numbers are put on the plan first)
    const stop = () => clearInterval(round.current);
    const touch = () => {
      stop();
      if (i >= 0) setHot(null);
    };
    round.current = window.setInterval(() => {
      if (++i >= 0) setHot(places[i] ?? null);
      if (i >= places.length) stop();
    }, 180);
    addEventListener('pointerdown', touch, true);
    addEventListener('keydown', touch, true);
    return () => {
      stop();
      removeEventListener('pointerdown', touch, true);
      removeEventListener('keydown', touch, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places]);

  const n = places.filter((p) => found.includes(p)).length;
  return (
    <div className="bp-popup" role="dialog" aria-label={title} tabIndex={-1}>
      <button type="button" className="btn btn-house btn-small house-closeup-back mb-leave" onClick={onClose}>
        {t('backToRoom')}
      </button>
      <div className="bp-paper" data-sheet={sheet}>
        <div className="bp-tabs">
          {(['where', 'built'] as const).map((s) => (
            <button
              key={s}
              type="button"
              className="bp-tab"
              aria-pressed={sheet === s}
              onClick={() => {
                setSheet(s);
                sound.play('prints-shuffle');
              }}
            >
              {t(`plan.${s}`)}
            </button>
          ))}
          <p className="bp-count">{n === places.length && n ? t('plan.all') : t('plan.found').replace('{n}', String(n)).replace('{total}', String(places.length))}</p>
        </div>
        <div className="bp-sheets">
          {/* the drawing: the list beside it says the same in words, so the numbers on it are for the pointer only */}
          <div className="bp-plan" aria-hidden="true" style={{ aspectRatio: `${plan.size[0]} / ${plan.size[1]}` }}>
            <img src={`/art/blueprint/plan.webp?v=${__ART_V__}`} alt="" draggable={false} />
            {places.map((p, i) => PINS[p] && (
              <button
                key={p}
                type="button"
                tabIndex={-1}
                className="bp-pin"
                data-hot={hot === p || undefined}
                data-found={found.includes(p) || undefined}
                style={{ left: `${PINS[p][0] * 100}%`, top: `${PINS[p][1] * 100}%`, animationDelay: `${700 + i * 55}ms` }}
                onPointerEnter={() => {
                  clearInterval(round.current);
                  setHot(p);
                  sound.hover(p);
                }}
                onPointerLeave={() => setHot((h) => (h === p ? focused() : h))}
                onClick={() => onGo(p)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="bp-words" ref={slot} />
        </div>
      </div>
    </div>
  );
}

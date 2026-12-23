// The desk's papers, brought up to the reader (#100; owner, 2026-12-22: "For the Interests to, there should be a special
// page for each interest too! In the Front is the list of interests, in the back you'll put the explanation of the
// interests"). The kraft folder comes up off the desk with its sheets under the clip. Interests: the list in front, then a
// sheet for each, which turn over the clip. Education: both schools on the one sheet, so nothing about them is out of
// sight. Every entry is the page's real one, moved here while it is open. Pictures: art/scripts/render_paper_props.py.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { sound } from './sound';
import './papers.css';

export type PaperId = 'papers_education' | 'papers_interests';

/** The illustration beside each interest, by its name on the page. */
const DRAWN: Record<string, string> = { Soccer: 'soccer', Volleyball: 'volleyball', HCI: 'hci', 'UI/UX Engineering': 'uiux', 'Hanging out with friends': 'friends' };
const SCHOOLS = [{ crest: 'crest_york', art: 'cap' }, { crest: 'crest_algoma', art: 'books' }];
const RATIO = 1.45, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pic = (n: string) => `/art/house2d/papers/${n}.webp?v=${__ART_V__}`;

/** A low window (a phone on its side): the folder would be too small to read, so the sheet comes alone, wide, and scrolls. */
export const lowWindow = (vw: number, vh: number) => vh < 650 && vw / vh > 0.8;
/** The folder as it is held up, px. */
export function heldPapers(vw: number, vh: number) {
  if (lowWindow(vw, vh)) {
    const width = Math.max(260, Math.min(620, vw - 350)); // (between the buttons at its sides)
    return { left: (vw - width) / 2, top: 16, width, height: vh - 16 - 76 };
  }
  const tall = vw / vh <= 0.8, top = tall ? 150 : 92, h = Math.min(vh - top - 78, vw * 0.94 * RATIO);
  return { left: (vw - h / RATIO) / 2, top: top + (vh - top - 78 - h) / 2, width: h / RATIO, height: h };
}

/** One of the page's own entries, moved here while this is open. */
function Entry({ find }: { find: () => Element | null }) {
  const slot = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const node = find();
    if (!node || !slot.current) return;
    const home = document.createComment('pf:paper');
    node.before(home);
    slot.current.append(node);
    return () => home.replaceWith(node);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <ul ref={slot} className="pp-entry plain-list" />;
}

type Props = {
  id: PaperId;
  title: string;
  t: (key: string) => string;
  label: string;
  vw: number;
  vh: number;
  /** where it lies on the desk, px */
  from?: DOMRect;
  onClose: () => void;
};

export default function PaperPopup({ id, title, t, label, vw, vh, from, onClose }: Props) {
  const stack = useRef<HTMLDivElement>(null);
  const [names] = useState(() => (id === 'papers_interests' ? [...document.querySelectorAll('#interests .interest-name')].map((e) => e.textContent ?? '') : []));
  const [entries] = useState(() => [...document.querySelectorAll(id === 'papers_interests' ? '#interests .interest' : '#education .card')]);
  const [page, setPage] = useState(0); // 0: the front sheet
  const total = names.length + 1, r = heldPapers(vw, vh);

  const turn = useCallback((to: number) => {
    setPage((was) => {
      if (to !== was) sound.play('paper-rustle');
      return to;
    });
  }, []);
  // the focus goes with the page; back at the list, to the one that was read
  const read = useRef(0), first = useRef(true);
  useEffect(() => {
    const sheet = stack.current?.querySelector<HTMLElement>(`[data-n="${page}"]`);
    const row = page === 0 && !first.current ? sheet?.querySelector<HTMLElement>(`[data-row="${read.current}"]`) : null;
    (row ?? sheet)?.focus({ preventScroll: true });
    if (page) read.current = page;
    first.current = false;
  }, [page]);
  // up off the desk
  useLayoutEffect(() => {
    if (still() || !stack.current) return;
    const c = [r.left + r.width / 2, r.top + r.height / 2], o = from ? [from.left + from.width / 2, from.top + from.height / 2, from.width / r.width] : [c[0]!, vh, 0.4];
    stack.current.animate(
      [
        { transform: `translate(${o[0]! - c[0]!}px, ${o[1]! - c[1]!}px) scale(${o[2]!}) rotateX(38deg)` },
        { transform: 'translate(0, -8px) scale(1.015) rotateX(-3deg)', offset: 0.78 },
        { transform: 'none' },
      ],
      { duration: 520, easing: 'cubic-bezier(.3,.1,.25,1)' },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKey = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
    if (!by || total === 1) return;
    e.preventDefault();
    turn((page + by + total) % total);
  };
  const sheet = (n: number) => ({ 'data-n': n, 'data-state': n < page ? 'turned' : n === page ? 'top' : 'below', inert: n !== page, tabIndex: n === page ? 0 : -1, /* (it can scroll: by keyboard too) */ style: { zIndex: total - n, ['--lie' as string]: `${[0, 0.5, -0.45, 0.3, -0.6, 0.4][n % 6]}deg` } });

  return (
    <div className="pp-popup" role="dialog" aria-label={label} data-id={id} data-low={lowWindow(vw, vh) || undefined} onKeyDown={onKey}>
      <button type="button" className="btn btn-house btn-small house-closeup-back mb-leave" onClick={onClose}>
        {t('putBack')}
      </button>
      <div ref={stack} className="pp-stack" style={{ left: r.left, top: r.top, width: r.width, height: r.height }}>
        <img className="pp-folder" src={pic(id === 'papers_interests' ? 'interests_folder' : 'education_folder')} alt="" draggable={false} />
        <div className="pp-sheets">
          <section className="pp-sheet is-front" {...sheet(0)}>
            <h2>{title}</h2>
            {id === 'papers_interests' ? (
              <>
                <p className="pp-hint">{t('papers.pick')}</p>
                <ol className="pp-list">
                  {names.map((n, i) => (
                    <li key={n}>
                      <button type="button" data-row={i + 1} onClick={() => turn(i + 1)}>
                        <span className="pp-thumb">{DRAWN[n] && <img src={pic(DRAWN[n])} alt="" draggable={false} />}</span>
                        {n}
                      </button>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              entries.map((e, i) => (
                <div key={i} className="pp-school">
                  {SCHOOLS[i] && <img className="pp-crest" src={pic(SCHOOLS[i].crest)} alt="" draggable={false} />}
                  <Entry find={() => e} />
                  {SCHOOLS[i] && <img className="pp-art" src={pic(SCHOOLS[i].art)} alt="" draggable={false} />}
                </div>
              ))
            )}
          </section>
          {names.map((n, i) => (
            <section key={n} className="pp-sheet" data-about={DRAWN[n]} {...sheet(i + 1)}>
              {DRAWN[n] && <img className="pp-art" src={pic(DRAWN[n])} alt="" draggable={false} />}
              <Entry find={() => entries[i] ?? null} />
            </section>
          ))}
        </div>
        <img className="pp-clip" src={pic('clip')} alt="" draggable={false} />
      </div>
      {total > 1 && (
        <div className="pp-nav">
          <button type="button" className="btn btn-house btn-small" data-off={page === 0 || undefined} disabled={page === 0} onClick={() => turn(0)}>{t('papers.list')}</button>
          <p aria-live="polite">{t('papers.count').replace('{n}', String(page + 1)).replace('{total}', String(total))}</p>
          <button type="button" className="btn btn-house btn-small" onClick={() => turn((page + 1) % total)}>{t('papers.next')}</button>
        </div>
      )}
    </div>
  );
}

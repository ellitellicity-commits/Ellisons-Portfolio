// NOT IN USE since 2026-12-22 (#101: the owner shut the front door "for now"); kept for when that changes.
// Going outside (owner, 2026-12-12; planned on #50: "when you hover over the door, and click it, you
// go outside!"). The view pushes toward the doorway in four choppy steps, as if walking out, then
// the island from the loading scene shows (the same DOM, already on the page; by night in the Lamplit
// mood, src/generated/outside-night.css), with Go inside. Go inside or Escape walks back in, the
// same steps in reverse, and focus returns to the door. Under reduced motion it simply cuts.
// Loaded on demand: the first view never needs it.
import { useEffect, useRef, type RefObject } from 'react';
import '../generated/outside-night.css';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export type OutsideProps = {
  stage: RefObject<HTMLDivElement | null>;
  /** the doorway's middle, in the stage's pixels: where the walk heads */
  toward: [number, number];
  label: string;
  onStep?: (out: boolean) => void;
  onInside: () => void;
};

export default function Outside({ stage, toward, label, onStep, onInside }: OutsideProps) {
  const button = useRef<HTMLButtonElement>(null);
  const leaving = useRef(false);
  const html = document.documentElement;

  const walk = (out: boolean, then: () => void) => {
    const el = stage.current;
    if (!el || reducedMotion()) return then();
    el.style.transformOrigin = `${toward[0]}px ${toward[1]}px`;
    const near = { transform: 'scale(1.7)', filter: 'brightness(0.6)' };
    const a = el.animate(out ? [{ transform: 'none' }, near] : [near, { transform: 'none' }], { duration: 480, easing: 'steps(4, end)', fill: 'forwards' });
    a.onfinish = () => {
      then();
      requestAnimationFrame(() => a.cancel());
    };
  };

  useEffect(() => {
    onStep?.(true);
    walk(true, () => {
      html.dataset.outside = '';
      requestAnimationFrame(() => button.current?.focus({ preventScroll: true }));
    });
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      goIn();
    };
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('keydown', key, true);
      delete html.dataset.outside;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function goIn() {
    if (leaving.current) return;
    leaving.current = true;
    onStep?.(false);
    delete html.dataset.outside;
    walk(false, onInside);
  }

  return (
    <div className="house-outside">
      <button ref={button} type="button" className="btn btn-house house-outside-in" onClick={goIn}>
        {label}
      </button>
    </div>
  );
}

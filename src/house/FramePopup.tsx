// The framed photo off the wall (owner, 2026-12-23, #125): the whole photo in its frame, uncropped, over the brass plaque
// with all its words. Photo and words are the page's own section, moved here while it is open; the frame round it is the
// room's own, rendered face on (art/scripts/render_blueprint.py).
import { useEffect, useLayoutEffect, useRef } from 'react';
import { FLY_MS } from './flask-pose';
import { sound } from './sound';
import './frame.css';

type Props = { t: (key: string) => string; label: string; /** where it hangs on the wall now, px */ from?: DOMRect; onClose: () => void };

export default function FramePopup({ t, label, from, onClose }: Props) {
  const slot = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = document.getElementById('beginning'), at = slot.current;
    if (!node || !at) return;
    const home = document.createComment('pf:beginning');
    node.before(home);
    at.append(node);
    at.closest<HTMLElement>('.fr-popup')!.focus({ preventScroll: true });
    // off the wall, from where it hangs
    const frame = node.querySelector<HTMLElement>('picture');
    if (frame && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const r = frame.getBoundingClientRect();
      const start = from?.width
        ? { transform: `translate(${from.left + from.width / 2 - r.left - r.width / 2}px, ${from.top + from.height / 2 - r.top - r.height / 2}px) scale(${from.width / r.width}, ${from.height / r.height})` }
        : { transform: 'translateY(40px) scale(0.85)', opacity: 0 };
      frame.animate([start, { transform: 'translateY(-6px) scale(1.015)', opacity: 1, offset: 0.8 }, { transform: 'none' }], { duration: FLY_MS, easing: 'cubic-bezier(.3,.1,.25,1)' });
    }
    return () => void home.replaceWith(node);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => void sound.play('trophy-tink'), []);
  return (
    <div className="fr-popup" role="dialog" aria-label={label} tabIndex={-1} style={{ ['--fr' as string]: `url(/art/blueprint/frame.webp?v=${__ART_V__})` }}>
      <button type="button" className="btn btn-house btn-small house-closeup-back mb-leave" onClick={onClose}>
        {t('putBack')}
      </button>
      <div className="fr-wall" ref={slot} />
    </div>
  );
}

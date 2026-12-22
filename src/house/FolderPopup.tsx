// A repo's folder, open in the visitor's hands in the 3D room (#100, owner 2026-12-22, 3D only; the flat house keeps
// its carousel). The real section's own entry for that repo is moved here while it is open: its name, its directories and
// files on the left sheet, its README on the coloured one. The folder itself is the room's (src/room3d/folders.ts).
// Where the window is too small for two sheets side by side, they fill it, one under the other.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { READABLE, held, sheets } from './folder-place';
import './folder.css';

const TAKEN_MS = 1300; // it comes out and opens (room3d/folders.ts)

export default function FolderPopup({ t, label, entryId, vw, vh, onClose }: { t: (key: string) => string; label: string; entryId: string; vw: number; vh: number; onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null), slot = useRef<HTMLUListElement>(null);
  const [lit, setLit] = useState(false);
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setLit(true), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : TAKEN_MS);
    return () => clearTimeout(timer);
  }, []);
  useLayoutEffect(() => {
    const node = document.getElementById(entryId);
    if (!node || !slot.current) return;
    const home = document.createComment(`pf:${entryId}`), files = node.querySelector<HTMLDetailsElement>('details.files');
    const was = files?.open;
    node.before(home);
    slot.current.append(node);
    if (files) files.open = true;
    return () => {
      if (files) files.open = was!;
      home.replaceWith(node);
    };
  }, [entryId]);

  const at = sheets(held(vw, vh)), placed = at.files.width >= READABLE;
  const px = (n: number) => `${Math.round(n * 10) / 10}px`;
  const style = placed
    ? ({ '--l': px(at.files.left), '--r': px(at.readme.left), '--t': px(at.files.top), '--w': px(at.files.width), '--h': px(at.files.height) } as CSSProperties)
    : undefined;
  return (
    <div ref={root} className={placed ? 'fold-popup is-placed' : 'fold-popup'} style={style} role="dialog" aria-label={label} tabIndex={-1} data-lit={lit || undefined}>
      <button type="button" className="btn btn-house btn-small house-closeup-back fold-back" onClick={onClose}>
        {t('putBack')}
      </button>
      <ul ref={slot} className="fold-pages plain-list" />
    </div>
  );
}

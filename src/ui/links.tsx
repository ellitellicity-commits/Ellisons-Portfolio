import type { ReactNode } from 'react';
import { site } from '../../content/site';

export type LeaveKind = 'github' | 'linkedin' | 'retainiq' | 'runonrise' | 'default';

/** Which leave-dialog title a destination gets (CONTENT.md, UI copy). */
export function leaveKind(url: string): LeaveKind {
  const u = new URL(url);
  if (u.hostname === 'github.com' && u.pathname.toLowerCase().startsWith(`/${site.meta.githubLogin}`)) return 'github';
  if (u.hostname.endsWith('linkedin.com')) return 'linkedin';
  if (u.hostname === 'retainiq-thunderhacks-2026.vercel.app') return 'retainiq';
  if (u.hostname === 'runonrise.com') return 'runonrise';
  return 'default';
}

/**
 * Every external link. Without JavaScript it is an ordinary new-tab link with a visible hint.
 * With JavaScript, src/plain/enhance.ts routes the click through the leave dialog.
 */
export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" data-leave={leaveKind(href)} className={className}>
      {children} <span className="new-tab">{site.ui.newTabHint}</span>
    </a>
  );
}

/** The leave dialog (DESIGN.md, Leave dialog): native <dialog>, "Leave the site?" for every
 *  destination with a line saying where it goes; focus starts on "Cancel", Escape stays. */
export function LeaveDialog() {
  return (
    <dialog id="leave-dialog" className="leave-dialog" aria-labelledby="leave-title" aria-describedby="leave-dest leave-body">
      <form method="dialog">
        <h2 id="leave-title" className="leave-title">
          {site.ui['leave.heading']}
        </h2>
        <p className="leave-dest" id="leave-dest">
          {site.ui['leave.title.github']}
        </p>
        <p className="leave-url mono" id="leave-url"></p>
        <p id="leave-body">{site.ui['leave.body']}</p>
        <div className="leave-actions">
          <button type="submit" value="stay" className="btn btn-secondary" id="leave-stay" autoFocus>
            {site.ui['leave.stay']}
          </button>
          <button type="submit" value="go" className="btn btn-primary" id="leave-go">
            {site.ui['leave.confirm']}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** A small official brand badge, shown only once the owner has added the official file (#27). */
export function Badge({ src }: { src: string | null }) {
  if (!src) return null;
  // alt="": the text beside every badge already names the destination.
  return <img className="badge" src={src} alt="" width={20} height={20} decoding="async" />;
}

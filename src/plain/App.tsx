// The plain view: the real, crawlable HTML of every section. Prerendered at build time
// (scripts/prerender.tsx). It works with no JavaScript; src/plain/enhance.ts adds the toggle,
// theme switch, leave dialog and mailbox niceties. The house views draw over this same HTML.
import { Fragment, type ReactNode } from 'react';
import { site } from '../../content/site';
import type { GithubData, GithubFolder, GithubNode, ReadmeInline } from '../content/github-types';
import type { SectionId, Skill } from '../content/types';
import { Badge, ExternalLink, LeaveDialog } from '../ui/links';
import tvArt from '../generated/tv-loading.json';

export type GeneratedImage = { id: string; src: string; width: number; height: number };

export type PageProps = {
  github: GithubData;
  badges: { linkedin: string | null; github: string | null; mailbox: string | null };
  /** From the photo pipeline: `src` is the desktop JPEG; `avif` and `jpeg` are width-descriptor srcsets. */
  photos: (GeneratedImage & { file: string; avif: string; jpeg: string })[];
  /** The framed photo on the wall (#125), from the same pipeline. */
  framed: (GeneratedImage & { avif: string; jpeg: string }) | null;
  thumbs: GeneratedImage[];
  runonriseMark: string | null;
  /** Preview and dev builds: show placeholder items, marked (production leaves them out). */
  showPlaceholders?: boolean;
};

const ui = site.ui;
const title = (id: SectionId) => site.sections.find((s) => s.id === id)!.title;
const skillById = new Map<string, Skill>(site.skills.map((s) => [s.id, s]));

function Section({ id, children, keyName }: { id: SectionId; children: ReactNode; keyName: string }) {
  return (
    <section id={id} className="section" data-key={keyName} aria-labelledby={`${id}-title`} tabIndex={-1}>
      <h2 id={`${id}-title`} className="headline">
        {title(id)}
      </h2>
      {children}
    </section>
  );
}

function Stickers({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <ul className="stickers" aria-label="Skills">
      {ids.map((id) => {
        const s = skillById.get(id)!;
        return (
          <li key={id} className={`sticker sticker-${s.category}`}>
            {s.label}
          </li>
        );
      })}
    </ul>
  );
}

function Chips({ items, label }: { items: string[]; label: string }) {
  if (!items.length) return null;
  return (
    <ul className="chips" aria-label={label}>
      {items.map((c) => (
        <li key={c} className="chip">
          {c}
        </li>
      ))}
    </ul>
  );
}

function SkipLink() {
  return (
    <a className="skip-link" href="#main" data-skip-to-plain>
      {ui.skipLink}
    </a>
  );
}

/** The public resume (no phone number, no email address): the site's own file, so no leave dialog. */
export const RESUME = '/Ellison_Naz_Resume.pdf';

function TopBar() {
  return (
    <header className="topbar plain-only">
      <div className="plaid-band" aria-hidden="true"></div>
      <div className="topbar-inner container">
        <a className="topbar-name" href="#top">
          {site.person.name}
        </a>
        <nav className="topbar-nav" aria-label="Sections">
          <ul>
            {site.sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`}>{s.title}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="topbar-actions">
          <button type="button" className="btn btn-secondary btn-small" data-view-toggle="house" aria-pressed="true" hidden>
            {ui['toggle.toHouse']}
          </button>
          <div className="theme-switch" role="group" aria-label="Theme" hidden data-js-only>
            <button type="button" className="seg" data-theme-choice="lamplit" aria-pressed="true">
              {ui['theme.lamplit']}
            </button>
            <button type="button" className="seg" data-theme-choice="daylight" aria-pressed="false">
              {ui['theme.daylight']}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

function FirstScreen({ badges }: { badges: PageProps['badges'] }) {
  return (
    <header id="top" className="first-screen container" tabIndex={-1}>
      <h1 className="display">{site.person.name}</h1>
      <p className="about-intro">{site.person.aboutIntro.value}</p>
      <p className="role-line">{site.person.roleLine.value}</p>
      <ul className="proof-lines" aria-label="At a glance">
        {site.person.proofLines.map((l) => (
          <li key={l.value}>{l.value}</li>
        ))}
      </ul>
      <div className="first-actions">
        <button type="button" className="btn btn-primary" data-view-toggle="house" hidden data-js-only>
          {ui.visitHouse}
        </button>
        <ul className="quick-links">
          <li>
            <a href="#projects">{title('projects')}</a>
          </li>
          <li>
            <a href="#research">{title('research')}</a>
          </li>
          <li>
            <a href="#contact">{title('contact')}</a>
          </li>
          <li>
            <Badge src={badges.github} />
            <ExternalLink href={site.person.links.github}>{site.badges.github.label}</ExternalLink>
          </li>
          <li>
            <Badge src={badges.linkedin} />
            <ExternalLink href={site.person.links.linkedin}>{site.badges.linkedin.label}</ExternalLink>
          </li>
          <li>
            <a href={RESUME} target="_blank" rel="noopener">
              {ui.resume}
            </a>
          </li>
        </ul>
      </div>
    </header>
  );
}

/** Anchor id of a repo's folder in the GitHub section. */
export function repoAnchor(name: string): string {
  return `repo-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

function Projects({ github }: { github: GithubData }) {
  return (
    <Section id="projects" keyName="projects">
      <div className="cards cards-3">
        {site.projects.map((p) => (
          <article key={p.id} id={`project-${p.id}`} className="card" data-key="projects">
            <h3 className="title">{p.title}</h3>
            <p className="subtitle">{p.subtitle}</p>
            {p.context && <p className="context chip-inline">{p.context}</p>}
            <Stickers ids={p.stickers} />
            <Chips items={p.chips} label="Stack" />
            <ul className="bullets">
              {p.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            {p.links.length > 0 && (
              <ul className="links">
                {p.links.map((l) => (
                  <li key={l.url}>
                    <ExternalLink href={l.url}>{l.label}</ExternalLink>
                  </li>
                ))}
              </ul>
            )}
            {p.repo && github.folders.some((f) => f.name === p.repo) && (
              <p className="folder-link">
                <a href={`#${repoAnchor(p.repo)}`}>{site.ui['projects.folderLink']}</a>
              </p>
            )}
          </article>
        ))}
      </div>
    </Section>
  );
}

/** "Used in" lists come from the folder stickers, never typed by hand. */
function usedIn(skillId: string, github: GithubData): string[] {
  const out: string[] = [];
  if (site.experience.hero.stickers.includes(skillId)) out.push('Runonrise');
  for (const f of github.folders) if (f.stickers.includes(skillId)) out.push(f.name);
  return out;
}

function Skills({ github }: { github: GithubData }) {
  const groups: { label: string; cat: Skill['category'] }[] = [
    { label: 'Languages & Databases', cat: 'lang' },
    { label: 'Frameworks & Tools', cat: 'tool' },
    { label: 'ML & Research', cat: 'ml' },
  ];
  return (
    <Section id="skills" keyName="skills">
      {groups.map((g) => {
        const skills = site.skills.filter((s) => s.category === g.cat && s.placement !== 'laptop');
        return (
          <div key={g.cat} className="skill-group">
            <h3 className="title">{g.label}</h3>
            <ul className="skill-list">
              {skills.map((s) => {
                const used = s.placement === 'folderBox' ? [] : usedIn(s.id, github);
                return (
                  <li key={s.id} id={`skill-${s.id}`}>
                    <span className={`sticker sticker-${s.category}`}>{s.label}</span>
                    {s.placement === 'folderBox' ? (
                      <span className="used-in">
                        : <a href="#github">{title('github')}</a>
                      </span>
                    ) : (
                      used.length > 0 && <span className="used-in">: {used.join(', ')}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      <div className="skill-group" id="coursework">
        <h3 className="title">{ui.coursework}</h3>
        <ul className="skill-list">
          {site.skills
            .filter((s) => s.placement === 'laptop')
            .map((s) => (
              <li key={s.id} id={`skill-${s.id}`}>
                <span className={`sticker sticker-${s.category}`}>{s.label}</span>
              </li>
            ))}
        </ul>
      </div>
    </Section>
  );
}

function Experience({ runonriseMark }: { runonriseMark: string | null }) {
  const h = site.experience.hero;
  return (
    <Section id="experience" keyName="github">
      <article className="card card-runonrise" data-scope="runonrise" id="runonrise">
        <div className="rr-head">
          {runonriseMark && <img src={runonriseMark} alt="" width={41} height={48} loading="lazy" decoding="async" />}
          <h3 className="title">{h.title}</h3>
        </div>
        <p>
          {h.role} · {h.dates} · {h.location}
        </p>
        <Stickers ids={h.stickers} />
        {/* (one page of its own in the folder that opens in the 3D room: src/house/folder.css) */}
        <div className="rr-parts">
          {h.tabs.map((t) => (
            <p key={t.name}>
              <strong>{t.name}:</strong> {t.papers.join(' ')}
            </p>
          ))}
        </div>
        <p>
          <ExternalLink href={h.url} className="rr-link">
            {ui.visitRunonrise}
          </ExternalLink>
        </p>
      </article>
      {site.experience.research.map((r) => (
        <article key={r.title} className="card" data-key="research" id="research-assistant">
          <h3 className="title">{r.title}</h3>
          <p>
            {r.org} (Supervisor: {r.supervisor}) · {r.location} · {r.dates}
          </p>
          <ul className="bullets">
            {r.bullets.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </article>
      ))}
    </Section>
  );
}

function Research() {
  return (
    <Section id="research" keyName="research">
      {site.research.map((p) => (
        <article key={p.title} className="card" data-key="research">
          <p className="chip-inline">{p.status}</p>
          <h3 className="title">{p.title}</h3>
          <p>{p.authors}</p>
          <p>{p.venue}</p>
          <ul className="links">
            {p.links.map((l) => (
              <li key={l.url}>
                <ExternalLink href={l.url}>{l.label}</ExternalLink>
              </li>
            ))}
          </ul>
        </article>
      ))}
      <p>
        <a href="#research-assistant">Research Assistant, GenTensor Lab</a>
      </p>
    </Section>
  );
}

function Thumb({ id, thumbs, small }: { id: string; thumbs: GeneratedImage[]; small?: boolean }) {
  const t = thumbs.find((x) => x.id === id);
  const entry = site.thumbnails.find((x) => x.id === id)!;
  if (!t) return null;
  return (
    <figure className={small ? 'thumb thumb-small' : 'thumb'}>
      <img src={t.src} alt={entry.alt} width={t.width} height={t.height} loading="lazy" decoding="async" />
      {entry.credit && <p className="thumb-credit">{entry.credit}</p>}
    </figure>
  );
}

function Hackathons({ thumbs }: { thumbs: GeneratedImage[] }) {
  return (
    <Section id="hackathons" keyName="hackathons">
      {site.hackathons.map((h) => (
        <div key={h.event} className="event">
          <h3 className="title">{h.event}</h3>
          {h.result && <p className="result">{h.result}</p>}
          {h.entries.map((e) => (
            <article key={e.id} className="card" data-key="hackathons">
              <h4 className="title">{e.title}</h4>
              {e.part && <p className="chip-inline">{e.part}</p>}
              <p>{e.description}</p>
              {e.team && <p>Team: {e.team.join(', ')}</p>}
              {e.projectId && (
                <p>
                  <a href={`#project-${e.projectId}`}>{site.projects.find((p) => p.id === e.projectId)!.title}</a>
                </p>
              )}
              {e.thumbnails && (
                <div className="thumbs">
                  <Thumb id={e.thumbnails.primary} thumbs={thumbs} />
                  {e.thumbnails.extra.map((x) => (
                    <Thumb key={x} id={x} thumbs={thumbs} small />
                  ))}
                </div>
              )}
              {e.links.length > 0 && (
                <ul className="links">
                  {e.links.map((l) => (
                    <li key={l.url}>
                      <ExternalLink href={l.url}>{l.label}</ExternalLink>
                      {l.credit && <span className="credit"> ({l.credit})</span>}
                    </li>
                  ))}
                </ul>
              )}
              {e.linkNote && <p className="link-note">{e.linkNote}</p>}
            </article>
          ))}
        </div>
      ))}
    </Section>
  );
}

function Achievements() {
  return (
    <Section id="achievements" keyName="achievements">
      <ul className="cards cards-2 plain-list">
        {site.achievements.map((a) => (
          <li key={a.id} id={`achievement-${a.id}`} className="card" data-key="achievements">
            <p className="label">{a.label}</p>
            <p>{a.text}</p>
            <p className="engraving">
              <span className="engraving-title">{site.ui['achievements.engraving']}</span>
              {a.engraving.map((line, i) => (
                <span key={i} className={'engraving-line' + (i === 0 ? ' engraving-head' : '') + (a.engravingItalic?.includes(i) ? ' engraving-italic' : '')}>
                  {line}
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Education() {
  return (
    <Section id="education" keyName="education">
      <ul className="plain-list">
        {site.education.map((e) => (
          <li key={e.school} className="card" data-key="education">
            <h3 className="title">{e.school}</h3>
            <p>
              {[e.degree, e.dates, e.gpa].filter(Boolean).join(' ')}
            </p>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** A photo caption: italic by construction, never from markup in the string. */
export function Caption({ text }: { text: string }) {
  return (
    <figcaption className="caption">
      <em>{text}</em>
    </figcaption>
  );
}

// One column under 720 px, two columns in a page of at most 1120 px above it (base.css).
const PHOTO_SIZES = '(min-width: 720px) min(50vw, 560px), 100vw';

function Photos({ photos }: { photos: PageProps['photos'] }) {
  if (!photos.length) return null; // npm run photos (scripts/build-photos.ts) produces them; see build warnings
  return (
    <Section id="photos" keyName="photos">
      <div className="photos">
        {site.photos.map((p) => {
          const img = photos.find((x) => x.file === p.file);
          if (!img) return null;
          return (
            <figure key={p.file} className="photo">
              <picture>
                <source type="image/avif" srcSet={img.avif} sizes={PHOTO_SIZES} />
                <source type="image/jpeg" srcSet={img.jpeg} sizes={PHOTO_SIZES} />
                <img src={img.src} alt={p.alt} width={img.width} height={img.height} loading="lazy" decoding="async" />
              </picture>
              <div className="photo-story">
                <h3 className="title">{p.title}</h3>
                <p>{p.story}</p>
              </div>
              {p.caption && <Caption text={p.caption} />}
            </figure>
          );
        })}
      </div>
    </Section>
  );
}

/** The framed photo on the right wall (#125): whole, with the plaque's words under it. */
function Beginning({ img }: { img: PageProps['framed'] }) {
  return (
    <Section id="beginning" keyName="photos">
      <div className="framed">
        {img && (
          <picture>
            <source type="image/avif" srcSet={img.avif} sizes={PHOTO_SIZES} />
            <source type="image/jpeg" srcSet={img.jpeg} sizes={PHOTO_SIZES} />
            <img src={img.src} alt={site.framed.alt} width={img.width} height={img.height} loading="lazy" decoding="async" />
          </picture>
        )}
        <p className="framed-plaque">{site.framed.plaque}</p>
      </div>
    </Section>
  );
}

/** The blueprint (#125): where everything is in the house, as links to it, and how the house was built. */
function BlueprintSection() {
  const b = site.blueprint;
  return (
    <Section id="blueprint" keyName="blueprint">
      <div className="bp-guide">
        <p className="bp-intro">{b.intro}</p>
        <h3 className="title">{ui['plan.where']}</h3>
        <ol className="bp-places">
          {b.guide.map((g) => (
            <li key={g.to} data-to={g.to}>
              {g.to === 'linkedin' ? <ExternalLink href={site.person.links.linkedin}>{site.badges.linkedin.label}</ExternalLink> : <a href={`#${g.to}`}>{title(g.to)}</a>}
              <span className="bp-where">{g.where}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="bp-built">
        <h3 className="title">{ui['plan.built']}</h3>
        <ul className="bp-steps">
          {b.built.map((s) => (
            <li key={s.title}>
              <h4>{s.title}</h4>
              <p>{s.text}</p>
            </li>
          ))}
        </ul>
        <div className="bp-pictures">
          {b.pictures.map((p) => (
            <figure key={p.id}>
              <picture>
                <source type="image/avif" srcSet={`/art/blueprint/${p.id}.avif`} />
                <img src={`/art/blueprint/${p.id}.webp`} alt={p.alt} width={960} height={600} loading="lazy" decoding="async" />
              </picture>
              <Caption text={p.caption} />
            </figure>
          ))}
        </div>
        <dl className="bp-sheet">
          {b.sheet.map((x) => (
            <div key={x.label}>
              <dt>{x.label}</dt>
              <dd>{x.url ? <ExternalLink href={x.url}>{x.value}</ExternalLink> : x.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}

function Tree({ node, depth }: { node: GithubNode; depth: number }) {
  if (!node.tabs.length && !node.papers.length) return null;
  return (
    <ul className="tree mono">
      {node.tabs.map((t) => (
        <li key={t.name}>
          {/* a folder opens on its own, with no JavaScript either */}
          {depth < 3 && (t.tabs.length > 0 || t.papers.length > 0) ? (
            <details className="dir">
              <summary>{t.name}/</summary>
              <Tree node={t} depth={depth + 1} />
            </details>
          ) : (
            `${t.name}/`
          )}
        </li>
      ))}
      {node.papers.map((p) => (
        <li key={p}>{p}</li>
      ))}
      {node.truncated && <li className="muted">and more</li>}
    </ul>
  );
}

/** Inline README text: only text, bold, italic, code and https links ever come through. */
function Inline({ c }: { c: ReadmeInline[] }) {
  return (
    <>
      {c.map((s, i) =>
        s.t === 'a' && s.href ? (
          <ExternalLink key={i} href={s.href}>{s.v}</ExternalLink>
        ) : s.t === 'b' ? (
          <strong key={i}>{s.v}</strong>
        ) : s.t === 'i' ? (
          <em key={i}>{s.v}</em>
        ) : s.t === 'code' ? (
          <code key={i}>{s.v}</code>
        ) : (
          s.v
        ),
      )}
    </>
  );
}

/** A repo's README, the folder card's highlight (owner, 2026-12-12), on its own paper sheet.
 *  Converted at build time to a fixed safe vocabulary (scripts/readme-blocks.ts). */
function Readme({ folder }: { folder: GithubFolder }) {
  const r = folder.readme!;
  return (
    <section className="readme-sheet" aria-label={`${folder.name} README`}>
      <p className="readme-label mono" aria-hidden="true">
        README.md
      </p>
      {r.blocks.map((b, i) => {
        if (b.k === 'h') {
          const H = `h${b.level}` as 'h4' | 'h5' | 'h6';
          return (
            <H key={i} className="readme-h">
              <Inline c={b.c} />
            </H>
          );
        }
        if (b.k === 'p')
          return (
            <p key={i}>
              <Inline c={b.c} />
            </p>
          );
        if (b.k === 'quote')
          return (
            <blockquote key={i}>
              <Inline c={b.c} />
            </blockquote>
          );
        if (b.k === 'code')
          return (
            <pre key={i}>
              <code>{b.v}</code>
            </pre>
          );
        if (b.k === 'hr') return <hr key={i} />;
        if (!('items' in b)) return null;
        const L = b.k;
        return (
          <L key={i}>
            {b.items.map((it, j) => (
              <li key={j}>
                <Inline c={it} />
              </li>
            ))}
          </L>
        );
      })}
      {r.more && (
        <p className="readme-more">
          <ExternalLink href={`${folder.url}#readme`}>{site.ui['github.readmeMore']}</ExternalLink>
        </p>
      )}
    </section>
  );
}

function GitHub({ github, badges }: { github: GithubData; badges: PageProps['badges'] }) {
  const updated = new Date(github.fetchedAt).toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <Section id="github" keyName="github">
      <p className="section-intro">
        <Badge src={badges.github} />
        <ExternalLink href={github.profileUrl}>{site.badges.github.label}</ExternalLink>
        <span className="muted"> · {ui.updated!.replace('{Month Year}', updated)}</span>
      </p>
      <Stickers ids={site.github.folderBoxStickers} />
      <ul className="folders plain-list">
        <li className="folder folder-hero">
          <h3 className="title mono">{site.experience.hero.title}</h3>
          <p>
            <a href="#runonrise">{title('experience')}</a>
          </p>
        </li>
        {github.folders.map((f) => {
          const project = site.projects.find((pr) => pr.repo === f.name);
          return (
            <li key={f.name} id={repoAnchor(f.name)} className="folder" tabIndex={-1}>
            <h3 className="title mono">{f.name}</h3>
            {f.description && <p>{f.description}</p>}
            <Stickers ids={f.stickers} />
            <Chips items={f.languages} label="Languages" />
            {site.github.comingSoon.includes(f.name) ? (
              // Unfinished repo (#33): the handwritten note replaces the README and tree.
              <p className="coming-soon">{site.ui['github.comingSoon']}</p>
            ) : (
              <>
                {f.readme ? <Readme folder={f} /> : f.readmeExcerpt && <p className="readme">{f.readmeExcerpt}</p>}
                <details className="files">
                  <summary>Folders and files</summary>
                  <Tree node={f.tree} depth={1} />
                </details>
              </>
            )}
            {project && (
              <p className="project-link">
                <a href={`#project-${project.id}`}>{site.ui['github.projectLink']}</a>
              </p>
            )}
            <p>
              <ExternalLink href={f.url}>Code</ExternalLink>
            </p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Contact() {
  const c = site.contact;
  return (
    <section id="contact" className="section" data-key="contact" aria-labelledby="contact-title" tabIndex={-1}>
      <h2 id="contact-title" className="headline">
        {title('contact')}
      </h2>
      <form className="letter" method="post" action="/api/mailbox" id="mailbox-form" noValidate={false}>
        <p>{c.prompt}</p>
        <p id="mailbox-sent" className="mailbox-status" tabIndex={-1} role="status">
          {c.success}
        </p>
        <p id="mailbox-full" className="mailbox-status" tabIndex={-1} role="status">
          {c.full}
        </p>
        <p id="mailbox-error" className="mailbox-status" tabIndex={-1} role="status">
          {c.failed}
        </p>
        <p className="field-error" id="mb-form-error" tabIndex={-1} hidden></p>
        <div className="field">
          <label htmlFor="mb-name">{c.fields.name}</label>
          <input id="mb-name" name="name" type="text" required maxLength={100} autoComplete="name" aria-describedby="mb-name-error" />
          <p className="field-error" id="mb-name-error" hidden></p>
        </div>
        <div className="field">
          <label htmlFor="mb-email">{c.fields.email}</label>
          <input id="mb-email" name="email" type="email" required maxLength={200} autoComplete="email" aria-describedby="mb-email-error" />
          <p className="field-error" id="mb-email-error" hidden></p>
        </div>
        <div className="field">
          <label htmlFor="mb-message">{c.fields.message}</label>
          <textarea id="mb-message" name="message" required maxLength={c.maxMessage} rows={6} aria-describedby="mb-message-count mb-message-error"></textarea>
          <p className="muted" id="mb-message-count">
            Up to {c.maxMessage.toLocaleString('en-US')} characters
          </p>
          <p className="field-error" id="mb-message-error" hidden></p>
        </div>
        <div className="hp" aria-hidden="true">
          <label htmlFor="mb-website">Leave this empty</label>
          <input id="mb-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <input type="hidden" name="shownAt" value="0" />
        <button type="submit" className="btn btn-secondary">
          {c.button}
        </button>
      </form>
    </section>
  );
}

/** Each interest is its own box: its name as a small title (Bagel Fat One, no shadow) and its note
 *  under it, always shown, so nothing is hidden behind a click (owner, 2026-12-14, #52). Placeholder
 *  notes show only on preview builds, marked as such. */
function Interests({ showPlaceholders }: { showPlaceholders: boolean }) {
  return (
    <Section id="interests" keyName="interests">
      <ul className="interests">
        {site.interests.map((i) => {
          const note = site.interestNotes?.[i];
          const shown = note && (note.status !== 'placeholder' || showPlaceholders) ? note : undefined;
          return (
            <li key={i} className="interest">
              <h3 className="interest-name">{i}</h3>
              {shown && (
                <p className={shown.status === 'placeholder' ? 'interest-note is-placeholder' : 'interest-note'}>
                  {shown.status === 'placeholder' ? `Placeholder (#${shown.issue}): ${shown.text}` : shown.text}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Footer({ badges }: { badges: PageProps['badges'] }) {
  return (
    <footer className="footer container plain-only">
      <ul className="quick-links">
        <li>
          <Badge src={badges.linkedin} />
          <ExternalLink href={site.person.links.linkedin}>{site.badges.linkedin.label}</ExternalLink>
        </li>
        <li>
          <a href="/credits/">{ui.credits}</a>
        </li>
      </ul>
    </footer>
  );
}

/** The loading screen (owner, 2026-12-23, #125): the island on the TV in the room, seen from so close that it fills the
 *  window, with the house's main menu on it; and the house's mount point. Hidden unless the boot script chose the house: no art downloads for the plain
 *  HTML (the pictures are CSS backgrounds). */
function HouseShell() {
  return (
    <>
      <div id="loading" className="loading" hidden>
        <div className="tv-picture">
          <div className="tv-pixels" aria-hidden="true">
            <div className="tv-sky tv-day" />
            <div className="tv-sky tv-dusk" />
            <div className="tv-sky tv-night" />
            {/* the island comes as a puzzle: puzzle.ts cuts it */}
            <div className="tv-puzzle" />
            <div className="tv-petals">
              {Array.from({ length: tvArt.petals }, (_, n) => (
                <i key={n} className="tv-petal" />
              ))}
            </div>
            <div className="tv-bird" />
            <div className="tv-bird is-second" />
            <div className="tv-lines" />
          </div>
          <p className="tv-name">
            <span className="sr-only">{ui['tv.title']}</span>
            {ui['tv.title']!.split(' ').map((word) => (
              <span key={word} className="tv-word" aria-hidden="true">
                {/* (each letter rides the wave a little after the one before: loading.css) */}
                {[...word].map((l, i) => (
                  <span key={i}>{l}</span>
                ))}
              </span>
            ))}
          </p>
        </div>
        {/* the first press, which lets the browser play: the whole window, on every visit (enhance.ts) */}
        <button type="button" className="tv-start" id="tv-start">
          <span>{ui['tv.start']}</span>
        </button>
        <div className="tv-menu">
          <button type="button" className="tv-button tv-go" id="tv-go">
            {ui['tv.go']}
          </button>
          <div className="tv-more">
            <button type="button" className="tv-button" id="tv-sound">
              {ui['sound.on']}
            </button>
            {/* for whoever has no time for a house: straight to it, no question asked (owner, 2026-12-24, #130) */}
            <a className="tv-button" id="tv-resume" href={RESUME} target="_blank" rel="noopener">
              {ui['tv.resume']}
            </a>
          </div>
          <p className="tv-said" role="status" id="tv-said"></p>
          <p className="loading-status" role="status" id="loading-status">
            {ui.loading}
          </p>
        </div>
        <div className="progress" aria-hidden="true">
          <div className="progress-line" id="loading-progress"></div>
        </div>
      </div>
      <div id="house-root" hidden></div>
    </>
  );
}

export function PlainPage(props: PageProps) {
  return (
    <>
      <SkipLink />
      <TopBar />
      <HouseShell />
      <main id="main" className="plain-only" tabIndex={-1}>
        <FirstScreen badges={props.badges} />
        <div className="container">
          <Projects github={props.github} />
          <Skills github={props.github} />
          <Experience runonriseMark={props.runonriseMark} />
          <Research />
          <Hackathons thumbs={props.thumbs} />
          <Achievements />
          <Education />
          <Photos photos={props.photos} />
          <Beginning img={props.framed} />
          <GitHub github={props.github} badges={props.badges} />
          <Contact />
          <Interests showPlaceholders={Boolean(props.showPlaceholders)} />
          <BlueprintSection />
        </div>
      </main>
      <Footer badges={props.badges} />
      <LeaveDialog />
      <div id="live" className="sr-only" aria-live="polite"></div>
    </>
  );
}

export function CreditsPage() {
  const c = site.credits;
  const groups = [
    ['Libraries', c.libraries],
    ['Fonts', c.fonts],
    ['Sounds', c.sounds],
    ['Textures', c.textures],
    ['Images', c.images],
  ] as const;
  return (
    <>
      <a className="skip-link" href="#main">
        {ui.skipLink}
      </a>
      <main id="main" className="container credits" tabIndex={-1}>
        <h1 className="display">{ui.credits}</h1>
        <p>
          <a href="/">{site.person.name}</a>
        </p>
        {c.statements.map((s) => (
          <p key={s}>{s}</p>
        ))}
        {groups.map(([label, rows]) =>
          rows.length ? (
            <section key={label} aria-labelledby={`credits-${label}`}>
              <h2 id={`credits-${label}`} className="headline">
                {label}
              </h2>
              <ul className="plain-list">
                {rows.map((r) => (
                  <li key={r.name} className="card">
                    <h3 className="title">{r.name}</h3>
                    <p>
                      {r.license} · {r.author} · {r.files}
                    </p>
                    <ExternalLink href={r.sourceUrl}>Source</ExternalLink>
                  </li>
                ))}
              </ul>
            </section>
          ) : null,
        )}
        <section aria-labelledby="credits-badges">
          <h2 id="credits-badges" className="headline">
            Logos
          </h2>
          <ul className="plain-list">
            {Object.values(site.badges).map((b) => (
              <li key={b.file} className="card">
                <p>
                  {b.label}: {b.owner}
                </p>
                <ExternalLink href={b.sourceUrl}>Brand page</ExternalLink>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <LeaveDialog />
    </>
  );
}

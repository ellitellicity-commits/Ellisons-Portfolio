// The 2D house's clickable objects: what each is called (its hover label and accessible name),
// what it opens, and which rendered layer or mask it sits on. Pure, so the prerender can build
// it from the content file (and write it into the page as JSON, like the UI strings) and the
// unit tests can check it. Labels follow CONTENT.md: "Object · Section".
import { BLOCKS } from './blocks';
import { HUNG } from './folder-place';
import type { SiteContent } from '../content/types';
import type { GithubData } from '../content/github-types';
import { repoAnchor } from '../plain/App';

export type HouseAction =
  | { kind: 'box' } // the toy box body: opens the lid and spills the toys
  | { kind: 'index' } // the nameplate: the full section index
  | { kind: 'section'; section: string; focus?: string; one?: boolean } // opens a panel (focus: an element id inside it; one: only that item, with See all)
  | { kind: 'leave'; url: string; title: string } // the bridge: the leave dialog
  | { kind: 'note' } // the welcome note on the wall: pops it out (#46)
  | { kind: 'menu' } // the TV: back to the main menu it shows (owner, 2026-12-23, #125)
  | { kind: 'lamp' } // the 3D room's ceiling light, at its switch by the front door (owner, 2026-12-23, #101)
  | { kind: 'curtains' }; // the 3D room's curtains: drawn over the window, or open again (owner, 2026-12-22, #101)

export type HouseObject = {
  id: string;
  label: string;
  action: HouseAction;
  /** The rendered layer group whose default-state rect places the button. */
  group: string;
  /** A coverage mask for a button inside a bigger layer (nameplate, trophies, folders, stickers). */
  mask?: string;
  /** Toys live in the box until it is opened. */
  toy?: boolean;
};

const fill = (template: string, values: Record<string, string>) =>
  template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`);

export const TROPHIES = ['trophy_1_cup', 'trophy_2_bolt', 'trophy_3_plaque', 'trophy_4_medal'] as const;

/**
 * @param folderTabs the repo names printed on the rendered folder tabs (house2d-layout.json),
 *   so each folder is named for what the visitor sees. Without them, the GitHub order is used.
 */
export function houseObjects(site: SiteContent, github: GithubData, folderTabs?: Record<string, string>): HouseObject[] {
  const ui = site.ui;
  const t = (key: string) => {
    const v = ui[key];
    if (v === undefined) throw new Error(`content/site.ts ui is missing "${key}"`);
    return v;
  };
  const title = (id: string) => site.sections.find((s) => s.id === id)?.title ?? id;
  const objects: HouseObject[] = [];

  objects.push({ id: 'toybox', label: t('label.toybox'), action: { kind: 'box' }, group: 'toybox' });
  objects.push({ id: 'nameplate', label: t('label.nameplate'), action: { kind: 'index' }, group: 'toybox', mask: 'nameplate__closed' });
  objects.push({ id: 'welcome_note', label: t('label.welcomeNote'), action: { kind: 'note' }, group: 'welcome_note' });

  // Spilled toys (in the box until it opens)
  for (const [objectId, projectId] of BLOCKS) {
    const p = site.projects.find((x) => x.id === projectId);
    if (!p) continue;
    objects.push({
      id: objectId, toy: true, group: objectId,
      label: fill(t('label.block'), { title: p.title }),
      action: { kind: 'section', section: 'projects', focus: `project-${p.id}`, one: true },
    });
  }
  objects.push({ id: 'flask_paper', toy: true, group: 'flask_paper', label: t('label.flaskPaper'), action: { kind: 'section', section: 'research' } });
  objects.push({ id: 'flask_ra', toy: true, group: 'flask_ra', label: t('label.flaskRa'), action: { kind: 'section', section: 'experience', focus: 'research-assistant', one: true } }); // its own card, in Experience (owner, 2026-12-12)
  objects.push({ id: 'controller', toy: true, group: 'controller', label: fill(t('label.controller'), { section: title('hackathons') }), action: { kind: 'section', section: 'hackathons' } });
  objects.push({ id: 'photo_prints', toy: true, group: 'photo_prints', label: t('label.prints'), action: { kind: 'section', section: 'photos' } });

  // Set pieces
  objects.push({ id: 'trophy_shelf', label: t('label.shelf'), action: { kind: 'section', section: 'achievements' }, group: 'trophy_shelf' });
  TROPHIES.forEach((mask, i) => {
    const a = site.achievements[i];
    if (!a) return;
    objects.push({
      id: mask, group: 'trophy_shelf', mask,
      label: fill(t('label.trophy'), { name: a.label }),
      action: { kind: 'section', section: 'achievements', focus: `achievement-${a.id}` },
    });
  });
  objects.push({ id: 'papers_education', label: t('label.papersEducation'), action: { kind: 'section', section: 'education' }, group: 'papers_education' });
  objects.push({ id: 'papers_interests', label: t('label.papersInterests'), action: { kind: 'section', section: 'interests' }, group: 'papers_interests' });
  objects.push({ id: 'desk_laptop', label: t('label.laptop'), action: { kind: 'section', section: 'skills', focus: 'coursework' }, group: 'desk_laptop' });
  for (const s of site.skills.filter((x) => x.placement === 'laptop')) {
    objects.push({
      id: `sticker_${s.id}`, group: 'desk_laptop', mask: `sticker_${s.id}`,
      label: fill(t('label.stickerLaptop'), { name: s.label }),
      action: { kind: 'section', section: 'skills', focus: `skill-${s.id}` },
    });
  }
  // The desk is one object in the room (owner, 2026-12-23): it leads to its close-up, where the papers, the laptop and
  // its stickers are each a button of their own (House.tsx, `inRoom`).
  objects.push({ id: 'desk', label: t('label.desk'), action: { kind: 'section', section: 'education' }, group: 'desk' });
  objects.push({ id: 'folder_box', label: t('label.folderBox'), action: { kind: 'section', section: 'github' }, group: 'folder_box' });
  objects.push({ id: 'folder_00_runonrise', label: t('label.heroFolder'), action: { kind: 'section', section: 'experience', focus: 'runonrise', one: true }, group: 'folder_box', mask: 'folder_00_runonrise' }); // Runonrise alone, not the RA card too (owner, 2026-12-12)
  github.folders.slice(0, Math.min(site.github.maxFolders - 1, HUNG.length)).forEach((f, i) => {
    const mask = HUNG[i]!;
    const name = folderTabs?.[mask] ?? f.name;
    objects.push({ id: mask, group: 'folder_box', mask, label: fill(t('label.folder'), { name }), action: { kind: 'section', section: 'github', focus: repoAnchor(name), one: true } });
  });
  objects.push({ id: 'mailbox', label: t('label.mailbox'), action: { kind: 'section', section: 'contact' }, group: 'mailbox' });
  objects.push({
    id: 'bridge', label: t('label.bridge'), group: 'bridge',
    action: { kind: 'leave', url: site.person.links.linkedin, title: t('leave.title.linkedin') },
  });
  // Step 6 (#125): the plan of the house on the front door, and the framed photo. (A phone's room shows neither wall: there
  // they are reached from All sections.)
  objects.push({ id: 'door_folder', label: t('label.doorFolder'), action: { kind: 'section', section: 'blueprint' }, group: 'door_folder' });
  objects.push({ id: 'photo_frame', label: t('label.framedPhoto'), action: { kind: 'section', section: 'beginning' }, group: 'photo_frame' });
  objects.push({ id: 'tv', label: t('label.tv'), action: { kind: 'menu' }, group: 'tv' });
  // the curtains, in the 3D room only: they change its light, there is nothing to read behind them, so the plain HTML
  // needs no equivalent. (The front door is shut and no longer an object: owner, 2026-12-22, #101)
  objects.push({ id: 'curtains', label: t('label.curtains'), action: { kind: 'curtains' }, group: 'curtains' });
  objects.push({ id: 'light_switch', label: t('label.lightSwitch'), action: { kind: 'lamp' }, group: 'light_switch' });
  return objects;
}

/** Folders whose printed tab no longer matches the GitHub order: time to re-print and re-render. */
export function folderDrift(github: GithubData, folderTabs: Record<string, string>): string[] {
  return github.folders.slice(0, HUNG.length).flatMap((f, i) => {
    const mask = HUNG[i]!;
    const printed = folderTabs[mask];
    return printed !== undefined && printed !== f.name ? [`${mask}: printed "${printed}", GitHub order says "${f.name}"`] : [];
  });
}

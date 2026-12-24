// What the prerender writes into the page for the house (<script type="application/json"
// id="pf-house">), so the content file is never bundled into the house's JavaScript.
import type { HouseObject } from './objects';

export const HOUSE_UI_KEYS = [
  'allSections',
  'roomSettings',
  'mainMenu',
  'theme.lamplit',
  'theme.daylight',
  'sound.on',
  'sound.off',
  'backToRoom',
  'putBack',
  'mail.hello', 'mail.write', 'mail.writing', 'mail.again', 'mail.fields', 'mail.typo', 'mail.note.name', 'mail.note.email', 'mail.note.typo', 'mail.note.message', 'mail.full', 'mail.failed',
  'papers.pick', 'papers.list', 'papers.next', 'papers.count',
  'project.golazo', 'project.all',
  'plan.start', 'plan.where', 'plan.built', 'plan.found', 'plan.all', 'plan.tick',
  'intro.again', 'tape.pause',
  'label.pelari', 'pelari.1', 'pelari.2', 'pelari.3',
  'flask.more', 'flask.again', 'flask.wake', 'flask.paper.1', 'flask.paper.2', 'flask.paper.3', 'flask.ra.1', 'flask.ra.2', 'flask.ra.3', 'flask.ra.4',
  'seeAll',
  'label.toyboxClose',
  'showNames',
  'showNote',
  'pinNote', 'photos.next', 'photos.prev', 'photos.count',
  // the laptop's plant game (#97)
  'plant.name', 'plant.health', 'plant.happy', 'plant.play', 'plant.again', 'plant.stop', 'plant.wants', 'plant.wrong', 'plant.done', 'plant.record', 'plant.scores', 'plant.scores.none', 'plant.time',
  'plant.aside.milk', 'plant.aside.song', 'plant.aside.coffee', 'plant.aside.story', 'plant.aside.sunglasses', 'plant.aside.joke', 'plant.aside.scarf',
  'plant.thanks.milk', 'plant.thanks.song', 'plant.thanks.coffee', 'plant.thanks.story', 'plant.thanks.sunglasses', 'plant.thanks.joke', 'plant.thanks.scarf',
  'plant.word.milk', 'plant.word.song', 'plant.word.coffee', 'plant.word.story', 'plant.word.sunglasses', 'plant.word.joke', 'plant.word.scarf',
  'plant.do.milk', 'plant.do.song', 'plant.do.coffee', 'plant.do.story', 'plant.do.sunglasses', 'plant.do.joke', 'plant.do.scarf',
  'plant.thing.milk', 'plant.thing.song', 'plant.thing.coffee', 'plant.thing.story', 'plant.thing.sunglasses', 'plant.thing.joke', 'plant.thing.scarf',
  'carousel.prev',
  'carousel.next',
  'house.skipLink',
  'tidyUp',
  'hintBox',
  'live.boxOpen',
  'live.allAway',
  // the 3D room (Step 5, #80)
  'lampOn', 'lampOnly', 'lampOff',
  'resume', 'see3d', 'flatHouse', 'loading', 'loaded', 'smoother',
] as const;

export type HouseData = {
  name: string;
  roleLine: string;
  aboutIntro: string;
  sections: { id: string; title: string }[];
  objects: HouseObject[];
  ui: Record<string, string>;
};

export function readHouseData(): HouseData | null {
  try {
    const el = document.getElementById('pf-house');
    return el ? (JSON.parse(el.textContent ?? '') as HouseData) : null;
  } catch {
    return null;
  }
}

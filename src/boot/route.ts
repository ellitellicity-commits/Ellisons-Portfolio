// Device routing (ARCHITECTURE.md, Device routing). Pure, so it is unit tested.
// The inline boot script runs this before paint.

export type RouteInput = {
  param: string | null; // ?view=
  saved: string | null; // localStorage pf:view
  width: number; // CSS px
  coarse: boolean; // (pointer: coarse)
  shortSide: number; // shorter screen side, CSS px
  saveData: boolean;
  deviceMemory: number | undefined;
  houseShipped: boolean; // false until the 2D house ships: the plain view is the default landing
  /** Preview and dev builds only: ?view=plain still reaches the plain view with JavaScript on, for
   *  tests and checking. Production never routes to it once the house ships (#40). */
  plainParam?: boolean;
};

export type Route = { view: 'plain' | 'house'; phone: boolean; weak: boolean; offer3d: false };

const VIEWS = ['plain', 'house', '3d'];
/** Once the house ships there is no visible plain view (#40): the plain HTML stays underneath,
 *  for no-JS visitors, crawlers and the failure card, but nothing routes to it. */
const SHIPPED_VIEWS = ['house', '3d'];

/** A phone: under 768 CSS px wide, or touch-first with a shorter side under 500 (DESIGN.md, #12). */
export function isPhone(width: number, coarse: boolean, shortSide: number): boolean {
  return width < 768 || (coarse && shortSide < 500);
}

export function decideView(i: RouteInput): Route {
  const phone = isPhone(i.width, i.coarse, i.shortSide);
  const weak = i.saveData || (i.deviceMemory !== undefined && i.deviceMemory <= 2);
  const views = i.houseShipped ? SHIPPED_VIEWS : VIEWS;
  const param = i.param && (views.includes(i.param) || (i.param === 'plain' && i.plainParam)) ? i.param : null; // unknown ?view= is ignored
  const saved = i.saved && views.includes(i.saved) ? i.saved : null;

  let view: string;
  if (param) view = param;
  else if (saved) view = saved;
  else view = i.houseShipped ? 'house' : 'plain'; // weak devices too: the light 2D house (#40)

  // The 3D room is not built yet, and is never offered on phones: 3D falls back to the 2D house.
  if (view === '3d') view = 'house';
  return { view: view as Route['view'], phone, weak, offer3d: false };
}

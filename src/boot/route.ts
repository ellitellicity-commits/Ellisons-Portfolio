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
};

export type Route = { view: 'plain' | 'house'; phone: boolean; weak: boolean; offer3d: false };

const VIEWS = ['plain', 'house', '3d'];

/** A phone: under 768 CSS px wide, or touch-first with a shorter side under 500 (DESIGN.md, #12). */
export function isPhone(width: number, coarse: boolean, shortSide: number): boolean {
  return width < 768 || (coarse && shortSide < 500);
}

export function decideView(i: RouteInput): Route {
  const phone = isPhone(i.width, i.coarse, i.shortSide);
  const weak = i.saveData || (i.deviceMemory !== undefined && i.deviceMemory <= 2);
  const param = i.param && VIEWS.includes(i.param) ? i.param : null; // unknown ?view= is ignored
  const saved = i.saved && VIEWS.includes(i.saved) ? i.saved : null;

  let view: string;
  if (param) view = param;
  else if (saved) view = saved;
  else if (weak) view = 'plain'; // with "Visit the house anyway"
  else view = i.houseShipped ? 'house' : 'plain';

  // The 3D room is not built yet, and is never offered on phones: 3D falls back to the 2D house.
  if (view === '3d') view = 'house';
  return { view: view as Route['view'], phone, weak, offer3d: false };
}

// The Runonrise folder's cutscene (SailCutscene.tsx) plays once per visit, and never under reduced motion.
export const KEY = 'pf:sails';
/** Its one time this visit is still to come. */
export const sailsDue = () => {
  try {
    return !sessionStorage.getItem(KEY) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

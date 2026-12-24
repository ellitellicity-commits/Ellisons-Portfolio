// What a visitor has found in the house so far (#125): the blueprint ticks it off. Kept in their own browser only.
const KEY = 'pf:found';

export function foundSoFar(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(kept) ? kept.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function find(place: string) {
  const all = foundSoFar();
  if (all.includes(place)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...all, place]));
  } catch {
    /* storage is off: the plan simply starts afresh each time */
  }
}

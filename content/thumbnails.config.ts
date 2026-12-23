// Hackathon thumbnails (team screenshots), approved 2026-12-02. Alt text from CONTENT.md.
// The source screenshot filenames are added by the photo pipeline step (ASSETS.md), which
// keeps them out of the content, the generated files and the built HTML.
import type { ThumbnailEntry } from '../src/content/types';

const credit = 'Team: Bytes of the Round Table' as const;

export const thumbnails: ThumbnailEntry[] = [
  {
    id: 'ascent-title',
    entry: 'ascent',
    role: 'primary',
    credit,
    alt: 'Ascent title card on a deep purple background: a "Crash game" tag, the title ASCENT, the lines "Ride it up. Cash out before it crashes.", a 24.70x multiplier box, and a red and white rocket trailing an orange arc past two casino chips.',
  },
  {
    id: 'ascent-play',
    entry: 'ascent',
    role: 'extra',
    credit,
    alt: 'Ascent gameplay: a shuttle-style rocket climbs through falling rain under a large 1.24x multiplier, beside a panel with a play-credit balance, the wager, recent launches and a yellow "Bet next launch" button.',
  },
  {
    id: 'forest-play',
    entry: 'forest-you-forgot',
    role: 'primary',
    credit,
    alt: 'Forest You Forgot gameplay in pixel art: a red squirrel with acorns on a dirt path in an autumn park of orange trees, benches and lamps, a "Space" prompt above it, and a season bar with "Year 1" across the top.',
  },
  {
    id: 'forest-menu',
    entry: 'forest-you-forgot',
    role: 'extra',
    credit,
    alt: 'Forest You Forgot title screen in pixel art: a park with trees, lamps and a fence around a brown menu panel reading "Bury acorns. Survive the year. Every stash you forget becomes a tree.", with Play, How to play, Settings and Quit, the keyboard controls, and a red squirrel on the panel\'s top edge.',
  },
  {
    id: 'vault-card',
    entry: 'vault',
    role: 'primary',
    credit,
    alt: 'V.A.U.L.T. project card on navy: a magnifying glass over a small red and blue node graph, beside the text "OLG · AML" and "Anti-Money Laundering".',
  },
  {
    // the owner's picture (2026-12-23). Its hackathon's team is not on record, so it carries no credit
    id: 'retainiq-card',
    entry: 'retainiq',
    role: 'primary',
    credit: null,
    alt: 'RetainIQ title card on near-black: a green rounded tile with a white lightning bolt beside the name RetainIQ, and under it the line "Know who\'s leaving, before they leave."',
  },
];

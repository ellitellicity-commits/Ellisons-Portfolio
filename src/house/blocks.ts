// The project blocks and the project each stands for.
export const BLOCKS = [
  ['block_golazo26', 'golazo26'],
  ['block_vault', 'vault'],
  ['block_floodnet-jamaica', 'floodnet'],
  ['block_pomodorocritter', 'pomodorocritter'],
] as const;
export type BlockId = (typeof BLOCKS)[number][0];
export const isBlock = (id: string | null | undefined): id is BlockId => BLOCKS.some(([b]) => b === id);

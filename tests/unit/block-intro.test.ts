import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { blockFrame, blockPose, DOOR_OPEN, FRAMES, heldBlock, LASTS, props } from '../../src/house/block-intro';
import { BLOCKS, isBlock } from '../../src/house/blocks';

const BLOCKS_SHOWN = BLOCKS.map(([id]) => id);

describe("the building blocks' intros (#100)", () => {
  it('has one for every project block, and for nothing else', () => {
    expect(Object.keys(LASTS).sort()).toEqual([...BLOCKS_SHOWN].sort());
    expect(isBlock('flask_paper')).toBe(false);
  });
  it.each(BLOCKS_SHOWN)('%s: short, ends with nothing left flying, and settles', (id) => {
    expect(LASTS[id]).toBeLessThanOrEqual(3600); // a moment, and the words are there from the start
    const { props: all, cues } = props(id, 1440, 900);
    for (const p of all) if (p.key !== 'critter') expect(p.at(Infinity), p.key).toBeNull();
    for (const p of all) if (p.key !== 'critter') expect(p.at(LASTS[id]), p.key).toBeNull();
    expect(cues.map(([ms]) => ms)).toEqual(cues.map(([ms]) => ms).sort((a, b) => a - b));
    expect(cues.at(-1)![0]).toBeLessThan(LASTS[id]);
    const end = blockPose(id, Infinity);
    for (const v of Object.values(end)) expect(Number.isFinite(v)).toBe(true);
    expect([end.hop, Math.abs(end.lean), Math.abs(end.nod)]).toEqual([0, 0, 0]);
  });
  it.each(BLOCKS_SHOWN)('%s: every picture it asks for is there', (id) => {
    for (let t = -300; t < LASTS[id]; t += 20) expect(FRAMES[id]).toContain(blockFrame(id, blockPose(id, t, Math.max(0, t))));
    for (const f of FRAMES[id]) for (const m of ['lamplit', 'daylight']) for (const x of ['avif', 'webp']) expect(existsSync(`public/art/house2d/${m}/blocks/${id}_${f}.${x}`), f).toBe(true);
    for (const p of props(id, 1440, 900).props) {
      const all = new Set([p.src]);
      for (let t = -300; t < LASTS[id]; t += 20) { const s = p.at(t)?.src; if (s) all.add(s); }
      for (const s of all) expect(existsSync(`public/art/house2d/intros/${s}.webp`), s).toBe(true);
    }
  });
  it('the vault is shut until its dial has turned, then stays open', () => {
    expect(blockPose('block_vault', 900).door).toBe(0);
    expect(blockPose('block_vault', Infinity).door).toBe(DOOR_OPEN);
  });
  it.each([[1440, 900], [1024, 768], [390, 844], [320, 568]])('is held inside a %i x %i window, clear of its page', (w, h) => {
    const s = heldBlock(w, h);
    expect(s.x - s.side / 2).toBeGreaterThanOrEqual(0);
    if (w / h > 0.8) expect(s.x + s.side / 2).toBeLessThanOrEqual(w * 0.49);
  });
});

/** The loading scene's render as pixel art (#125): the steps scripts/pixel-island.ts and the loading screen share. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

export type Time = 'day' | 'night';
export type Size = { w: number; h: number; /** the middle of the cut, across the render */ cx: number; colours: number };
export const PIXELS = {
  /** the set in the room: 4 x 3, the house in the middle of it */
  tv: { w: 160, h: 120, cx: 0.5, colours: 32 },
} satisfies Record<string, Size>;

const RAW: Record<Time, string> = { day: 'art/exports/loading/raw', night: 'art/exports/loading/raw_night' };
const layersOf = (time: Time) => (JSON.parse(readFileSync(join(RAW[time], 'manifest.json'), 'utf8')) as { layers: string[] }).layers;

/** The render's layers in one picture, half size (sharp's composite of ten 4K pictures is slow and needs no more). */
export async function stack(time: Time, layers = layersOf(time)): Promise<Buffer> {
  const [first, ...rest] = await Promise.all(layers.map((l) => sharp(join(RAW[time], `${l}.png`)).resize(1920, 1080).png().toBuffer()));
  return sharp(first).composite(rest.map((input) => ({ input }))).png().toBuffer();
}

/** Small, a little richer, few colours, no smoothing between them. */
export async function pixelate(picture: Buffer, { w, h, cx, colours }: Size): Promise<Buffer> {
  const { width = 0, height = 0 } = await sharp(picture).metadata();
  const cut = Math.min(width, Math.round((height * w) / h));
  const left = Math.max(0, Math.min(width - cut, Math.round(width * cx - cut / 2)));
  const small = await sharp(picture).extract({ left, top: 0, width: cut, height }).resize(w, h, { kernel: 'cubic' }).modulate({ saturation: 1.3 }).sharpen({ sigma: 0.6 }).png().toBuffer();
  return sharp(small).png({ palette: true, colours, dither: 0.25, effort: 10 }).toBuffer();
}

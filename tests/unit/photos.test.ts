// The photo pipeline's steps, run on synthetic images only (the owner's originals never enter tests).
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { photoAllowlist } from '../../content/photos.config';
import { decodeOriented, encodeWithin, fitLongEdge, isHeldBack, leftoverMetadata, photoId, redact, renderMask, type Raw } from '../../scripts/photo-pipeline';

/** A black-and-white checkerboard: sharp detail that a blur flattens. */
function checker(width: number, height: number, cell = 4): Raw {
  const data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.fill(((x / cell) ^ (y / cell)) & 1 ? 255 : 0, (y * width + x) * 3, (y * width + x) * 3 + 3);
  return { data, width, height, channels: 3 };
}
/** Standard deviation of the grey values inside a box: high on the checkerboard, low once blurred. */
function spread(img: Raw, x0: number, y0: number, w: number, h: number): number {
  const v: number[] = [];
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) v.push(img.data[(y * img.width + x) * 3]!);
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  return Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
}

describe('photo ids', () => {
  it('turns the allowlisted names into stable output ids', () => {
    expect(photoAllowlist.map(photoId)).toEqual(['thunderhacks-ii-1', 'thunderhacks-ii-2', 'on-the-beach', 'bramhacks-2025', 'research-assistant-1']);
  });
  it('recognises the held-back names in any case or separator', () => {
    expect(isHeldBack(['Ellison', 'ThunderhacksII', 'Win.JPEG'].join('_'))).toBe(true);
    expect(isHeldBack(['ellison', 'researchassistant', '2.heic'].join('-'))).toBe(true);
    expect(photoAllowlist.some(isHeldBack)).toBe(false);
  });
});

describe('redaction', () => {
  it('blurs inside a rectangle and leaves the rest untouched', async () => {
    const img = checker(400, 300);
    const out = await redact(img, [{ kind: 'rect', x: 0.25, y: 0.25, w: 0.25, h: 0.25 }]);
    expect(spread(out, 100, 75, 100, 75)).toBeLessThan(5); // inside: detail gone
    expect(spread(out, 300, 200, 60, 60)).toBeGreaterThan(120); // far outside: unchanged
    expect(out.data.subarray(0, 3 * 40)).toEqual(img.data.subarray(0, 3 * 40));
  });

  it('fully covers a polygon that touches the photo border (no sharp strip at the edge)', async () => {
    const w = 1284;
    const h = 945;
    const regions = [{ kind: 'polygon' as const, points: [[0, 0.07], [0.47, 0.108], [0.47, 0.192], [0, 0.158]] as [number, number][] }];
    const mask = await renderMask(regions, w, h);
    for (const y of [Math.round(0.12 * h), Math.round(0.14 * h), Math.round(0.155 * h)]) {
      for (const x of [0, 1, 2, 5, 300, 600]) expect(mask[y * w + x]).toBeGreaterThanOrEqual(245);
    }
    expect(mask[Math.round(0.5 * h) * w + 900]).toBe(0);
    const out = await redact(checker(w, h), regions);
    expect(spread(out, 0, Math.round(0.11 * h), 12, 30)).toBeLessThan(25);
  });

  it('returns the image unchanged when there are no regions', async () => {
    const img = checker(64, 64);
    expect(await redact(img, [])).toBe(img);
  });
});

describe('orientation, sizes and metadata', () => {
  it('applies EXIF orientation to the pixels before anything else', async () => {
    const wide = await sharp({ create: { width: 60, height: 40, channels: 3, background: '#f00' } }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const img = await decodeOriented(wide);
    expect([img.width, img.height]).toEqual([40, 60]);
  });

  it('never upscales and keeps the aspect ratio', () => {
    expect(fitLongEdge(1284, 945, 1600)).toEqual({ width: 1284, height: 945 });
    expect(fitLongEdge(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitLongEdge(4096, 3072, 1080)).toEqual({ width: 1080, height: 810 });
  });

  it('writes no metadata, and the check catches EXIF and GPS when present', async () => {
    const tagged = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#0a0' } })
      .jpeg()
      .withExif({ IFD0: { Artist: 'Test' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '11/1 58/1 0/1' } })
      .toBuffer();
    expect(await leftoverMetadata(tagged)).toContain('exif');
    const img = await decodeOriented(tagged);
    for (const format of ['avif', 'jpeg', 'webp'] as const) {
      const { buf } = await encodeWithin(img, { width: 32, height: 32 }, format, 50 * 1024);
      expect(await leftoverMetadata(buf)).toEqual([]);
    }
  });

  it('steps the quality down to fit a budget, and fails when it cannot', async () => {
    const img = checker(800, 600, 1);
    const roomy = await encodeWithin(img, { width: 800, height: 600 }, 'jpeg', 2000 * 1024);
    const tight = await encodeWithin(img, { width: 800, height: 600 }, 'jpeg', roomy.buf.length - 1);
    expect(tight.quality).toBeLessThan(roomy.quality);
    await expect(encodeWithin(img, { width: 800, height: 600 }, 'jpeg', 1024)).rejects.toThrow(/cannot fit/);
  });
});

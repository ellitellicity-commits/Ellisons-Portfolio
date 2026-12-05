// The photo pipeline's steps, kept free of file-system paths so the unit tests can run them on
// synthetic images. scripts/build-photos.ts wires them to the owner's folder (ASSETS.md, Photo pipeline).
import sharp from 'sharp';
import { HELD_BACK } from '../src/content/rules';
import type { Redaction } from '../src/content/types';

export type Raw = { data: Buffer; width: number; height: number; channels: 3 };

/** Output id from a source name: `Ellison_ThunderhacksII_1.JPG` → `thunderhacks-ii-1`. */
export function photoId(file: string): string {
  return file
    .replace(/\.[^.]+$/, '')
    .replace(/^Ellison[_-]/, '')
    .replace(/II(?=[_-]|$)/g, '_II')
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .split(/[_\s-]+/)
    .filter(Boolean)
    .join('-')
    .toLowerCase();
}

/** True when a name or text mentions a held-back photo (any case, `_` or `-`). */
export const isHeldBack = (text: string) => HELD_BACK.some((r) => r.test(text));

/** Decodes a source with its EXIF orientation applied to the pixels, as 8-bit sRGB with no alpha. */
export async function decodeOriented(input: Buffer | string): Promise<Raw> {
  const { data, info } = await sharp(input).rotate().toColourspace('srgb').removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height, channels: 3 };
}

/** Blur strength from ASSETS.md: radius at least 2% of the width; feathered edge about 1% of the width. */
export const blurSigma = (width: number) => Math.max(2, 0.02 * width);
export const featherPx = (width: number) => Math.max(1, Math.round(0.01 * width));

/**
 * The mask for the blur: white over every region, grown by the feather width and then softened,
 * so the edge fades but the region itself is fully covered (≥ 97% at its own border). Drawn on a
 * canvas padded by `maskPad` on every side, because the renderer clips the softening at the canvas
 * edge (a region touching the photo's border would fade to ~40% there); `renderMask` crops it back.
 */
export const maskPad = (width: number) => 4 * featherPx(width);
export function maskSvg(regions: Redaction[], width: number, height: number): string {
  const f = featherPx(width);
  const P = maskPad(width);
  const X = (v: number) => P + v * width;
  const Y = (v: number) => P + v * height;
  const shapes = regions.map((r) => {
    if (r.kind === 'rect') {
      return `<rect x="${X(r.x) - f}" y="${Y(r.y) - f}" width="${r.w * width + 2 * f}" height="${r.h * height + 2 * f}" fill="#fff"/>`;
    }
    const pts = r.points.map(([px, py]) => `${X(px)},${Y(py)}`).join(' ');
    return `<polygon points="${pts}" fill="#fff" stroke="#fff" stroke-width="${2 * f}" stroke-linejoin="round"/>`;
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 2 * P}" height="${height + 2 * P}">` +
    `<defs><filter id="f" filterUnits="userSpaceOnUse" x="0" y="0" width="${width + 2 * P}" height="${height + 2 * P}"><feGaussianBlur stdDeviation="${f / 2}"/></filter></defs>` +
    `<rect width="100%" height="100%" fill="#000"/><g filter="url(#f)">${shapes.join('')}</g></svg>`
  );
}

/** The mask as one 8-bit channel at the photo's size (0 = untouched, 255 = fully blurred). */
export async function renderMask(regions: Redaction[], width: number, height: number): Promise<Buffer> {
  const P = maskPad(width);
  return sharp(Buffer.from(maskSvg(regions, width, height)))
    .extract({ left: P, top: P, width, height })
    .greyscale()
    .extractChannel(0)
    .raw()
    .toBuffer();
}

/** Applies the blur regions to full-size pixels (before any resize). No regions: returns the input. */
export async function redact(img: Raw, regions: Redaction[]): Promise<Raw> {
  if (!regions.length) return img;
  const { width, height } = img;
  const opts = { raw: { width, height, channels: 3 as const } };
  const blurred = await sharp(img.data, opts).blur(blurSigma(width)).raw().toBuffer();
  const mask = await renderMask(regions, width, height);
  const out = Buffer.alloc(img.data.length);
  for (let p = 0, i = 0; p < mask.length; p++, i += 3) {
    const a = mask[p]! / 255;
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(img.data[i + c]! * (1 - a) + blurred[i + c]! * a);
  }
  return { ...img, data: out };
}

/** Long-edge resize that never upscales. */
export function fitLongEdge(width: number, height: number, longEdge: number): { width: number; height: number } {
  const scale = Math.min(1, longEdge / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export type Format = 'avif' | 'jpeg' | 'webp';
const QUALITIES: Record<Format, number[]> = {
  avif: [62, 58, 54, 50, 46, 42, 38, 34],
  jpeg: [84, 80, 76, 72, 68, 64, 60],
  webp: [85],
};

/**
 * Encodes at the highest quality that fits the byte budget. Output carries no metadata
 * (sharp writes none unless asked to). Throws when even the lowest quality is over budget.
 */
export async function encodeWithin(img: Raw, size: { width: number; height: number }, format: Format, maxBytes: number) {
  const base = sharp(img.data, { raw: { width: img.width, height: img.height, channels: 3 } }).resize(size.width, size.height, { kernel: 'lanczos3' });
  for (const quality of QUALITIES[format]) {
    const s = base.clone();
    const buf =
      format === 'avif'
        ? await s.avif({ quality, effort: 6, chromaSubsampling: '4:2:0' }).toBuffer()
        : format === 'jpeg'
          ? await s.jpeg({ quality, mozjpeg: true, progressive: true }).toBuffer()
          : await s.webp({ quality, effort: 6 }).toBuffer();
    if (buf.length <= maxBytes) return { buf, quality };
  }
  throw new Error(`cannot fit ${format} ${size.width}x${size.height} under ${Math.round(maxBytes / 1024)} KB`);
}

/**
 * Re-reads an output and lists any metadata left in it: EXIF (GPS lives inside EXIF), XMP, IPTC,
 * ICC, PNG text chunks, plus a byte search for the EXIF and XMP markers.
 */
export async function leftoverMetadata(buf: Buffer): Promise<string[]> {
  const m = await sharp(buf).metadata();
  const found: string[] = [];
  if (m.exif) found.push('exif');
  if (m.xmp) found.push('xmp');
  if (m.iptc) found.push('iptc');
  if (m.icc) found.push('icc');
  if (m.comments?.length) found.push('text');
  if (buf.includes(Buffer.from('Exif\0\0'))) found.push('exif-marker');
  if (buf.includes(Buffer.from('<x:xmpmeta')) || buf.includes(Buffer.from('http://ns.adobe.com/xap/'))) found.push('xmp-marker');
  for (const chunk of ['tEXt', 'iTXt', 'zTXt', 'eXIf', 'iCCP']) {
    // PNG chunk names sit right after a 4-byte length; only checked in PNG files.
    if (m.format === 'png' && buf.includes(Buffer.from(chunk))) found.push(`png-${chunk}`);
  }
  return found;
}

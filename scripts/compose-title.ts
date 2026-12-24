/**
 * The site's name in oak with Pelari on it (art/scripts/render_title.py; owner, 2026-12-24).
 *   npx tsx scripts/compose-title.ts
 * -> public/thumbnail.jpg: what a shared link shows, over the main menu's pixel screen, blurred and faded
 * -> docs/readme/title.png: the README's title, on a clear ground
 * -> docs/readme/object-*.png: the README's objects, from the plain view's own pictures of them (public/art/glyphs)
 */
import { mkdirSync, statSync } from 'node:fs';
import sharp from 'sharp';

const IN = 'art/exports/title', README = 'docs/readme', W = 1200, H = 630;
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
mkdirSync(README, { recursive: true });

// the thumbnail
const title = await sharp(`${IN}/thumb.png`).resize(W, H).png().toBuffer();
const tall = Math.round((W * 192) / 256);
const screen = await sharp('public/art/loading/tv/dusk.webp').resize(W, tall, { kernel: 'nearest' }).png().toBuffer();
const back = await sharp(screen).extract({ left: 0, top: Math.round((tall - H) * 0.42), width: W, height: H }).blur(4.5).modulate({ saturation: 0.85, brightness: 1.04 }).png().toBuffer();
const veil = Buffer.from(`<svg width="${W}" height="${H}"><radialGradient id="g" r=".75"><stop offset="0" stop-color="#131C26" stop-opacity=".12"/><stop offset="1" stop-color="#131C26" stop-opacity=".5"/></radialGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
const alpha = await sharp(title).extractChannel('alpha').toBuffer();
/** The title's shadow on the screen, `down` px lower: it stands out in front of it. */
const shadow = async (soft: number, strength: number, down: number) => {
  const a = await sharp(alpha).blur(soft).linear(strength, 0).toColourspace('b-w').toBuffer();
  const whole = await sharp({ create: { width: W, height: H, channels: 3, background: '#0A0F16' } }).joinChannel(a).png().toBuffer();
  return { input: await sharp(whole).extract({ left: 0, top: 0, width: W, height: H - down }).toBuffer(), left: 0, top: down };
};
await sharp(back)
  .composite([{ input: veil }, await shadow(18, 0.75, 20), await shadow(4, 0.5, 6), { input: title }])
  .flatten()
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile('public/thumbnail.jpg');

// the README's
await sharp(await sharp(`${IN}/readme.png`).trim().toBuffer())
  .extend({ top: 20, bottom: 20, left: 20, right: 20, background: CLEAR })
  .resize({ width: 1800 })
  .png({ palette: true, quality: 95 })
  .toFile(`${README}/title.png`);
for (const g of ['projects', 'research', 'hackathons', 'experience', 'achievements', 'coursework', 'contact', 'linkedin'])
  await sharp(await sharp(`public/art/glyphs/${g}-192.png`).trim().toBuffer()).resize(180, 160, { fit: 'contain', background: CLEAR }).png({ palette: true, quality: 92 }).toFile(`${README}/object-${g}.png`);
for (const f of ['public/thumbnail.jpg', `${README}/title.png`]) console.log(f, `${Math.round(statSync(f).size / 1024)} KB`);

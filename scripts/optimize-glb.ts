/**
 * Step 4 (#44): compress the 3D room's files and check them against DESIGN.md's budgets.
 *
 *   art/exports/room3d/raw/<group>.glb   (art/scripts/export_glb.py)
 *   art/textures/bake/lightmap_*.png     (art/scripts/bake_lightmaps.py, pow-4 encoded)
 *     -> public/art/room3d/<group>.glb, public/art/room3d/lightmaps/*.ktx2, manifest.json
 *
 * GLBs: dedup, prune, weld, then KTX2 textures and Meshopt geometry (ASSETS.md, Export settings).
 * KTX2 needs KTX-Software's `ktx` (#45). Sheets and lightmaps use ETC1S (BasisLZ); the brand sheets
 * (Runonrise emblem, LinkedIn [in] mark) are always UASTC, so their colours are never quantised.
 *
 * Budgets (DESIGN.md, Performance Budget, revised 2026-12-15): each file under its cap,
 * lightmaps <= 2.2 MB, the whole 3D scene <= 15.5 MB. Warns when any is exceeded; --strict exits 1.
 *
 * Run: npx tsx scripts/optimize-glb.ts [--only toybox,bridge]
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { type Document, NodeIO, type Texture } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname;
const RAW = join(ROOT, 'art/exports/room3d/raw');
const BAKE = join(ROOT, 'art/textures/bake');
const OUT = join(ROOT, 'public/art/room3d');

const KB = 1024;
/** DESIGN.md, Performance Budget, per file (KB; revised by the owner 2026-12-15: the look first). */
const BUDGET: Record<string, number> = {
  'room-shell': 4300, furniture: 3170, pile: 330, toybox: 460,
  'toy-blocks': 810, 'toy-flasks': 1430, 'toy-controller': 460, 'toy-prints': 200,
  mailbox: 150, 'mailbox-fine': 190, 'folders-fine': 420, 'runonrise-fine': 220, 'engine-fine': 120, 'flasks-fine': 1600, 'blocks-fine': 700, 'controller-fine': 280, bridge: 460, folderbox: 360, extras: 850, trophies: 520, desk: 600, lights: 40, keepsakes: 1000,
};
// Owner 2026-12-16 (#75, option B): lightmaps and sheen maps in UASTC, which made them ~5x larger.
const LIGHTMAP_BUDGET_KB = 10600;
const SCENE_BUDGET_KB = 22000;
/** Served sizes per map kind (DESIGN.md: the light at the bake's full 2048, owner 2026-12-15: smooth
 * and clean, never fuzzy; the sheen at 1024, #75: it is soft, and 1024 looked the same as 2048). */
const LIGHTMAP_SIZE: Record<string, number> = { lightmap: 2048, glossmap: 1024, drawnlight: 2048, drawnsheen: 1024, ceilinglight: 2048, ceilingsheen: 1024 };

/**
 * Per group: the side each map is served at (the bake may be larger). normal 0 drops the normal map
 * (the low-poly shape and the baked colour carry the form; a normal map costs as much as the colour).
 */
type Sizes = { color: number; normal: number; orm: number; quality: number };
// colour at ETC1S's top quality: 192 left faint blocks on smooth paint (owner 2026-12-15: no fuzz)
const DEFAULT_SIZES: Sizes = { color: 1024, normal: 512, orm: 512, quality: 255 };
// Owner 2026-12-15: a steady compression, no aggressive cuts; the room should look like the 2D art.
const BIG: Partial<Sizes> = { color: 4096, normal: 2048, orm: 2048 };
const LARGE: Partial<Sizes> = { color: 2048, normal: 1024, orm: 1024 };
// Owner 2026-12-15: no normal maps on the lightmapped groups. Their light is baked (the lightmap
// carries the shading), so a normal map would only bend the brass reflections; it cost 3.2 MB.
const BAKED_LIGHT: Partial<Sizes> = { normal: 0 };
const SIZES: Record<string, Partial<Sizes>> = {
  'room-shell': { ...BIG, ...BAKED_LIGHT }, furniture: { ...BIG, ...BAKED_LIGHT },
  extras: { ...LARGE, ...BAKED_LIGHT }, toybox: { ...LARGE, ...BAKED_LIGHT },
  folderbox: { ...LARGE, ...BAKED_LIGHT }, bridge: { ...LARGE, ...BAKED_LIGHT },
  mailbox: BAKED_LIGHT,
  // the desk's papers and lid: small print, read up close
  desk: { color: 2048, normal: 0, orm: 512 },
  // seen up close after a click: served at the sheets' full 2048
  'toy-blocks': LARGE, 'toy-controller': LARGE,
  // the crocheted flasks: every stitch in the normal map, finer than a pixel from the 3D camera,
  // broke into speckle under the room's light (2026-12-16); the geometry keeps the rows, and the 2D
  // renders show them matte and smooth
  'toy-flasks': { ...LARGE, normal: 0 },
  'blocks-fine': { color: 1024, normal: 0, orm: 0, quality: 255 },
  'flasks-fine': { color: 1024, normal: 1536, orm: 512 }, // held up to the visitor: every stitch
};

const only = (() => {
  const i = process.argv.indexOf('--only');
  return i > 0 ? new Set((process.argv[i + 1] ?? '').split(',')) : null;
})();

function kb(bytes: number): number {
  return Math.round(bytes / KB);
}

/** Which slot a texture fills (the first material slot that uses it). */
function role(doc: Document, tex: Texture): { slot: 'color' | 'normal' | 'orm'; brand: boolean; clear?: boolean } {
  const brand = /_brand_/.test(tex.getName());
  for (const m of doc.getRoot().listMaterials()) {
    if (m.getBaseColorTexture() === tex) return { slot: 'color', brand, clear: m.getAlphaMode() === 'BLEND' }; // (it keeps its clear ground)
    if (m.getNormalTexture() === tex) return { slot: 'normal', brand };
  }
  return { slot: 'orm', brand };
}

/**
 * KTX2 through KTX-Software's `ktx create` (#45), not gltf-transform's toktx(): that one turns RDO off
 * for normal maps, which left them near raw size. ETC1S (BasisLZ) for colour, normal (normal mode)
 * and ORM; UASTC only for the brand sheets, so the Runonrise and [in] colours are never quantised.
 */
async function encodeTextures(doc: Document, sizes: Sizes): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'pf-ktx-'));
  try {
    for (const [i, tex] of doc.getRoot().listTextures().entries()) {
      const img = tex.getImage();
      if (!img || tex.getMimeType() === 'image/ktx2') continue;
      const { slot, brand, clear } = role(doc, tex);
      // the brand sheet's colour is the mark itself; its relief and finish are plain
      const side = brand ? (slot === 'color' ? 512 : 256) : sizes[slot];
      const uastc = brand && slot === 'color';
      const src = join(dir, `${i}.png`);
      const out = join(dir, `${i}.ktx2`);
      const meta = await sharp(img).metadata();
      const w = Math.min(side, meta.width ?? side);
      await (clear ? sharp(img).ensureAlpha() : sharp(img).removeAlpha()).resize(w, w, { kernel: 'lanczos3', fit: 'fill' }).png().toFile(src);
      const fmt = slot === 'color'
        ? ['--format', clear ? 'R8G8B8A8_SRGB' : 'R8G8B8_SRGB', '--assign-tf', 'srgb']
        : ['--format', 'R8G8B8_UNORM', '--assign-tf', 'linear'];
      const codec = uastc
        ? ['--encode', 'uastc', '--uastc-quality', '2', '--zstd', '18']
        : ['--encode', 'basis-lz', '--qlevel', String(slot === 'color' ? sizes.quality : 255), '--clevel', '2',
          ...(slot === 'normal' ? ['--normal-mode'] : [])];
      execFileSync('ktx', ['create', '--generate-mipmap', ...fmt, ...codec, src, out], { stdio: 'pipe' });
      tex.setImage(new Uint8Array(readFileSync(out))).setMimeType('image/ktx2').setURI('');
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
}

async function optimizeGlb(group: string): Promise<number> {
  await MeshoptEncoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(join(RAW, `${group}.glb`));
  // Blender suffixes copies (.001) because the full-detail originals keep their names: the 3D room
  // finds parts by name, so each node takes its part or pile type name back.
  for (const node of doc.getRoot().listNodes()) {
    const x = node.getExtras() as Record<string, unknown>;
    const clean = (x.pf_part ?? x.pf_pile_type ?? node.getName().replace(/\.\d{3}$/, '')) as string;
    node.setName(clean);
    node.getMesh()?.setName(clean);
  }
  const sizes: Sizes = { ...DEFAULT_SIZES, ...SIZES[group] };
  if (!sizes.normal) for (const m of doc.getRoot().listMaterials()) m.setNormalTexture(null);
  await doc.transform(dedup(), prune({ keepExtras: true, keepAttributes: true, keepLeaves: true }), weld());
  await encodeTextures(doc, sizes);
  // the island's own numbers (its light, its sway), all 0 .. 1: one byte each
  if (group === 'outside')
    for (const p of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()))
      for (const k of p.listSemantics().filter((s) => s.startsWith('_'))) {
        const a = p.getAttribute(k)!;
        a.setArray(Uint8Array.from(a.getArray()!, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255))).setNormalized(true);
      }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', ...(group === 'outside' ? { quantizePosition: 16 } : {}) }));
  const out = join(OUT, `${group}.glb`);
  await io.write(out, doc);
  return statSync(out).size;
}

/** --maps <regex>: with --lightmaps, only these maps are encoded again. */
const mapsOnly = process.argv.includes('--maps') ? new RegExp(process.argv[process.argv.indexOf('--maps') + 1]!) : null;
const LATER = /^(drawn|ceiling)/; // fetched only when a visitor draws the curtains or turns on the ceiling light: not part of the first load

async function encodeLightmaps(): Promise<Record<string, number>> {
  const dir = join(OUT, 'lightmaps');
  mkdirSync(dir, { recursive: true });
  const sizes: Record<string, number> = {};
  for (const f of readdirSync(BAKE).filter((n) => /^(lightmap|glossmap|drawnlight|drawnsheen|ceilinglight|ceilingsheen)_[a-z]+_[a-z]+\.png$/.test(n) && (!mapsOnly || mapsOnly.test(n)))) {
    const name = basename(f, '.png'); // lightmap_<set>_<mood> or glossmap_<set>_<mood> (the sheen)
    const size = LIGHTMAP_SIZE[name.split('_')[0] ?? ''] ?? 1024;
    const tmp = join(BAKE, `${name}_${size}.tmp.png`);
    await sharp(join(BAKE, f)).resize(size, size, { kernel: 'lanczos3' }).png().toFile(tmp); // pow-4 encoded data
    const out = join(dir, `${name}.ktx2`);
    // UASTC, not ETC1S (#75): ETC1S gives each 4 x 4 block one line of colours, and the soft colour
    // changes in the light came out as purple, green and pink blocks on the walls and the door.
    execFileSync('ktx', ['create', '--generate-mipmap', '--format', 'R8G8B8_UNORM', '--assign-tf', 'linear',
      '--encode', 'uastc', '--uastc-quality', '2', '--uastc-rdo', '--uastc-rdo-l', '1', '--zstd', '18', tmp, out], { stdio: 'pipe' });
    rmSync(tmp);
    sizes[name] = statSync(out).size;
  }
  return sizes;
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const groups = readdirSync(RAW).filter((f) => f.endsWith('.glb')).map((f) => basename(f, '.glb'))
    .filter((g) => !only || only.has(g));
  const rows: [string, number, number | null][] = [];
  for (const g of groups) {
    const bytes = await optimizeGlb(g);
    rows.push([`${g}.glb`, kb(bytes), BUDGET[g] ?? null]);
  }
  const lm = only && !process.argv.includes('--lightmaps') ? {} : await encodeLightmaps();
  const lmTotal = Object.entries(lm).reduce((a, [n, b]) => a + (LATER.test(n) ? 0 : b), 0);
  for (const [n, b] of Object.entries(lm)) if (!LATER.test(n)) rows.push([`lightmaps/${n}.ktx2`, kb(b), null]);
  for (const f of ['engine-path.json', 'structure.json', 'pile-instances.json']) {
    if (existsSync(join(RAW, f))) copyFileSync(join(RAW, f), join(OUT, f));
  }
  const readMeta = (f: string) => (existsSync(join(BAKE, f)) ? JSON.parse(readFileSync(join(BAKE, f), 'utf8')) : {});
  const lmMeta = readMeta('lightmaps.json');
  const glossMeta = readMeta('glossmaps.json');
  const mapEntries = (meta: Record<string, unknown>, prefix: string) => Object.fromEntries(Object.entries(meta).map(([k, v]) => {
    const m = v as Record<string, unknown>;
    return [k, { file: `lightmaps/${prefix}_${k}.ktx2`, set: m.set, mood: m.mood, groups: m.groups, scale: Number((m.scale as number).toPrecision(6)),
      encoding: m.encoding, uv: 'TEXCOORD_1' }];
  }));
  // whole scene: every file in public/art/room3d
  const all = readdirSync(OUT, { recursive: true }) as string[];
  const sceneBytes = all.map((f) => join(OUT, f)).filter((p) => statSync(p).isFile()).reduce((a, p) => a + statSync(p).size, 0);
  // --only: every other file keeps its line
  const was = only ? (JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')) as { files: Record<string, number> }).files : {};
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({
    note: 'Built by scripts/optimize-glb.ts (Step 4, #44). Lightmaps: KTX2 data (NoColorSpace) on TEXCOORD_1; '
      + 'light = scale * texel ** 4 (encoding pow4, art/scripts/bake_lightmaps.py encode_png). '
      + 'glossmaps: the sheen as seen from the 2D camera (glossy direct + indirect with its colour, art/scripts/bake_lightmaps.py --pass gloss), '
      + 'same encoding and UV; added to the lightmapped surfaces as it is (no surface colour), in place of environment reflections. '
      + 'drawn: the same maps with the curtains drawn, fetched when they are. ceiling: the ceiling light alone, to add to either mood. '
      + 'places: what the things that lie there get, as they are in no map: the share of the light left with the curtains drawn, and the ceiling light. '
      + 'outside.glb: the island beyond the window, its light in its corners (_lamp, _day, art/scripts/build_outside_3d.py). '
      + 'pile.glb: each prototype node matrix is its dequantization; piece matrix = piece TRS x node matrix.',
    files: { ...was, ...Object.fromEntries(rows.map(([n, k]) => [n, k])) },
    lightmaps: mapEntries(lmMeta, 'lightmap'),
    glossmaps: mapEntries(glossMeta, 'glossmap'),
    drawn: { lightmaps: mapEntries(readMeta('drawnlights.json'), 'drawnlight'), glossmaps: mapEntries(readMeta('drawnsheens.json'), 'drawnsheen') },
    ceiling: { lightmaps: mapEntries(readMeta('ceilinglights.json'), 'ceilinglight'), glossmaps: mapEntries(readMeta('ceilingsheens.json'), 'ceilingsheen') },
    places: JSON.parse(readFileSync(join(BAKE, 'places.json'), 'utf8')), // (no default: without it the papers glow in a dim room)
  }, null, 1));

  let failed = false;
  console.log('\nfile                                   KB   budget');
  for (const [n, k, b] of rows) {
    const over = b !== null && k > b;
    failed ||= over;
    console.log(`${n.padEnd(36)} ${String(k).padStart(5)}   ${b ?? ''}${over ? '  OVER' : ''}`);
  }
  if (!only) {
    const lmOver = kb(lmTotal) > LIGHTMAP_BUDGET_KB;
    const sceneOver = kb(sceneBytes) > SCENE_BUDGET_KB;
    failed ||= lmOver || sceneOver;
    console.log(`lightmaps + glossmaps total          ${String(kb(lmTotal)).padStart(5)}   ${LIGHTMAP_BUDGET_KB}${lmOver ? '  OVER' : ''}`);
    console.log(`3D scene total                       ${String(kb(sceneBytes)).padStart(5)}   ${SCENE_BUDGET_KB}${sceneOver ? '  OVER' : ''}`);
  }
  if (failed) {
    // Owner 2026-12-15: the budgets are guides while the room's look comes first; revised numbers
    // go to the owner for DESIGN.md. --strict makes them hard limits again.
    console.warn('\nOver the DESIGN.md Performance Budget guide (see above).');
    if (process.argv.includes('--strict')) process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

/**
 * Step 4 (#44): compress the 3D room's files and check them against DESIGN.md's budgets.
 *
 *   art/exports/room3d/raw/<group>.glb   (art/scripts/export_glb.py)
 *   art/textures/bake/lightmap_*.png     (art/scripts/bake_lightmaps.py)
 *     -> public/art/room3d/<group>.glb, public/art/room3d/lightmaps/*.ktx2, manifest.json
 *
 * GLBs: dedup, prune, weld, then KTX2 textures and Meshopt geometry (ASSETS.md, Export settings).
 * KTX2 needs KTX-Software's toktx (#45). Colour sheets use ETC1S (small); normal maps, the
 * occlusion-roughness-metal maps and lightmaps use UASTC (no blocky gradients). The brand sheets
 * (Runonrise emblem, LinkedIn [in] mark) are always UASTC, so their colours are never quantised.
 *
 * Budgets (DESIGN.md, Performance Budget): each file under its cap, lightmaps <= 1.25 MB,
 * the whole 3D scene <= 4.9 MB. Exits 1 when any is exceeded.
 *
 * Run: npx tsx scripts/optimize-glb.ts [--only toybox,bridge]
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, weld } from '@gltf-transform/functions';
import { Mode, toktx } from '@gltf-transform/cli';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname;
const RAW = join(ROOT, 'art/exports/room3d/raw');
const BAKE = join(ROOT, 'art/textures/bake');
const OUT = join(ROOT, 'public/art/room3d');

const KB = 1024;
/** DESIGN.md, Performance Budget, per file. */
const BUDGET: Record<string, number> = {
  'room-shell': 450, furniture: 450, pile: 250, toybox: 350,
  'toy-blocks': 200, 'toy-flasks': 200, 'toy-controller': 200, 'toy-prints': 200,
  mailbox: 150, bridge: 200, folderbox: 300, extras: 300,
};
const LIGHTMAP_BUDGET_KB = 1250;
const SCENE_BUDGET_KB = 4900;
/** Served lightmap sizes (DESIGN.md: shell + rug 2048, furniture + props 1024). */
const LIGHTMAP_SIZE: Record<string, number> = { shell: 2048, props: 1024 };

/** Per group: the largest side each map is served at (the bake may be larger). */
const MAX_SIZE: Record<string, { color: number; normal: number; orm: number }> = {
  default: { color: 1024, normal: 512, orm: 512 },
  'room-shell': { color: 2048, normal: 1024, orm: 1024 },
  furniture: { color: 2048, normal: 1024, orm: 1024 },
};

const only = (() => {
  const i = process.argv.indexOf('--only');
  return i > 0 ? new Set(process.argv[i + 1].split(',')) : null;
})();

function kb(bytes: number): number {
  return Math.round(bytes / KB);
}

async function optimizeGlb(group: string): Promise<number> {
  await MeshoptEncoder.ready;
  const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(join(RAW, `${group}.glb`));
  const sizes = MAX_SIZE[group] ?? MAX_SIZE.default;
  const uastc = { encoder: sharp, mode: Mode.UASTC, level: 2, rdo: true, rdoLambda: 2, zstd: 18 } as const;
  const etc1s = { encoder: sharp, mode: Mode.ETC1S, quality: 192, compression: 2 } as const;
  await doc.transform(
    dedup(),
    prune({ keepExtras: true }),
    weld(),
    // brand sheets first, losslessly-ish, then each map by its slot
    toktx({ ...uastc, pattern: /_brand_/, resize: [512, 512] }),
    toktx({ ...etc1s, slots: /^baseColorTexture$/, resize: [sizes.color, sizes.color] }),
    toktx({ ...uastc, slots: /^normalTexture$/, resize: [sizes.normal, sizes.normal] }),
    toktx({ ...uastc, slots: /^(occlusionTexture|metallicRoughnessTexture)$/, resize: [sizes.orm, sizes.orm] }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
  );
  const out = join(OUT, `${group}.glb`);
  await io.write(out, doc);
  return statSync(out).size;
}

async function encodeLightmaps(): Promise<Record<string, number>> {
  const dir = join(OUT, 'lightmaps');
  mkdirSync(dir, { recursive: true });
  const sizes: Record<string, number> = {};
  for (const f of readdirSync(BAKE).filter((n) => /^lightmap_[a-z]+_[a-z]+\.png$/.test(n))) {
    const name = basename(f, '.png'); // lightmap_<set>_<mood>
    const size = LIGHTMAP_SIZE[name.split('_')[1]] ?? 1024;
    const tmp = join(BAKE, `${name}_${size}.tmp.png`);
    await sharp(join(BAKE, f)).resize(size, size, { kernel: 'lanczos3' }).png().toFile(tmp); // already sRGB-encoded
    const out = join(dir, `${name}.ktx2`);
    execFileSync('toktx', ['--t2', '--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', '2', '--zcmp', '18',
      '--genmipmap', '--assign_oetf', 'srgb', '--target_type', 'RGB', out, tmp], { stdio: 'inherit' });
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
  const lm = only ? {} : await encodeLightmaps();
  const lmTotal = Object.values(lm).reduce((a, b) => a + b, 0);
  for (const [n, b] of Object.entries(lm)) rows.push([`lightmaps/${n}.ktx2`, kb(b), null]);
  for (const f of ['engine-path.json', 'structure.json']) {
    if (existsSync(join(RAW, f))) copyFileSync(join(RAW, f), join(OUT, f));
  }
  const lmMeta = existsSync(join(BAKE, 'lightmaps.json')) ? JSON.parse(readFileSync(join(BAKE, 'lightmaps.json'), 'utf8')) : {};
  // whole scene: every file in public/art/room3d
  const all = readdirSync(OUT, { recursive: true }) as string[];
  const sceneBytes = all.map((f) => join(OUT, f)).filter((p) => statSync(p).isFile()).reduce((a, p) => a + statSync(p).size, 0);
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({
    note: 'Built by scripts/optimize-glb.ts (Step 4, #44). Lightmaps: sRGB KTX2; lightMapIntensity = scale.',
    files: Object.fromEntries(rows.map(([n, k]) => [n, k])),
    lightmaps: Object.fromEntries(Object.entries(lmMeta).map(([k, v]) => {
      const m = v as Record<string, unknown>;
      return [k, { file: `lightmaps/lightmap_${k}.ktx2`, set: m.set, mood: m.mood, groups: m.groups, scale: m.scale, uv: 'TEXCOORD_1' }];
    })),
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
    console.log(`lightmaps total                      ${String(kb(lmTotal)).padStart(5)}   ${LIGHTMAP_BUDGET_KB}${lmOver ? '  OVER' : ''}`);
    console.log(`3D scene total                       ${String(kb(sceneBytes)).padStart(5)}   ${SCENE_BUDGET_KB}${sceneOver ? '  OVER' : ''}`);
  }
  if (failed) {
    console.error('\nOver budget (DESIGN.md, Performance Budget).');
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

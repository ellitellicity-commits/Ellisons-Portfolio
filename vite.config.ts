import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { artVersion } from './scripts/art-version.ts';

/** Every folder under `dir`, itself included. */
const folders = (dir: string): string[] => [
  dir,
  ...readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => folders(join(dir, d.name))),
];

// three.js's KTX2 transcoder runs in a worker. three builds that worker from a blob: URL, which
// inherits the page's Content-Security-Policy, and the transcoder (Emscripten embind) needs
// eval. Rather than allow eval on the whole page, the same worker is written out here as a real file,
// /art/room3d/basis/ktx2-worker.js, built from the installed three (so it always matches the loader),
// with the transcoder's wasm beside it; a worker loaded from its own URL takes its policy from its own
// response, not the page's. src/room3d/look.ts points the loader's worker pool at it.
const BASIS = 'node_modules/three/examples/jsm/libs/basis';
async function ktx2Worker(): Promise<string> {
  const { KTX2Loader } = await import('three/examples/jsm/loaders/KTX2Loader.js');
  const K = KTX2Loader as unknown as Record<string, unknown> & { BasisWorker: () => void };
  const fn = K.BasisWorker.toString();
  return [
    '/* Built by vite.config.ts from three.js r' + JSON.parse(readFileSync('node_modules/three/package.json', 'utf8')).version + ' (KTX2Loader.init, as a file) */',
    'let _EngineFormat = ' + JSON.stringify(K.EngineFormat),
    'let _EngineType = ' + JSON.stringify(K.EngineType),
    'let _TranscoderFormat = ' + JSON.stringify(K.TranscoderFormat),
    'let _BasisFormat = ' + JSON.stringify(K.BasisFormat),
    readFileSync(join(BASIS, 'basis_transcoder.js'), 'utf8'),
    fn.substring(fn.indexOf('{') + 1, fn.lastIndexOf('}')),
  ].join('\n');
}
function basisTranscoder(): Plugin {
  const files = async (): Promise<Record<string, string | Buffer>> => ({
    'ktx2-worker.js': await ktx2Worker(),
    'basis_transcoder.js': readFileSync(join(BASIS, 'basis_transcoder.js')),
    'basis_transcoder.wasm': readFileSync(join(BASIS, 'basis_transcoder.wasm')),
  });
  return {
    name: 'pf-basis-transcoder',
    configureServer(server) {
      server.middlewares.use('/art/room3d/basis/', async (req, res, next) => {
        const all = await files();
        const f = Object.keys(all).find((n) => req.url === `/${n}`);
        if (!f) return next();
        res.setHeader('content-type', f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        res.end(all[f]);
      });
    },
    async generateBundle() {
      for (const [f, source] of Object.entries(await files())) this.emitFile({ type: 'asset', fileName: `art/room3d/basis/${f}`, source });
    },
  };
}

// The plain view's HTML comes from scripts/prerender.tsx, which fills the markers in index.html.
// three.js, react-three-fiber and rapier live only in the 3D room's lazy chunk (src/room3d), which
// the house imports on "See it in 3D"; scripts/check-built-html.ts fails the build if they leak out.
export default defineConfig({
  plugins: [react(), basisTranscoder()],
  define: {
    // the 2D house art's fingerprint, put on its URLs (src/house/layout.ts ART_Q): the renders keep
    // their file names, so without it a browser or the service worker hands back last build's
    // pictures in this build's layout (the old bridge squeezed into the loop's place, #76)
    __ART_V__: JSON.stringify(artVersion(...folders('public/art/house2d'))),
    __GAME_V__: JSON.stringify(artVersion('public/art/game')), // the laptop's plant game (#97)
  },
  build: {
    target: 'es2020',
    manifest: true,
    sourcemap: false,
  },
});

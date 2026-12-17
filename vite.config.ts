import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { artVersion } from './scripts/art-version.ts';

/** Every folder under `dir`, itself included. */
const folders = (dir: string): string[] => [
  dir,
  ...readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => folders(join(dir, d.name))),
];

// The plain view's HTML comes from scripts/prerender.tsx, which fills the markers in index.html.
// No three.js, react-three-fiber, drei or rapier here: the 3D room stays out of the 2D bundle.
export default defineConfig({
  plugins: [react()],
  define: {
    // the 2D house art's fingerprint, put on its URLs (src/house/layout.ts ART_Q): the renders keep
    // their file names, so without it a browser or the service worker hands back last build's
    // pictures in this build's layout (the old bridge squeezed into the loop's place, #76)
    __ART_V__: JSON.stringify(artVersion(...folders('public/art/house2d'))),
  },
  build: {
    target: 'es2020',
    manifest: true,
    sourcemap: false,
  },
});

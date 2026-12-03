import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The plain view's HTML comes from scripts/prerender.tsx, which fills the markers in index.html.
// No three.js, react-three-fiber, drei or rapier here: the 3D room stays out of the 2D bundle.
export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2020',
    manifest: true,
    sourcemap: false,
  },
});

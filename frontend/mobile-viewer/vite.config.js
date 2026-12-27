import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = path.dirname(fileURLToPath(import.meta.url));

// Builds the lightweight 3D viewer embedded by the IndusXR Field mobile app.
// Output is served by the backend from /mobile-viewer and /assets.
export default defineConfig({
  root: here,
  base: './',
  publicDir: false,
  plugins: [react()],
  build: {
    outDir: path.resolve(here, '../public/mobile-viewer'),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: path.resolve(here, 'index.html')
    }
  }
});

import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

/**
 * Vite configuration for Life Simulator.
 *
 * The project is intentionally dependency free at runtime: no UI framework,
 * no icon package, no CDN. Everything that ships to the browser lives in `src/`.
 */
export default defineConfig({
  root: '.',
  base: './',
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
    open: false,
  },
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: true,
    assetsInlineLimit: 0,
  },
});

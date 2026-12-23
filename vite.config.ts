import { defineConfig } from 'vitest/config';

const apiPort = process.env.API_PORT ?? '8787';
export default defineConfig({
  root: 'client',
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: { '/api': `http://127.0.0.1:${apiPort}` } },
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  test: { root: '.', include: ['tests/**/*.test.ts'], testTimeout: 20_000 },
});

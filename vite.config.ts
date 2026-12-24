import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

const apiPort = process.env.API_PORT ?? '8787';
/** 產生離線用的 sw.js：列出所有檔案，任何檔案改變就換新版本 */
const offline = (): Plugin => ({
  name: 'offline', apply: 'build', enforce: 'post',
  // 放在網頁最前面：遊戲畫面開始渲染後，瀏覽器可能一直延後背景更新，離線時就會開到舊版
  transformIndexHtml: () => [{ tag: 'script', injectTo: 'head-prepend', children: "navigator.serviceWorker?.register('/sw.js',{updateViaCache:'none'}).then((r)=>r.update()).catch(()=>{})" }],
  generateBundle(_o, bundle) {
    const pub = (readdirSync('client/public', { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && f.name !== '_headers' && f.name !== 'privacy.html')
      .map((f) => `${f.parentPath}/${f.name}`.replaceAll('\\', '/')).sort();
    const files = ['/', ...Object.keys(bundle).filter((f) => /\.(js|css)$/.test(f)).map((f) => `/${f}`), ...pub.map((f) => f.slice('client/public'.length))], h = createHash('sha1').update(files.join());
    for (const f of pub) h.update(readFileSync(f));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('client/sw.js', 'utf8').replace('__FILES__', JSON.stringify(files)).replace('__VER__', h.digest('hex').slice(0, 12)) });
  },
});
export default defineConfig({
  root: 'client',
  plugins: [offline()],
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: { '/api': `http://127.0.0.1:${apiPort}` } },
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  test: { root: '.', include: ['tests/**/*.test.ts'], testTimeout: 20_000 },
});

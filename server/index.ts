import { resolve } from 'node:path';
import { buildApp } from './app.ts';
import { openStore } from './db.ts';

const root = resolve(import.meta.dirname, '..');
const dev = process.argv.includes('--dev');
// 開發模式由 Vite 提供 5173，API 使用獨立的埠
const port = Number((dev ? process.env.API_PORT : process.env.PORT) ?? 8787);
// 沒有密碼機制，預設只允許本機連線；區網遊玩請自行設定 HOST=0.0.0.0
const host = process.env.HOST ?? '127.0.0.1';
const store = openStore(process.env.DB_FILE ?? resolve(root, 'data/game.db'));
const app = buildApp(store, dev ? undefined : resolve(root, 'dist'));

await app.listen({ port, host });
let url = `http://localhost:${port}`;
let vite: { close(): Promise<void> } | undefined;
if (dev) {
  const { createServer } = await import('vite');
  const v = await createServer({ configFile: resolve(root, 'vite.config.ts'), root: resolve(root, 'client') });
  await v.listen();
  vite = v;
  url = 'http://localhost:5173';
}
console.log(`末日黎明已啟動：${url}`);

const stop = async () => { await vite?.close(); await app.close(); store.close(); process.exit(0); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

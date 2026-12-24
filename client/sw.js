// 離線開啟：把整個遊戲存在裝置上。FILES 與 VER 由 vite.config.ts 在建置時填入
const FILES = __FILES__, NAME = 'lastdawn-__VER__';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n.startsWith('lastdawn-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
const kept = (key) => caches.match(key, { ignoreSearch: true });
/** 拿到新版頁面時立刻存好。瀏覽器忙碌時會一直延後更新這支程式，不能只靠它，否則離線會開到舊版 */
async function renew(res) {
  const c = await caches.open(NAME), html = await res.clone().text(), old = await c.match('/');
  if (old && await old.text() === html) return;
  const need = [...new Set(html.match(/\/assets\/[\w.-]+/g))];
  await Promise.all(need.map(async (f) => { if (!await c.match(f)) await c.add(f); }));
  await c.put('/', res); // 檔案都齊了才換頁面
}
/** 有網路就用最新的頁面；連不上或太慢才用裝置上的 */
async function page(e) {
  const req = e.request;
  const old = await kept('/');
  if (!old) return fetch(req);
  const net = fetch(req).then((r) => {
    if (r.ok && !r.redirected) e.waitUntil(renew(r.clone()).catch(() => { /* 下次開啟再試 */ }));
    return r.status >= 500 ? old.clone() : r;
  });
  e.waitUntil(net.catch(() => {}));
  return Promise.race([net.catch(() => old), new Promise((r) => setTimeout(() => r(old.clone()), 4000))]);
}
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') { if (u.pathname === '/') e.respondWith(page(e)); return; }
  if (FILES.includes(u.pathname) || u.pathname.startsWith('/assets/')) e.respondWith(kept(u.pathname).then((r) => r ?? fetch(e.request)));
});

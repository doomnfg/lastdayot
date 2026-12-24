import { beforeEach, expect, test, vi } from 'vitest';
import { buildApp } from '../server/app.ts';
import { openStore } from '../server/db.ts';
import { dropKeep, readKeep } from '../client/src/keep.ts';
import { api, net, prefetch, revive, SaveSync, settle, upload } from '../client/src/net.ts';
import { newSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';

/** 每台裝置各有自己的 localStorage，共用同一個 Server */
let app: ReturnType<typeof buildApp>, up = true, lose = false, disk: Record<string, Map<string, string>>, who = 'a';
const on = (name: string) => { who = name; disk[name] ??= new Map(); };
beforeEach(async () => {
  app = buildApp(openStore(':memory:')); up = true; lose = false; disk = {}; on('a');
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('localStorage', { getItem: (k: string) => disk[who].get(k) ?? null, setItem: (k: string, v: string) => void disk[who].set(k, v), removeItem: (k: string) => void disk[who].delete(k) });
  vi.stubGlobal('fetch', async (url: string, o: { method: string; body?: string; headers?: Record<string, string> }) => {
    if (!up) throw new TypeError('offline');
    const r = await app.inject({ method: o.method as 'GET', url, headers: { host: 'localhost', ...o.headers }, payload: o.body });
    if (lose) { lose = false; throw new TypeError('lost'); } // Server 已收到，但回應遺失
    return new Response(r.statusCode === 204 ? null : r.body, { status: r.statusCode });
  });
  await api.login('阿離');
});
const at = (lv: number, time = 600): SaveData => { const s = newSave(); s.player.level = lv; s.time = time; return s; };
const idle = () => new Promise((r) => setTimeout(r, 60));
const level = async () => (await api.list(1)).find((x) => x.slot === 1)?.level;
/** 把未上傳的時間拉長，模擬玩了一陣子 */
const age = () => { const k = 'lastdawn:pending:1:1', v = JSON.parse(disk[who].get(k)!); v.since -= 600_000; disk[who].set(k, JSON.stringify(v)); };
async function session() { const s = new SaveSync(1, 1), r = await s.load(); return { s, ...r }; }

test('離線開啟裝置上的存檔，恢復連線後自動上傳', async () => {
  await new SaveSync(1, 1).create(at(3)); expect(readKeep(1, 1)!.dirty).toBe(false);
  up = false; const a = await session(); expect(a.data.player.level).toBe(3); expect(a.note).toMatch('離線'); expect(net.off).toBe(true);
  a.s.save(at(4)); await idle(); expect(readKeep(1, 1)).toMatchObject({ dirty: true, data: { player: { level: 4 } } });
  up = true; a.s.retry(); await idle(); expect(await level()).toBe(4); expect(readKeep(1, 1)!.dirty).toBe(false); expect(net.off).toBe(false); a.s.stop();
});
test('離線後關掉再開：選存檔時直接上傳', async () => {
  await new SaveSync(1, 1).create(at(3)); up = false; const a = await session(); a.s.save(at(5)); await idle(); a.s.stop();
  const b = await session(); expect(b.data.player.level).toBe(5); b.s.save(at(6)); await idle(); b.s.stop();
  up = true; expect(await upload(1, await api.list(1))).toBe(true); expect(await level()).toBe(6); expect(await upload(1, await api.list(1))).toBe(false);
});
test('回應遺失後離線續玩，不會誤判成別人改的', async () => {
  await new SaveSync(1, 1).create(at(3)); const a = await session(); lose = true; a.s.save(at(4)); await idle(); a.s.stop(); expect(await level()).toBe(4);
  up = false; const b = await session(); b.s.save(at(5)); await idle(); up = true; b.s.retry(); await idle(); expect(await level()).toBe(5); b.s.stop();
});
test('兩台裝置分岔：交給玩家選，沒選的留在備份', async () => {
  for (const pick of ['device', 'server'] as const) {
    if (await level()) await api.remove(1, 1); disk = {}; on('a'); await new SaveSync(1, 1).create(at(3));
    on('b'); await prefetch(1, await api.list(1)); const b0 = await session(); b0.s.stop();
    up = false; const b = await session(); b.s.save(at(7)); await idle(); up = true;
    on('a'); const a = await session(); a.s.save(at(9)); await idle(); expect(await level()).toBe(9); a.s.stop();
    on('b'); let told = ''; b.s.onStatus = (x) => { told = x; }; b.s.retry(); await idle(); expect(told).toBe('conflict'); expect(await level()).toBe(9);
    age(); expect(await upload(1, await api.list(1))).toBe(false); const c = await session(); c.s.stop(); expect(c.clash).toBeTruthy(); expect([c.clash!.keep.data.player.level, c.clash!.server.data.player.level]).toEqual([7, 9]);
    await settle(1, 1, c.clash!, pick); const win = pick === 'device' ? 7 : 9; expect(await level()).toBe(win); expect((await api.backups(1, 1)).map((x) => x.level)).toContain(16 - win);
    const d = await session(); d.s.stop(); expect(d.clash).toBeUndefined(); expect(d.data.player.level).toBe(win);
  }
});
test('別台裝置寫的那份存在本機後，離線續玩也不會蓋掉對方後來的進度', async () => {
  await new SaveSync(1, 1).create(at(3)); const a = await session(); a.s.save(at(4)); await idle();
  on('b'); const b0 = await session(); b0.s.stop(); up = false; const b = await session(); b.s.save(at(5)); await idle(); up = true;
  on('a'); a.s.save(at(8)); await idle(); a.s.stop(); on('b'); b.s.retry(); await idle(); expect(await level()).toBe(8);
});
test('落後不到一分鐘的進度直接採用 Server 版本', async () => {
  await new SaveSync(1, 1).create(at(3)); on('b'); const b = await session(); up = false; b.s.save(at(4)); await idle(); b.s.stop(); up = true;
  on('a'); const a = await session(); a.s.save(at(6)); await idle(); a.s.stop(); on('b'); const c = await session(); c.s.stop(); expect(c.clash).toBeUndefined(); expect(c.data.player.level).toBe(6); expect(c.note).toMatch('較新');
});
test('Server 上的存檔被刪除時，可以用裝置上的進度恢復；舊版的暫存也能接續', async () => {
  await new SaveSync(1, 1).create(at(3)); on('b'); const b = await session(); up = false; b.s.save(at(5)); await idle(); b.s.stop(); up = true;
  on('a'); await api.remove(1, 1); expect(await level()).toBeUndefined(); on('b'); await revive(1, 1, readKeep(1, 1)!); expect(await level()).toBe(5); expect(readKeep(1, 1)!.dirty).toBe(false);
  dropKeep(1, 1); disk.b.set('lastdawn:pending:1:1', JSON.stringify({ rev: 1, writer: 'old-writer', data: at(6) })); const c = await session(); c.s.stop(); expect(c.data.player.level).toBe(6);
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../server/app.ts';
import { openStore } from '../server/db.ts';
import type { Store } from '../server/db.ts';
import { newSave } from '../shared/save.ts';
import { weekOf } from '../shared/weekly.ts';

let clock = 1_000_000;
let store: Store;
let app: ReturnType<typeof buildApp>;
const A = 'writer-aaaa', B = 'writer-bbbb';
beforeEach(() => { clock = 1_000_000; store = openStore(':memory:', () => clock); app = buildApp(store); });
afterEach(async () => { await app.close(); store.close(); });
const req = async (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) => {
  const r = await app.inject({ method, url, payload });
  return { code: r.statusCode, body: r.body ? r.json() : null };
};
const saveAt = (level: number) => { const s = newSave(); s.player.level = level; return s; };
const start = async () => {
  const { body } = await req('POST', '/api/login', { name: '小明' });
  const url = `/api/players/${body.id}/saves/1`;
  expect((await req('POST', url, { writer: A, data: newSave() })).code).toBe(201);
  return { url, id: body.id as number };
};

describe('登入', () => {
  it('同暱稱得到同一玩家，忽略大小寫與前後空白', async () => {
    const a = await req('POST', '/api/login', { name: 'Alex' }), b = await req('POST', '/api/login', { name: ' alex ' });
    expect(a.body.id).toBe(b.body.id);
  });
  it('拒絕空白與過長暱稱', async () => {
    for (const name of ['', '   ', 'x'.repeat(17), 'a\nb']) expect((await req('POST', '/api/login', { name })).code).toBe(400);
  });
});

describe('存檔', () => {
  it('建立後可原樣讀回，並列在摘要', async () => {
    const { url, id } = await start();
    expect((await req('GET', url)).body.data).toEqual(newSave());
    expect((await req('GET', `/api/players/${id}/saves`)).body).toMatchObject([{ slot: 1, rev: 1, level: 1, zone: 'home' }]);
  });
  it('不會覆蓋既有欄位', async () => {
    const { url } = await start();
    expect((await req('POST', url, { writer: B, data: newSave() })).code).toBe(409);
  });
  it('兩個分頁不會互相覆蓋', async () => {
    const { url } = await start();
    expect((await req('PUT', url, { rev: 1, writer: B, data: saveAt(5) })).body.rev).toBe(2);
    expect((await req('PUT', url, { rev: 1, writer: A, data: saveAt(2) })).code).toBe(409);
    expect((await req('GET', url)).body.data.player.level).toBe(5);
  });
  it('同一分頁在回應遺失後可用舊版本號重送', async () => {
    const { url } = await start();
    await req('PUT', url, { rev: 1, writer: A, data: saveAt(2) });
    expect((await req('PUT', url, { rev: 1, writer: A, data: saveAt(3) })).code).toBe(200);
  });
  it('拒絕壞資料且不影響原存檔', async () => {
    const { url } = await start();
    const bad = newSave(); bad.inv[0] = { id: 'nuke', n: 1 };
    const over = newSave(); over.inv[0] = { id: 'wood', n: 9999 };
    for (const data of [bad, over, {}, null, { ...newSave(), version: 99 }]) expect((await req('PUT', url, { rev: 1, writer: A, data })).code).toBe(400);
    expect((await req('GET', url)).body.rev).toBe(1);
  });
  it('備份至少間隔 5 分鐘且最多 5 份，可還原', async () => {
    const { url } = await start();
    await req('PUT', url, { rev: 1, writer: A, data: saveAt(2) });
    await req('PUT', url, { rev: 2, writer: A, data: saveAt(3) });
    expect((await req('GET', `${url}/backups`)).body).toHaveLength(1);
    for (let i = 3; i < 12; i++) { clock += 6 * 60_000; await req('PUT', url, { rev: i, writer: A, data: saveAt(i + 1) }); }
    const list = (await req('GET', `${url}/backups`)).body;
    expect(list).toHaveLength(5);
    expect((await req('POST', `${url}/restore`, { backup: list[2].id, writer: B })).code).toBe(200);
    expect((await req('GET', url)).body.data.player.level).toBe(list[2].level);
  });
  it('可刪除，刪除後連同備份消失', async () => {
    const { url } = await start();
    await req('PUT', url, { rev: 1, writer: A, data: saveAt(2) });
    expect((await req('DELETE', url)).code).toBe(204);
    expect((await req('GET', url)).code).toBe(404);
    expect((await req('PUT', url, { rev: 2, writer: A, data: saveAt(2) })).code).toBe(404);
    expect((await req('GET', `${url}/backups`)).body).toEqual([]);
  });
  it('擋下不存在的玩家與欄位', async () => {
    const { id } = await start();
    expect((await req('GET', '/api/players/999/saves')).code).toBe(404);
    expect((await req('GET', `/api/players/${id}/saves/4`)).code).toBe(400);
  });
});
describe('世界首領與密語', () => {
  it('記錄傷害並限制每天場數', async () => {
    const { id } = await start(), week = weekOf(Date.now()), go = (run: string) => req('POST', `/api/players/${id}/raid`, { week, dmg: 50, run: run.repeat(24) });
    for (const r of ['a', 'b', 'c', 'c']) expect((await go(r)).code).toBe(200); expect((await go('d')).code).toBe(409); expect((await req('GET', `/api/players/${id}/raid`)).body.me).toEqual({ dmg: 150, rank: 1, left: 0 }); expect((await req('GET', '/api/ranks')).body.raid.total).toBe(150);
  });
  it('本機可管理密語，其他電腦不行', async () => {
    const { id } = await start(), c = { text: '測試密語', name: '禮物', items: [['wood', 5]], expires: null };
    expect((await app.inject({ method: 'GET', url: '/api/admin/codes', remoteAddress: '192.168.1.9' })).statusCode).toBe(403);
    expect((await req('POST', '/api/admin/codes', { ...c, items: [['沒有', 1]] })).code).toBe(400); const l = await req('POST', '/api/admin/codes', c); expect(l.code).toBe(201);
    expect((await req('POST', `/api/players/${id}/code`, { text: '測試密語' })).body.items).toEqual([['wood', 5]]); expect((await req('DELETE', `/api/admin/codes/${l.body[0].key}`)).body).toEqual([]); expect((await req('POST', `/api/players/${id}/code`, { text: '測試密語' })).code).toBe(404);
  });
});

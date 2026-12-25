import { afterEach, beforeEach, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildApp } from '../server/app.ts';
import { openStore } from '../server/db.ts';
import { GUILD, GUILD_LV, GUILD_TABLES, guildErase, guildLv, guildRoom, newWork, parseGuild, WORK_KINDS, workNeed, workNow, worksOf } from '../shared/guild.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { weekOf } from '../shared/weekly.ts';

let now = 1.8e12, store: ReturnType<typeof openStore>, app: ReturnType<typeof buildApp>, seq = 0;
beforeEach(() => { now = 1.8e12; store = openStore(':memory:', () => now); app = buildApp(store, undefined, () => now); });
afterEach(async () => { await app.close(); store.close(); });
const run = () => (++seq).toString(16).padStart(24, '0');
const join = async (name: string) => (await app.inject({ method: 'POST', url: '/api/login', payload: { name } })).json().id as number;
const act = async (p: number, d: object) => { const r = await app.inject({ method: 'POST', url: `/api/players/${p}/guild`, payload: d }); return { code: r.statusCode, body: r.json() }; };
const read = async (p: number) => (await app.inject({ method: 'GET', url: `/api/players/${p}/guild` })).json();

it('資料表與線上版遷移檔相同', () => { const sql = readFileSync('cloud/migrations/0008_guild.sql', 'utf8').replaceAll('\r', ''); for (const t of GUILD_TABLES) expect(sql).toContain(`${t};`); });
it('創立、加入、公告與移除；同一代號重送不會重複', async () => {
  const a = await join('甲'), b = await join('乙'), c = await join('丙'), make = { op: 'create', run: run(), name: '晨星' };
  for (let i = 0; i < 2; i++) expect((await act(a, make)).code).toBe(200);
  expect((await act(b, { op: 'create', run: run(), name: '晨星' })).code).toBe(409); expect((await act(a, { op: 'create', run: run(), name: '另一個' })).code).toBe(409);
  const [g] = (await read(b)).list; expect(g).toMatchObject({ name: '晨星', members: 1, lv: 1 });
  expect((await act(b, { op: 'join', id: g.id })).code).toBe(200); expect((await act(c, { op: 'join', id: g.id })).code).toBe(200); expect((await act(b, { op: 'join', id: g.id })).code).toBe(409);
  expect((await act(b, { op: 'notice', text: '嗨' })).code).toBe(409); expect((await act(a, { op: 'notice', text: '週末一起打王' })).code).toBe(200); expect((await read(b)).mine.notice).toBe('週末一起打王');
  expect((await act(b, { op: 'kick', id: c })).code).toBe(409); expect((await act(a, { op: 'kick', id: c })).code).toBe(200); expect((await read(c)).mine).toBeNull();
  expect((await act(a, { op: 'leave' })).code).toBe(200); expect((await read(b)).mine.lead).toBe(true); expect((await act(b, { op: 'leave' })).code).toBe(200); expect((await read(a)).list).toEqual([]);
});
it('倉庫：放入、取出都能重送；不能超領、超過容量或放貨幣', async () => {
  const a = await join('甲'), b = await join('乙'); await act(a, { op: 'create', run: run(), name: '晨星' }); await act(b, { op: 'join', id: (await read(b)).list[0].id });
  const put = { op: 'put', run: run(), item: 'iron_bar', n: 30 }; for (let i = 0; i < 2; i++) expect((await act(a, put)).code).toBe(200);
  expect((await read(b)).mine).toMatchObject({ items: [['iron_bar', 30]], used: 30, room: GUILD.room });
  const take = { op: 'take', run: run(), item: 'iron_bar', n: 20 }; for (let i = 0; i < 2; i++) expect((await act(b, take)).body).toEqual({ gain: [['iron_bar', 20]] });
  expect((await act(b, { ...take, run: run() })).code).toBe(409); expect((await read(a)).mine.items).toEqual([['iron_bar', 10]]);
  expect((await act(a, { op: 'put', run: run(), item: 'token', n: 5 })).code).toBe(400); expect((await act(a, { op: 'put', run: run(), item: 'wood', n: 999 })).code).toBe(409);
  await act(b, { op: 'leave' }); expect((await act(b, take)).body).toEqual({ gain: [['iron_bar', 20]] }); // 退出後重送仍拿得到已扣下的物品
  for (let i = 0; i < 12; i++) await act(a, { op: 'put', run: run(), item: 'parts', n: 10 }); expect((await read(a)).mine.xp).toBe(GUILD.giveXp);
  expect((await act(await join('丙'), { op: 'take', run: run(), item: 'parts', n: 1 })).code).toBe(409);
});
it('同時取出最後一份時只有一人成功', async () => {
  const a = await join('甲'), b = await join('乙'); await act(a, { op: 'create', run: run(), name: '晨星' }); await act(b, { op: 'join', id: (await read(b)).list[0].id }); await act(a, { op: 'put', run: run(), item: 'medkit', n: 1 });
  const r = await Promise.all([a, b].map((p) => act(p, { op: 'take', run: run(), item: 'medkit', n: 1 }))); expect(r.map((x) => x.code).sort()).toEqual([200, 409]);
});
it('每週任務：累積、完成後有出力的人各領一次，換週重置', async () => {
  const a = await join('甲'), b = await join('乙'), k = worksOf(weekOf(now))[0]; await act(a, { op: 'create', run: run(), name: '晨星' }); await act(b, { op: 'join', id: (await read(b)).list[0].id });
  expect((await act(a, { op: 'claim', run: run(), k })).code).toBe(409); const w = { op: 'work', run: run(), k, n: workNeed(k, 2) }; for (let i = 0; i < 2; i++) expect((await act(a, w)).code).toBe(200);
  expect((await read(a)).mine.works[0]).toMatchObject({ k, n: w.n, need: w.n, got: false }); expect((await act(b, { op: 'claim', run: run(), k })).code).toBe(409);
  const c = { op: 'claim', run: run(), k }, first = await act(a, c); expect(first.body.gain[0][0]).toBe('token'); expect((await act(a, c)).body).toEqual(first.body); expect((await act(a, { ...c, run: run() })).code).toBe(409);
  now += 7 * 864e5; expect((await read(a)).mine.works.every((x: { n: number; got: boolean }) => !x.n && !x.got)).toBe(true);
});
it('刪除帳號後倉庫不變，會長交給下一位', async () => {
  const a = await join('甲'), b = await join('乙'); await act(a, { op: 'create', run: run(), name: '晨星' }); await act(b, { op: 'join', id: (await read(b)).list[0].id }); await act(a, { op: 'put', run: run(), item: 'parts', n: 5 });
  await guildErase(store.query, a, { at: now, week: weekOf(now), day: 0 }); expect((await read(b)).mine).toMatchObject({ lead: true, items: [['parts', 5]], members: [{ id: b }] }); expect((await read(b)).mine.log[0].name).toBe('離開的成員');
});
it('等級、任務與存檔欄位', () => {
  expect(GUILD_LV.map(guildLv)).toEqual(GUILD_LV.map((_, i) => i + 1)); expect(guildRoom(2)).toBeGreaterThan(guildRoom(1)); for (let w = 0; w < 60; w++) expect(new Set(worksOf(w)).size).toBe(3);
  const s = newSave(); s.guild = { id: 1, name: '晨星', lv: 1, sent: workNow(s) }; expect(newWork(s, 1)).toEqual([]); s.stats.kills = 9; s.codex.tally.escort = 2;
  const wk = Array.from({ length: 200 }, (_, i) => i).find((i) => worksOf(i).includes('kill'))!; expect(newWork(s, wk)).toContainEqual({ k: 'kill', n: 9 }); expect(newWork(s, wk)).toEqual([]); expect(WORK_KINDS.length).toBe(7);
  s.gops = [{ op: 'put', run: run(), item: 'wood', n: 3 }]; expect(validateSave(s)).toBeNull(); expect(validateSave({ ...s, gops: [{ op: 'leave' }] })).toBe('公會操作錯誤'); expect(typeof parseGuild({ op: 'notice', text: 'x'.repeat(99) })).toBe('string');
});

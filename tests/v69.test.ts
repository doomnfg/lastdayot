import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import * as D from '../shared/den.ts';
import { inert, Meter } from '../shared/dummy.ts';
import { petDef, petMaxHp } from '../shared/events.ts';
import type { Pet } from '../shared/events.ts';
import * as G from '../shared/ghost.ts';
import { addItem, count } from '../shared/inventory.ts';
import * as L from '../shared/line.ts';
import * as M from '../shared/mount.ts';
import * as E from '../shared/petevo.ts';
import { BUILDS, recipeById } from '../shared/recipes.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building, SaveData } from '../shared/save.ts';
import { setTag } from '../shared/tags.ts';
import { mazeWorld } from '../shared/maze.ts';
import { buildApp } from '../server/app.ts';
import { openStore } from '../server/db.ts';
import { weekOf } from '../shared/weekly.ts';

const put = (s: SaveData, t: Building['t'], x: number, z: number, rot = 0): Building => {
  const b: Building = { id: s.nextId++, t, x, z, dir: 0, tier: 0, hp: BUILDS[t].hp }; if (rot) b.rot = rot;
  if (BUILDS[t].slots) b.box = Array(BUILDS[t].slots).fill(null);
  s.builds.push(b); return b;
};
const base = () => { const s = newSave(); s.builds = []; s.player.level = 30; return s; };
const sum = (s: SaveData, id: string) => s.builds.reduce((a, b) => a + (b.box ? count(b.box, id) : 0), 0);

test('生產線：箱子→熔爐→箱子，一條龍；時間跳過也會補算，存檔可以通過檢查', () => {
  const s = base(), src = put(s, 'chest', 0, 0); put(s, 'belt', 0, 1); const f = put(s, 'furnace', 0, 2); put(s, 'belt', 0, 3); const dst = put(s, 'chest', 0, 4);
  const r = recipeById.get('furnace:iron_bar')!; for (const [id, n] of Object.entries(r.cost)) addItem(src.box!, id, n! * 20);
  expect(L.setAuto(s, f, 'furnace:iron_bar')).toBeNull(); expect(L.lineInfo(s, f)).toMatchObject({ ok: true });
  L.runLines(s); expect(f.job).toMatchObject({ r: r.id, left: L.LINE.batch });
  const before = Object.fromEntries(Object.keys(r.cost).map((id) => [id, count(src.box!, id)]));
  s.time += r.time * 100; const run = L.runLines(s);
  expect(count(dst.box!, 'iron_bar')).toBe(20 * r.n); expect(Object.keys(r.cost).every((id) => sum(s, id) === 0), JSON.stringify(before)).toBe(true); expect(run.parcels.length).toBeGreaterThan(0); expect(f.job).toBeUndefined();
  expect(validateSave(s)).toBeNull(); expect(L.lineInfo(s, f).note).toContain('來源缺少');
});
test('生產線：分段執行與一次補算結果相同；材料不會憑空增加', () => {
  const make = () => { const s = base(), a = put(s, 'chest', 0, 0); put(s, 'belt', 0, 1); const m = put(s, 'assembler', 0, 2); put(s, 'belt', -1, 2, 1); const c = put(s, 'chest', -2, 2); addItem(a.box!, 'wood', 34); L.setAuto(s, m, 'workbench:plank'); L.runLines(s); return { s, c }; };
  const a = make(), b = make(); a.s.time += 3000; L.runLines(a.s); for (let i = 0; i < 300; i++) { b.s.time += 10; L.runLines(b.s); }
  expect(count(a.c.box!, 'plank')).toBe(17); expect(count(b.c.box!, 'plank')).toBe(17); expect(sum(a.s, 'wood')).toBe(0);
});
test('生產線：箱子之間只搬標籤指定的種類；輸送帶繞圈不會卡住；轉彎合流都算數', () => {
  const s = base(), a = put(s, 'chest', 0, 0); put(s, 'belt', 0, 1); const b = put(s, 'chest', 0, 2); addItem(a.box!, 'wood', 10); addItem(a.box!, 'cooked_meat', 3);
  L.runLines(s); expect(count(b.box!, 'wood')).toBe(0); expect(L.lineInfo(s, b).ok).toBe(false);
  setTag(b, '', ['食物']); L.runLines(s); expect([count(b.box!, 'cooked_meat'), count(b.box!, 'wood'), count(a.box!, 'wood')]).toEqual([3, 0, 10]);
  const o = base(); put(o, 'belt', 0, 0, 3); put(o, 'belt', 1, 0); put(o, 'belt', 1, 1, 1); put(o, 'belt', 0, 1, 2); expect(() => L.runLines(o)).not.toThrow();
  const t = base(), x = put(t, 'chest', 0, 0); put(t, 'belt', 0, 1, 3); const y = put(t, 'chest', 2, 0); put(t, 'belt', 2, 1, 1); put(t, 'belt', 1, 1); const z = put(t, 'turret', 1, 2);
  addItem(x.box!, 'ammo_9mm', 5); put(t, 'belt', 0, -1); expect(L.routesOf(t).get(z)?.map((r) => r.from) ?? []).not.toContain(z);
  x.x = -1; x.z = 1; y.x = 3; y.z = 1; addItem(y.box!, 'ammo_9mm', 5); expect(new Set(L.routesOf(t).get(z)!.map((r) => r.from))).toEqual(new Set([x, y])); L.runLines(t); expect(count(z.box!, 'ammo_9mm')).toBe(10);
});
test('生產線設定：配方限制與不合理的存檔', () => {
  const s = base(), f = put(s, 'furnace', 0, 0); expect(L.setAuto(s, f, 'workbench:plank')).toBeTruthy(); f.auto = 'workbench:plank'; expect(validateSave(s)).toBe('自動製作設定錯誤'); delete f.auto;
  expect(validateSave(s)).toBeNull(); s.lineAt = -1; expect(validateSave(s)).toBeTruthy();
});
test('怪物屋：機率合理、同一層固定，寶箱在房內，波數隨深度變強', () => {
  let n = 0; for (let i = 0; i < 4000; i++) if (D.denAt(i * 7919, 5)) n++;
  expect(n / 4000).toBeGreaterThan(D.DEN.odds - 0.03); expect(n / 4000).toBeLessThan(D.DEN.odds + 0.03); expect(D.denAt(1, 1)).toBe(false);
  let seen = 0;
  for (let i = 1; i < 300 && seen < 12; i++) { const w = mazeWorld(i * 97, 7); if (!w.den) continue; seen++; const boxes = w.boxes.filter((b) => D.denBox(b.id)); expect(boxes.length).toBe(3); expect(w.den.gates.length).toBeGreaterThan(0); for (const b of boxes) expect(Math.max(Math.abs(b.x - w.den.x), Math.abs(b.z - w.den.z))).toBeLessThanOrEqual(w.den.r); expect(w.enemies.some((e) => Math.abs(e.x - w.den!.x) < w.den!.r && Math.abs(e.z - w.den!.z) < w.den!.r)).toBe(false); }
  expect(seen).toBeGreaterThan(3); expect(D.denWave(20, 1, () => 0.5).length).toBeGreaterThan(D.denWave(2, 0, () => 0.5).length);
});
test('寵物進化：等級與材料都要足夠，能力提升並能存檔', () => {
  for (const k of ['dog', 'cat', 'hawk', 'bear'] as const) {
    const s = base(), p = { kind: k, name: '', level: 9, xp: 0, hp: 10, food: 50, mode: 'follow', downUntil: 0 } as unknown as Pet; s.player.zone = 'home';
    expect(E.evolve(s, p)).toContain('等級'); p.level = 10; expect(E.evolve(s, p)).toBe('材料不足'); const hp = petMaxHp(p);
    const c = put(s, 'cabinet' in BUILDS ? 'cabinet' as Building['t'] : 'chest', 0, 0); for (const [id, n] of Object.entries(E.EVOS[k].cost)) addItem(c.box!, id, n!, 99);
    expect(E.evolve(s, p)).toBeNull(); expect(petMaxHp(p)).toBeGreaterThan(hp * 1.4); expect(petDef(p).name).toBe(E.EVOS[k].name); expect(E.evolve(s, p)).toContain('已經');
  }
});
test('坐騎：餵夠次數才馴服，室內與挑戰不能騎，壞資料會被擋下', () => {
  const s = base(); s.player.zone = 'savanna'; addItem(s.inv, 'carrot', 10);
  for (let i = 1; i < M.MOUNTS.horse.need; i++) { expect(M.feedMount(s, 'horse')).toBeNull(); expect(s.stable!.have).toEqual([]); }
  expect(M.feedMount(s, 'horse')).toBeNull(); expect(s.stable!.have).toEqual(['horse']); expect(M.toggleRide(s)).toBeNull(); expect(M.riding(s)?.name).toBe('追風'); expect(validateSave(s)).toBeNull();
  M.toggleRide(s); s.player.zone = 'maze'; expect(M.toggleRide(s)).toBe('這裡不能騎乘'); expect(M.validStable({ have: ['dragon'] }, () => true)).toBe(false); expect(M.validStable({ have: [], sel: 'horse' }, () => true)).toBe(false);
});
test('木樁：每秒傷害從第一擊算到最後一擊，停手後重新計算', () => {
  const m = new Meter(); m.add(10, 100); expect(m.dps).toBe(100); m.add(12, 100); expect(m.dps).toBe(100); m.add(14, 200); expect([m.dps, m.top, m.hits]).toEqual([100, 200, 3]); m.add(30, 50); expect([m.total, m.hits]).toEqual([50, 1]); expect(inert('dummy:3')).toBe(true);
});
test('幽靈：依紀錄重現樓層與位置、算出領先秒數；格式錯誤與過大的資料會擋下', () => {
  const t = G.newTrace(); for (let i = 0; i < 30; i++) G.mark(t, i < 12 ? 1 : 2, i, i, -i); G.mark(t, 1, 31, 0, 0);
  expect(t.f).toEqual([0, 12]); expect(G.ghostAt(t, 5)).toMatchObject({ floor: 1, x: 5, z: -5 }); expect(G.ghostAt(t, 5.5)!.x).toBeCloseTo(5.5); expect(G.ghostAt(t, 999)!.floor).toBe(2); expect(G.leadAt(t, 2, 10)).toBe(2); expect(G.leadAt(t, 3, 10)).toBeNull();
  expect(G.validTrace(t)).toBe(true); expect(G.validTrace({ f: [0], p: [[1.5, 2]] })).toBe(false); expect(G.validTrace({ f: [5, 1], p: [[], []] })).toBe(false); expect(G.validTrace(null)).toBe(false); expect(G.validTrace({ f: [0], p: [Array(5000).fill(0)] })).toBe(false);
  expect(readFileSync('cloud/migrations/0006_ghosts.sql', 'utf8').replace(/\s+/g, ' ')).toContain(G.GHOST_TABLE.replace(/\s+/g, ' ').replace('IF NOT EXISTS ', '').slice(13, 200));
});
test('幽靈競速的本機介面：只留最佳成績、依名次排列、擋下過期週次', async () => {
  const NOW = Date.UTC(2026, 11, 25), store = openStore(':memory:', () => NOW), app = buildApp(store, undefined, () => NOW), week = weekOf(NOW), data: G.Trace = { f: [0], p: [[1, 2, 3, 4]] };
  const ids: number[] = []; for (const name of ['甲', '乙']) ids.push((await app.inject({ method: 'POST', url: '/api/login', payload: { name } })).json().id);
  const post = (id: number, depth: number, seconds: number, w = week, d: unknown = data) => app.inject({ method: 'POST', url: `/api/players/${id}/ghosts`, payload: { week: w, depth, seconds, data: d } });
  expect((await post(ids[0], 5, 100)).statusCode).toBe(200); await post(ids[0], 3, 10); await post(ids[1], 6, 300);
  expect((await app.inject(`/api/players/${ids[0]}/ghosts`)).json().map((r: G.GhostRow) => [r.id, r.depth])).toEqual([[ids[1], 6], [ids[0], 5]]);
  expect((await app.inject(`/api/players/${ids[0]}/ghosts?id=${ids[1]}`)).json().data).toEqual(data); expect((await app.inject(`/api/players/${ids[0]}/ghosts?id=999`)).statusCode).toBe(404);
  expect((await post(ids[0], 9, 1, week - 2)).statusCode).toBe(400); expect((await post(ids[0], 9, 1, week, { f: [], p: [] })).statusCode).toBe(400); await app.close();
});

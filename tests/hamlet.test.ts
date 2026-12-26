import { describe, expect, it } from 'vitest';
import { Nav } from '../client/src/nav.ts';
import { boonBonus, startRun } from '../shared/boon.ts';
import * as H from '../shared/hamlet.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { nextLoop } from '../shared/loop.ts';
import * as M from '../shared/maze.ts';
import { die, maxHp } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { ZONES } from '../shared/zones.ts';

const at15 = (): SaveData => { const s = newSave(); s.player.level = 30; s.player.zone = 'maze'; s.time = 30000; M.gotoFloor(s, 15); M.mazeFloor(s, () => 0.4); startRun(s); s.inv = s.inv.map(() => null); return s; };
/** 補齊材料並升一級 */
const raise = (s: SaveData, id: H.HallId) => { for (const [k, n] of Object.entries(H.nextCost(s, id)!)) addItem(s.inv, k, n!); return H.buildHall(s, id); };
const full = (s: SaveData) => { s.maze.town = { lv: {}, folk: [...H.HALL_IDS] }; for (const id of H.HALL_IDS) for (let i = 0; i < 3; i++) expect(raise(s, id)).toMatchObject({ up: true }); };

describe('微光小村', () => {
  it('固定地圖沒有敵人與箱子，樓梯、傳送門與設施都走得到', () => {
    const w = H.hamletWorld(); expect([w.enemies, w.boxes, w.nodes].flat()).toHaveLength(0); expect(w.den ?? w.shop).toBeUndefined(); expect(w.stairs!.map((x) => x.k)).toEqual(['up', 'down', 'portal']);
    const cs = [...w.walls.map((r) => ({ ...r, tall: true })), ...H.HALL_IDS.map((id) => (id === 'altar' ? { x: H.HALLS[id].x, z: H.HALLS[id].z, r: 1.8, tall: false } : { x: H.HALLS[id].x, z: H.HALLS[id].z, w: 6.8, d: 5.2, tall: true }))];
    const nav = new Nav(ZONES.maze.half, cs); nav.update(w.start!.x, w.start!.z + 0.9);
    for (const p of [...w.stairs!, H.ELDER, ...H.HALL_IDS.map((id) => ({ x: H.HALLS[id].x, z: H.HALLS[id].z + 3.8 }))]) expect([0, 1, 2, 3, 4, 5, 6, 7].some((i) => nav.dir(p.x + Math.sin(i * 0.785) * 1.2, p.z + Math.cos(i * 0.785) * 1.2) !== null), JSON.stringify(p)).toBe(true);
  });
  it('只有一般遊玩的第 15 層是小村，傳送門獎勵照舊', () => {
    const s = newSave(); expect(M.gotoFloor(s, 15)).toMatchObject({ token: 38 }); expect(s.maze.gate).toBe(15); expect(H.isHamlet(s)).toBe(true); expect(H.isHamlet(s, 30)).toBe(false); s.week = 9; expect(H.isHamlet(s)).toBe(false); expect(M.mazeWorld(1, 15).enemies.some((e) => e.id === 'guard15')).toBe(true);
  });
  it('材料分次放入，放滿才升級；第 3 級要有店主', () => {
    const s = at15(); expect(H.buildHall(s, 'store')).toMatch('沒有'); addItem(s.inv, 'stone', 5); expect(H.buildHall(s, 'store')).toEqual({ n: 5, up: false }); expect(validateSave(s)).toBeNull(); expect(H.hallLv(s, 'store')).toBe(0);
    expect(raise(s, 'store')).toMatchObject({ up: true }); expect(count(s.inv, 'stone')).toBe(5); expect(s.dep).toBeUndefined(); expect(s.maze.town!.box).toHaveLength(10); raise(s, 'store'); expect(raise(s, 'store')).toMatch('老秤'); s.maze.town!.folk.push('store'); expect(raise(s, 'store')).toMatchObject({ up: true }); expect(s.maze.town!.box).toHaveLength(30); expect(H.buildHall(s, 'store')).toMatch('最高級'); expect(validateSave(s)).toBeNull();
  });
  it('倉庫倒下不會掉，材料在村裡能直接用', () => {
    const s = at15(); raise(s, 'store'); s.maze.town!.box![0] = { ...newStack('token'), n: 90 }; raise(s, 'inn'); s.player.hp = 5; expect(H.restInn(s)).toBeNull(); expect(s.maze.town!.box![0]!.n).toBe(82); expect(s.player.hp).toBe(maxHp(s));
    s.maze.d = 16; expect(H.restInn(s)).toBe('代幣不足'); die(s); expect(s.maze.town!.box![0]!.n).toBe(82); expect(validateSave(s)).toBeNull();
  });
  it('鐵匠鋪依等級修理與強化', () => {
    const s = at15(), g = newStack('iron_sword'); raise(s, 'smith'); g.d = 1; addItem(s.inv, 'token', 200); addItem(s.inv, 'iron_bar', 30); addItem(s.inv, 'parts', 10); expect(H.fixGear(s, g)).toBeNull(); expect(H.fixGear(s, g)).toBe('耐久已滿'); expect(H.hone(s, g)).toBeNull(); expect(H.hone(s, g)).toMatch('2 級'); expect(g.u).toBe(1);
  });
  it('旅店 3 級的增益只在第 16～21 層', () => {
    const s = at15(); s.maze.town = { lv: { inn: 3 }, folk: ['inn'] }; addItem(s.inv, 'token', 20); H.restInn(s); expect(boonBonus(s, 'melee')).toBe(0); s.maze.d = 16; expect(boonBonus(s, 'melee')).toBeCloseTo(0.12); expect(boonBonus(s, 'guard')).toBeCloseTo(0.06); s.maze.d = 22; expect(boonBonus(s, 'melee')).toBe(0); expect(validateSave(s)).toBeNull();
  });
  it('雜貨鋪每天限量，隔天補貨；背包滿時不扣錢', () => {
    const s = at15(); raise(s, 'shop'); addItem(s.inv, 'token', 200); for (let i = 0; i < 3; i++) expect(H.buyGoods(s, 1)).toBeNull(); expect(H.buyGoods(s, 1)).toBe('今天賣完了'); expect(H.buyGoods(s, 5)).toMatch('還沒有'); expect(validateSave(s)).toBeNull(); s.time += 1440; expect(H.goodsLeft(s, 1)).toBe(3);
    s.inv = s.inv.map((_, i) => (i ? { ...newStack('stone'), n: 50 } : { ...newStack('token'), n: 99 })); expect(H.buyGoods(s, 1)).toBe('背包已滿'); expect(count(s.inv, 'token')).toBe(99);
  });
  it('祈願每趟限次，換掉的祝福不會立刻再抽到', () => {
    const s = at15(), run = s.maze.run!; run.boons = { fury: 2 }; raise(s, 'altar'); addItem(s.inv, 'token', 300); expect(H.pray(s, null)).toMatch('2 級'); expect(H.pray(s, 'fury', () => 0)).toBeNull(); expect(run.boons.fury).toBe(1); expect(run.offer).toHaveLength(3); expect(run.offer).not.toContain('fury'); expect(validateSave(s)).toBeNull();
    delete run.offer; expect(H.pray(s, 'fury')).toMatch('已經祈願'); s.maze.town!.folk.push('altar'); s.maze.town!.lv.altar = 3; expect(H.prayCost(s, 'more')).toBe(32); expect(H.pray(s, null)).toBeNull(); expect(validateSave(s)).toBeNull(); startRun(s); expect(H.prayLeft(s)).toBe(2);
  });
  it('起始道具每天一次，只在第 1 層與小村出發', () => {
    const s = at15(); expect(H.startKit(s)).toBeNull(); raise(s, 'guild'); expect(H.pickKit(s, 'scout')).toBeNull(); s.maze.d = 12; expect(H.startKit(s)).toBeNull(); s.maze.d = 1; expect(H.startKit(s)).toEqual([['home_scroll', 1], ['water', 2], ['stew', 1]]); expect(H.startKit(s)).toBeNull(); s.time += 1440; s.maze.d = 15; expect(H.startKit(s)).toHaveLength(3); expect(validateSave(s)).toBeNull();
  });
  it('旅人只在第 4～14 層的一般樓層出現，站在走得到的地方', () => {
    const s = at15(), seen = new Set<string>(); let n = 0, all = 0;
    for (let seed = 1; seed < 400; seed++) for (const d of [2, 3, 5, 8, 11, 14, 16]) {
      const id = H.guestAt(s, seed, [], d); if (d < 4 || d > 14) { expect(id).toBeNull(); continue; } all++; if (!id) continue; n++; seen.add(id); if (n > 60) continue;
      const w = M.mazeWorld(seed, d), at = H.guestSpot(w)!, nav = new Nav(ZONES.maze.half, w.walls.map((r) => ({ ...r, tall: true }))); nav.update(w.start!.x, w.start!.z); expect(at).toBeTruthy(); expect(nav.dir(at.x, at.z)).not.toBeNull();
    }
    expect(n / all).toBeGreaterThan(0.2); expect(n / all).toBeLessThan(0.4); expect(seen.size).toBe(6);
  });
  it('救援要付材料，同一層不會再出現', () => {
    const s = at15(), gone: string[] = []; expect(H.saveGuest(s, 'inn', gone)).toMatch('繃帶'); addItem(s.inv, 'bandage', 2); addItem(s.inv, 'water', 1); expect(H.saveGuest(s, 'inn', gone)).toBeNull(); expect(H.hasKeeper(s, 'inn')).toBe(true); for (let i = 1; i < 60; i++) expect(H.guestAt(s, i, gone, 5)).toBeNull(); expect(validateSave(s)).toBeNull();
  });
  it('輪迴保留設施與店主，不帶走倉庫物品；舊存檔視為 0 級', () => {
    const s = at15(); full(s); s.maze.town!.box![0] = newStack('rifle'); H.pickKit(s, 'ammo'); H.startKit(s); s.player.zone = 'home'; s.after = { x: 1 } as never; const d = nextLoop(s); expect(d.maze.town!.lv).toEqual(s.maze.town!.lv); expect(d.maze.town!.box!.every((x) => x === null)).toBe(true); expect(d.maze.town!.kit).toBe('ammo'); expect(d.maze.town!.kitDay).toBeUndefined(); expect(validateSave(d)).toBeNull();
    const old = at15(); old.maze.floors[15] = { seed: 5, resetAt: 9e6, gone: ['iron0'], killed: ['guard15'], loot: { barmory0: [null] } }; const u = upgradeSave(structuredClone(old)); expect(validateSave(u)).toBeNull(); expect(H.hamletRank(u)).toBe(0);
  });
  it('擋下亂填的紀錄', () => {
    for (const t of [{ lv: { inn: 4 }, folk: [] }, { lv: { inn: 3 }, folk: [] }, { lv: { store: 1 }, folk: [] }, { lv: {}, folk: [], box: [] }, { lv: {}, folk: ['inn', 'inn'] }, { lv: {}, folk: ['x'] }, { lv: {}, folk: [], kit: 'med' }, { lv: {}, folk: [], sold: { day: 1, n: { medkit: 99 } } }, []]) { const s = at15(); s.maze.town = t as never; expect(validateSave(s), JSON.stringify(t)).toBe('小村錯誤'); }
  });
});

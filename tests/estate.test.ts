import { describe, expect, it } from 'vitest';
import { beaconBonus, beaconLv } from '../shared/beacon.ts';
import { HOME_TABLES, visitSave } from '../shared/homes.ts';
import { addItem, capacity, count, newStack } from '../shared/inventory.ts';
import { capture, decode, encode, lackOf, rebuild } from '../shared/plans.ts';
import { addFeed, breed, breedLock, butcher, lure, PEN, runPen, runRanch, settle, wildHere } from '../shared/ranch.ts';
import { BUILDS } from '../shared/recipes.ts';
import { die, placeBuild, upgradeStorage } from '../shared/rules.ts';
import type { Building, SaveData } from '../shared/save.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { fixRail, haul, RAIL_COST, railPut, railStock, railUp, SEALED, shaftEvent, TRAPPED_ITEMS } from '../shared/shaft.ts';
import { beginSummon, leaveSummon, summonLock, TROPHIES, winSummon } from '../shared/summon.ts';
import { arrival, enterZone, generate, SHAFT } from '../shared/worldgen.ts';
import { MINE } from '../shared/zones.ts';
import { readFileSync } from 'node:fs';

const rich = (): SaveData => { const s = newSave(); s.player.level = 30; s.equip[3] = newStack('dimension_bag'); s.inv = Array(capacity(s)).fill(null); return s; };
const put = (s: SaveData, t: Building['t'], x: number, z: number) => { for (const [id, n] of Object.entries(BUILDS[t].cost)) addItem(s.inv, id, n, 99); const b = placeBuild(s, t, x, z, 0); if (typeof b === 'string') throw new Error(b); return b; };

describe('牧場', () => {
  it('沒有畜欄不能引誘；引誘用掉一份作物，送回畜欄後不再出現', () => {
    const s = rich(); addItem(s.inv, 'carrot', 3); expect(lure(s)).toMatch('畜欄'); expect(count(s.inv, 'carrot')).toBe(3);
    const b = put(s, 'pen', 3, 3); expect(lure(s)).toBeNull(); expect(count(s.inv, 'carrot')).toBe(2); expect(settle(s, 'hen')).toBe(true); expect(b.herd).toHaveLength(1);
    for (let i = 1; i < PEN.cap; i++) settle(s, 'goat'); expect(settle(s, 'pig')).toBe(false); expect(lure(s)).toMatch('滿');
    expect(wildHere('forest', { gone: [] })).toHaveLength(3); expect(wildHere('forest', { gone: ['wild0'] }).map((w) => w.id)).toEqual(['wild1', 'wild2']); expect(wildHere('hospital', { gone: [] })).toEqual([]);
    expect(validateSave(s)).toBeNull();
  });
  it('有飼料才會產出，離家期間也照算；沒飼料就停', () => {
    const s = rich(), b = put(s, 'pen', 3, 3); settle(s, 'hen'); runPen(s, b); s.time += 24 * 60; runRanch(s); expect(count(b.box!, 'egg')).toBe(0);
    addItem(s.inv, 'fiber', 50); expect(addFeed(s, b, 'fiber')).toBe(20); expect(addFeed(s, b, 'wood')).toBe('這個不能當飼料');
    s.time += 24 * 60; runRanch(s); expect(count(b.box!, 'egg')).toBe(3); expect(b.feed).toBeCloseTo(17);
    s.time += 60 * 24 * 60; runRanch(s); expect(b.feed).toBe(0); const eggs = count(b.box!, 'egg'); s.time += 24 * 60; runRanch(s); expect(count(b.box!, 'egg')).toBe(eggs); expect(validateSave(s)).toBeNull();
  });
  it('兩隻成年才能繁殖；幼崽不能宰，長大後可以', () => {
    const s = rich(), b = put(s, 'pen', 3, 3); settle(s, 'pig'); b.feed = 80; expect(breedLock(s, b, 'pig')).toMatch('兩隻'); settle(s, 'pig');
    expect(breed(s, b, 'pig')).toBeNull(); expect(b.herd).toHaveLength(3); expect(breedLock(s, b, 'pig')).toMatch('小時'); expect(butcher(b, 2)).toBe('還沒長大');
    b.last = s.time; s.time += 49 * 60; runPen(s, b); expect(butcher(b, 2)).toEqual([['raw_meat', 7], ['hide', 2]]); expect(validateSave(s)).toBeNull();
  });
});
describe('信標與祭壇', () => {
  it('信標只能一座，逐級加強；最高級離家保有一半', () => {
    const s = rich(), b = put(s, 'beacon', 3, 3); expect(beaconLv(s)).toBe(1); expect(() => put(s, 'beacon', 5, 5)).toThrow('只能有一座');
    expect(beaconBonus(s, 'swift')).toBeCloseTo(0.08); expect(beaconBonus(s, 'guard')).toBe(0); s.player.zone = 'forest'; expect(beaconBonus(s, 'swift')).toBe(0); s.player.zone = 'home';
    for (const id of ['titan_bar', 'silver_bar', 'meteor_bar']) addItem(s.inv, id, 40);
    expect(upgradeStorage(s, b)).toBeNull(); expect(upgradeStorage(s, b)).toBeNull(); expect(beaconLv(s)).toBe(3); expect(upgradeStorage(s, b)).not.toBeNull();
    s.player.zone = 'forest'; expect(beaconBonus(s, 'swift')).toBeCloseTo(0.04); s.player.zone = 'home'; expect(validateSave(s)).toBeNull();
  });
  it('召喚用掉不同的印記，依序解鎖；離開與倒下都不會遺失物品', () => {
    const s = rich(); expect(summonLock(s, 0)).toMatch('3 種'); for (const id of TROPHIES) addItem(s.inv, id, 3);
    expect(summonLock(s, 1)).toMatch('初醒'); expect(beginSummon(s, 0)).toBeNull(); expect(TROPHIES.reduce((a, id) => a + count(s.inv, id), 0)).toBe(12);
    s.player.zone = 'abyss'; expect(validateSave(s)).toBeNull(); expect(winSummon(s)?.name).toBe('初醒'); expect(winSummon(s)).toBeNull();
    s.bags.push({ id: 5000, zone: 'abyss', x: 0, z: 0, items: [{ id: 'token', n: 9 }], corpse: false }); leaveSummon(s); s.player.zone = 'home'; expect(s.bags.at(-1)!.zone).toBe('home'); expect(summonLock(s, 1)).toBeNull();
    s.nextId = 6000; expect(beginSummon(s, 1)).toBeNull(); s.player.zone = 'abyss'; die(s); expect(s.player.zone).toBe('home'); expect(s.summon!.now).toBeUndefined(); expect(s.bags.at(-1)!.zone).toBe('home'); expect(validateSave(s)).toBeNull();
  });
});
describe('礦車與礦坑事件', () => {
  it('依序修理，可用避難所的材料，礦石送回家', () => {
    const s = rich(); s.player.zone = 'mine_b2'; expect(fixRail(s, 'mine_b2')).toMatch('先修好'); s.player.zone = 'mine'; expect(fixRail(s, 'mine')).toMatch('沒有還缺');
    s.player.zone = 'home'; const b = put(s, 'chest', 3, 3); s.player.zone = 'mine'; let i = 0; for (const [id, n] of Object.entries(RAIL_COST[0])) b.box![i++] = { id: id as 'wood', n };
    expect(railStock(s, 'iron_bar')).toBe(8); expect(fixRail(s, 'mine')).toEqual({ n: 28, done: true }); expect(b.box!.every((x) => !x)).toBe(true); expect([railUp(s, 'mine'), railUp(s, 'mine_b2')]).toEqual([true, false]);
    s.inv.fill(null); addItem(s.inv, 'iron_ore', 30); addItem(s.inv, 'wood', 5); expect(haul(s)).toBe(30); expect([count(s.inv, 'iron_ore'), count(s.inv, 'wood'), count(b.box!, 'iron_ore')]).toEqual([0, 5, 30]); expect(validateSave(s)).toBeNull();
  });
  it('車站材料可以分次放入，進度保留，不會多拿', () => {
    const s = rich(); s.player.zone = 'mine'; s.inv.fill(null); addItem(s.inv, 'iron_bar', 3); addItem(s.inv, 'plank', 20);
    expect(fixRail(s, 'mine', 'iron_bar')).toEqual({ n: 3, done: false }); expect([railPut(s, 'mine', 'iron_bar'), count(s.inv, 'plank')]).toEqual([3, 20]); expect(validateSave(s)).toBeNull();
    expect(fixRail(s, 'mine', 'iron_bar')).toMatch('沒有還缺'); expect(fixRail(s, 'mine')).toEqual({ n: 10, done: false }); expect(count(s.inv, 'plank')).toBe(10);
    addItem(s.inv, 'iron_bar', 9); addItem(s.inv, 'nails', 10); s.rail!.auto = false; expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
    expect(fixRail(s, 'mine')).toEqual({ n: 15, done: true }); expect(s.rail).toEqual({ n: 1, auto: false }); expect(count(s.inv, 'iron_bar')).toBe(4); expect(railPut(s, 'mine_b2', 'iron_bar')).toBe(0);
    for (const put of [{ iron_bar: 99 }, { wood: 1 }, { plank: 1.5 }, []]) { s.rail = { n: 1, put: put as never }; expect(validateSave(s)).not.toBeNull(); }
    s.rail = { n: 3, put: {} }; expect(validateSave(s)).not.toBeNull();
  });
  it('四種事件都會出現；密室封在岩壁裡，不擋住通道與豎井', () => {
    const seen = new Set<string>(); for (let seed = 1; seed < 80; seed++) for (const z of MINE) { const e = shaftEvent(z, { seed, gone: [] }); seen.add(e ?? 'none'); expect(shaftEvent(z, { seed, gone: ['ev:done'] })).toBeNull(); }
    expect([...seen].sort()).toEqual(['cavein', 'gas', 'none', 'trapped', 'vault']); expect([SEALED.length, TRAPPED_ITEMS.length]).toEqual([MINE.length, MINE.length]);
    let sealed = 0;
    for (let seed = 1; seed < 25; seed++) for (const z of MINE) {
      const w = generate(z, seed), q = w.seal; if (!q) continue; sealed++;
      for (const o of [arrival(z), ...w.stairs!, ...w.nodes, ...w.boxes, ...w.enemies]) expect(Math.abs(o.x - q.x) < q.w / 2 && Math.abs(o.z - q.z) < q.d / 2, `${z} ${seed}`).toBe(false);
    }
    expect(sealed).toBeGreaterThan(60); expect(SHAFT.up.x).toBe(0); expect(enterZone(rich(), 'mine').gone).toEqual([]);
  });
});
describe('藍圖與參觀', () => {
  it('代碼來回不變；壞掉的代碼會被擋下', () => {
    const s = rich(); put(s, 'pen', -5, 6); put(s, 'beacon', 6, -4); s.builds.at(-1)!.rot = 3; const list = capture(s.builds), code = encode(list);
    expect(decode(code)).toEqual(list); expect(decode(` ${code.slice(0, 20)}\n${code.slice(20)} `)).toEqual(list);
    for (const x of ['', 'hello', code.slice(0, -4), `${code.slice(0, 9)}${code[9] === 'A' ? 'B' : 'A'}${code.slice(10)}`]) expect(typeof decode(x), x.slice(0, 12)).toBe('string');
  });
  it('拆掉後補齊；材料不夠只蓋一部分', () => {
    const s = rich(), n = s.builds.length; put(s, 'bed', 8, 8); put(s, 'table', 8, 10); const list = capture(s.builds); s.builds.splice(-2); s.inv.fill(null);
    expect(lackOf(s, list)).toHaveLength(2); const none = rebuild(s, list); expect([none.made.length, none.left]).toEqual([0, 2]); expect(none.why).not.toBe('');
    for (const t of ['bed', 'table'] as const) for (const [id, k] of Object.entries(BUILDS[t].cost)) addItem(s.inv, id, k); expect(rebuild(s, list).made).toHaveLength(2); expect(s.builds).toHaveLength(n + 2); expect(lackOf(s, list)).toEqual([]);
    s.plans = [{ name: '我家', list }]; expect(validateSave(s)).toBeNull();
  });
  it('參觀用的角色不能存檔；資料表與遷移檔相同', () => {
    const v = visitSave(newSave(), { id: 2, name: '小華', level: 3, day: 2, list: capture(newSave().builds.length ? newSave().builds : [{ t: 'bed', x: 0, z: 0, dir: 0, tier: 0 }]), lv: [], herd: [], likes: 0, liked: false, gifted: false });
    expect(validateSave(v)).toBe('挑戰角色不能存檔'); const sql = readFileSync('cloud/migrations/0005_homes.sql', 'utf8'); for (const t of HOME_TABLES) expect(sql).toContain(t);
  });
});

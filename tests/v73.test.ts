import { expect, test } from 'vitest';
import { following, packKit, saveKit, toggleFollow, validFollow, validKit, whereFrom } from '../shared/follow.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import type { ItemId } from '../shared/items.ts';
import { nextLoop } from '../shared/loop.ts';
import { advancePlot, plotReady, PLOTS, startPlot, bringKey } from '../shared/plot.ts';
import { clearPut, isFull, payRest, putIn, putOf, restOf, validDep } from '../shared/put.ts';
import { advanceGoal, demolish, goalNow, GOALS, GOAL_PARTS, nextStorage, upgradeStorage } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building, SaveData } from '../shared/save.ts';
import { AWAY, awayGift, canSign, greet, sign, SIGN, takeAway } from '../shared/sign.ts';
import { cleanText } from '../shared/social.ts';
import * as V from '../shared/village.ts';

const chest = (s: SaveData): Building => { const b = { id: s.nextId++, t: 'chest', x: 2, z: 2, dir: 0, tier: 0, hp: 50, box: Array(20).fill(null) } as Building; s.builds.push(b); return b; };
test('目標：完成就給獎勵，每項只算一次，不照順序也算', () => {
  const s = newSave(); expect(advanceGoal(s)).toEqual([]); expect(s.goal).toBe(0);
  s.stats.crafted.spear = 1; expect(advanceGoal(s)).toEqual([2]); expect(advanceGoal(s)).toEqual([]); expect(s.goal).toBe(0);
  s.stats.crafted.hatchet = 1; expect(advanceGoal(s)).toEqual([0]); expect(s.goal).toBe(1); expect(validateSave(s)).toBeNull();
  for (const g of GOALS) expect(g.gift.length).toBeGreaterThan(0); expect(GOAL_PARTS.every(([, n]) => n < GOALS.length)).toBe(true);
});
test('目標：進度早就超前時不會卡在前面的項目；舊存檔不補發獎勵', () => {
  const s = newSave(); delete s.got; s.goal = 9;
  Object.assign(s.stats.crafted, { bow: 1, pistol: 1 }); Object.assign(s.stats.visited, { gas: 1, hospital: 1, cave: 1 }); expect(goalNow(s)).toBeGreaterThan(9);
  expect(advanceGoal(s)).toEqual([]); expect(s.got).toContain(0); expect(validateSave(s)).toBeNull();
  const t = newSave(); t.goal = 999; expect(advanceGoal(t)).toEqual([]); expect(t.goal).toBe(999);
  const all = newSave(); all.goal = GOALS.length; delete all.got; const next = nextLoop({ ...all, after: { cure: {} } } as unknown as SaveData); expect(next.got).toBeUndefined(); expect(advanceGoal(next)).toEqual([]);
});
test('分次放入：不多拿、可以指定、放滿才算完成', () => {
  const s = newSave(), cost = { scrap: 8, parts: 3 }; s.inv.fill(null); expect(putIn(s, 'shop:store', cost)).toBe(0); expect(s.dep).toBeUndefined();
  addItem(s.inv, 'scrap', 5); addItem(s.inv, 'parts', 9); expect(putIn(s, 'shop:store', cost, 'scrap')).toBe(5); expect(restOf(s, 'shop:store', cost)).toEqual({ scrap: 3, parts: 3 });
  expect(putIn(s, 'shop:store', cost)).toBe(3); expect(count(s.inv, 'parts')).toBe(6); expect(payRest(s, 'shop:store', cost)).toBe(false); expect(putOf(s, 'shop:store')).toEqual({ scrap: 5, parts: 3 });
  expect(validateSave(s)).toBeNull(); addItem(s.inv, 'scrap', 9); expect(putIn(s, 'shop:store', cost)).toBe(3); expect(isFull(s, 'shop:store', cost)).toBe(true); expect(payRest(s, 'shop:store', cost)).toBe(true); expect(s.dep).toBeUndefined(); expect(count(s.inv, 'scrap')).toBe(6);
  for (const bad of [{ x: {} }, { 'shop:a': { nope: 1 } }, { 'box:1': { scrap: 0 } }, { 'box:1': { scrap: 1.5 } }, []]) expect(validDep(bad)).toBe(false); expect(clearPut(s, 'box:9')).toEqual({});
});
test('儲物箱升級與店鋪投資可以分次放入；拆箱子會全部退回', () => {
  const s = newSave(); s.player.level = 30; s.inv = Array(40).fill(null); s.equip[3] = newStack('dimension_bag' as ItemId);
  const b = chest(s), up = nextStorage(b)!, key = `box:${b.id}`, [id, n] = Object.entries(up.cost)[0];
  addItem(s.inv, id, n! - 1, Infinity); expect(putIn(s, key, up.cost)).toBe(n! - 1); expect(upgradeStorage(s, b)).toBe('材料不足');
  expect(demolish(s, b)).toBeNull(); expect(count(s.inv, id)).toBeGreaterThanOrEqual(n! - 1); expect(s.dep).toBeUndefined();
  const c = chest(s); for (const [i, k] of Object.entries(up.cost)) addItem(s.inv, i, k!, Infinity); putIn(s, `box:${c.id}`, up.cost); expect(upgradeStorage(s, c)).toBeNull(); expect(c.lv).toBe(1); expect(s.dep).toBeUndefined();
  s.village.rep = 400; for (const [i, k] of Object.entries(V.INVEST[0].cost)) addItem(s.inv, i, k!, Infinity); putIn(s, 'shop:store', V.INVEST[0].cost); expect(V.invest(s, 'store').err).toBeUndefined(); expect(V.shopLv(s, 'store')).toBe(1); expect(s.dep).toBeUndefined();
});
test('主線材料分次交；科技世界第一章送電漿槍與無人機夥伴', () => {
  const s = newSave(); s.inv = Array(40).fill(null); startPlot(s, 'eden'); s.plot!.prog[0] = 1; const r = advancePlot(s); if (typeof r === 'string') throw new Error(r);
  expect(r.pet).toBe('drone'); expect(r.items.map(([id]) => id)).toEqual(expect.arrayContaining(['plasma_pistol', 'energy_cell']));
  const g = PLOTS.eden.chapters[1].goals[0]; if (g.k !== 'bring') throw new Error(); s.plot!.prog[1] = 8; addItem(s.inv, 'scrap', 8); expect(putIn(s, bringKey(s, 0), g.cost)).toBe(8); expect(plotReady(s)).toBe(false); expect(typeof advancePlot(s)).toBe('string');
  addItem(s.inv, 'parts', 3); addItem(s.inv, 'tape', 2); expect(plotReady(s)).toBe(true); expect(typeof advancePlot(s)).toBe('object'); expect(s.dep).toBeUndefined(); expect(count(s.inv, 'parts')).toBe(0); expect(s.plot!.ch).toBe(2);
});
test('缺料追蹤：最多兩項，知道去哪裡拿', () => {
  const s = newSave(); expect(toggleFollow(s, '手槍', { parts: 5 })).toBe(true); toggleFollow(s, '石斧', { wood: 3 }); toggleFollow(s, '木矛', { wood: 5 }); expect(s.follow!.map((f) => f.name)).toEqual(['石斧', '木矛']); expect(toggleFollow(s, '石斧', { wood: 3 })).toBe(false); expect(following(s, '木矛')).toBe(true);
  expect(validateSave(s)).toBeNull(); expect(validFollow([{ name: 'a', cost: { nope: 1 } }])).toBe(false);
  expect(whereFrom('iron_ore')).toContain('採石場'); expect(whereFrom('iron_bar')).toBe('熔爐製作'); expect(whereFrom('wood')).toContain('松樹林'); for (const id of ['cloth', 'parts', 'tape', 'scrap', 'hide']) expect(whereFrom(id), id).not.toBe('');
});
test('出門清單：補齊、收回多的、鎖定與裝備不動，數量不增不減', () => {
  const s = newSave(); s.inv = Array(15).fill(null); addItem(s.inv, 'bandage', 5); addItem(s.inv, 'water', 3); s.inv[5] = newStack('hatchet'); expect(saveKit(s)).toBe(2); expect(s.kit).toEqual([['bandage', 5], ['water', 3]]);
  const b = chest(s); addItem(b.box!, 'water', 10); s.inv[0]!.n = 12; s.inv[1] = null; s.inv[6] = newStack('stone', 9); s.inv[7] = { ...newStack('wood', 4), k: 1 } as never;
  const sum = (id: string) => count(s.inv, id) + count(b.box!, id), before = ['bandage', 'water', 'stone', 'wood'].map(sum);
  expect(packKit(s, false)).toMatchObject({ got: 3, back: 7, lack: [], full: false }); expect(count(s.inv, 'bandage')).toBe(5); expect(count(s.inv, 'stone')).toBe(9);
  packKit(s, true); expect(count(s.inv, 'stone')).toBe(0); expect(count(s.inv, 'wood')).toBe(4); expect(s.inv.some((x) => x?.id === 'hatchet')).toBe(true); expect(['bandage', 'water', 'stone', 'wood'].map(sum)).toEqual(before);
  s.kit = [['medkit', 3]]; expect(packKit(s, false)!.lack).toEqual([['medkit', 3]]); s.player.zone = 'forest'; expect(packKit(s, false)).toBeNull(); expect(validateSave(s)).toBeNull(); expect(validKit([['water', 0]])).toBe(false);
});
test('簽到：一天一次、漏簽不歸零；離開三天以上有回歸禮', () => {
  const s = newSave(), d = 864e5, t = Date.UTC(2026, 11, 25); greet(s, t); expect(s.sign!.away).toBeUndefined(); expect(sign(s, t)).toEqual(SIGN[0]); expect(sign(s, t + 3600e3)).toBeNull();
  greet(s, t + d); expect(sign(s, t + d)).toEqual(SIGN[1]); greet(s, t + d * (1 + AWAY)); expect(s.sign!.away).toBe(AWAY); expect(takeAway(s)).toEqual(awayGift(AWAY)); expect(takeAway(s)).toBeNull(); expect(sign(s, t + d * 9)).toEqual(SIGN[2]);
  greet(s, t); expect(canSign(s, t)).toBe(false); expect(validateSave(s)).toBeNull(); s.sign!.n = 7; expect(sign(s, t + d * 20)).toEqual(SIGN[0]);
});
test('留言文字：去掉控制字元、限制長度', () => {
  expect(cleanText('  你好\u0000  世界\n', 60)).toBe('你好 世界'); expect(cleanText('a\r\nb', 60, true)).toBe('a\nb'); expect(cleanText('\u202e\u200b ', 60)).toBeNull(); expect(cleanText('字'.repeat(61), 60)).toBeNull(); expect(cleanText(5, 60)).toBeNull();
});

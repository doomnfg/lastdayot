import { expect, test } from 'vitest';
import { addItem, capacity, count, giveItem, moveSlot, newStack, quickMove, sortSlots } from '../shared/inventory.ts';
import { EQUIP_ORDER, item, ITEMS } from '../shared/items.ts';
import { die } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';

const BAG = EQUIP_ORDER.indexOf('bag');
test('小、中、大、戰術背包各增加 10、15、25、30 格，可以直接換穿', () => {
  const s = newSave(); s.inv.fill(null);
  for (const [id, cap] of [['small_bag', 25], ['large_bag', 30], ['huge_bag', 40], ['tactical_bag', 45]] as const) {
    s.inv[0] = newStack(id); expect(moveSlot(s, null, { c: 'inv', i: 0 }, { c: 'equip', i: BAG })).toBeNull();
    expect(capacity(s)).toBe(cap); expect(s.inv).toHaveLength(cap); expect(validateSave(s)).toBeNull(); s.inv[0] = null;
  }
  // 裝滿時不能換成小的，物品不會遺失
  addItem(s.inv, 'wood', 50 * 44); s.inv[44] = newStack('small_bag');
  expect(moveSlot(s, null, { c: 'inv', i: 44 }, { c: 'equip', i: BAG })).toMatch('背包太滿'); expect(count(s.inv, 'wood')).toBe(2200); expect(validateSave(s)).toBeNull();
});
test('舊存檔的背包少 5 格仍可讀取，讀取後補滿且物品不變', () => {
  for (const [id, old] of [['small_bag', 20], ['large_bag', 25], ['huge_bag', 35]] as const) {
    const s = newSave(); s.equip[BAG] = newStack(id); s.inv = Array(old).fill(null); s.inv[old - 1] = newStack('wood', 7);
    expect(validateSave(s)).toBeNull(); upgradeSave(s); expect(s.inv).toHaveLength(old + 5); expect(s.inv[old - 1]).toMatchObject({ id: 'wood', n: 7 }); expect(validateSave(s)).toBeNull();
  }
  const s = newSave(); s.equip[BAG] = newStack('tactical_bag'); s.inv = Array(40).fill(null); expect(validateSave(s)).toMatch('inv');
});
test('肉類與魚類一格可放 50 塊，舊的兩疊可以合併', () => {
  for (const id of ['raw_meat', 'cooked_meat', 'jerky', 'raw_fish', 'cooked_fish']) {
    const s = newSave(); s.inv.fill(null); addItem(s.inv, id, 51); expect(s.inv.filter(Boolean).map((x) => x!.n)).toEqual([50, 1]);
    s.inv[0] = newStack(id, 10); s.inv[1] = newStack(id, 10); expect(moveSlot(s, null, { c: 'inv', i: 1 }, { c: 'inv', i: 0 })).toBeNull(); expect(s.inv[0]!.n).toBe(20); expect(s.inv[1]).toBeNull(); expect(validateSave(s)).toBeNull();
  }
});
test('可堆疊的物品一格至少 50 個，有耐久或可裝備的一格一件', () => {
  for (const id of Object.keys(ITEMS)) {
    const d = item(id);
    if (d.dur || d.equip) expect(d.stack, id).toBe(1);
    else if (id !== 'farm_robot') expect(d.stack, id).toBeGreaterThanOrEqual(50);
  }
});
test('彈藥一格 99 發，代幣一格 999 枚', () => {
  for (const id of Object.keys(ITEMS)) if (item(id).cat === '彈藥') expect(item(id).stack, id).toBe(99);
  const s = newSave(); s.inv.fill(null); addItem(s.inv, 'token', 1000); addItem(s.inv, 'ammo_9mm', 100); expect(s.inv.filter(Boolean).map((x) => x!.n)).toEqual([999, 1, 99, 1]); expect(validateSave(s)).toBeNull();
});
test('異次元背包：無限疊加、存檔、脫下拆疊與倒下取回', () => {
  const s = newSave(); s.inv.fill(null); s.equip[BAG] = newStack('dimension_bag'); s.inv = Array(60).fill(null);
  expect(giveItem(s, 'wood', 123456)).toBe(0); expect(s.inv.filter(Boolean)).toHaveLength(1); expect(validateSave(s)).toBeNull();
  expect(giveItem(s, 'hatchet', 2)).toBe(0); expect(s.inv.filter(Boolean)).toHaveLength(3); // 不能堆疊的仍一格一件
  const off = () => moveSlot(s, null, { c: 'equip', i: BAG }, { c: 'inv', i: 5 });
  expect(off()).toMatch('背包太滿'); expect(count(s.inv, 'wood')).toBe(123456); expect(s.equip[BAG]?.id).toBe('dimension_bag');
  // 放進一般箱子只搬得下的部分
  const box = Array(2).fill(null); expect(quickMove(s.inv, 0, box)).toBe(true); expect(count(box, 'wood')).toBe(100); expect(count(s.inv, 'wood')).toBe(123356);
  s.inv[0]!.n = 65; expect(off()).toBeNull(); expect(s.inv).toHaveLength(15); expect(count(s.inv, 'wood')).toBe(65); expect(validateSave(s)).toBeNull();
  // 沒有背包時不能存超量
  s.inv[0]!.n = 51; expect(validateSave(s)).toBe('inv 錯誤'); s.inv[0]!.n = 20;
  const i = s.inv.findIndex((x) => x?.id === 'dimension_bag'); expect(moveSlot(s, null, { c: 'inv', i }, { c: 'equip', i: BAG })).toBeNull(); expect(s.inv.filter((x) => x?.id === 'wood').map((x) => x!.n)).toEqual([20 + 15]); giveItem(s, 'stone', 5000); die(s);
  const bag = s.bags.at(-1)!; expect(count(bag.items, 'stone')).toBe(5000); expect(bag.items[0]?.id).toBe('dimension_bag'); expect(validateSave(s)).toBeNull();
  sortSlots(bag.items, Infinity); expect(count(bag.items, 'stone')).toBe(5000);
});

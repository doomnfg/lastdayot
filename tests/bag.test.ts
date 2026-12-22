import { expect, test } from 'vitest';
import { addItem, capacity, count, moveSlot, newStack } from '../shared/inventory.ts';
import { EQUIP_ORDER } from '../shared/items.ts';
import { newSave, validateSave } from '../shared/save.ts';

const BAG = EQUIP_ORDER.indexOf('bag');
test('小、中、大背包各增加 5、10、20 格，可以直接換穿', () => {
  const s = newSave(); s.inv.fill(null);
  for (const [id, cap] of [['small_bag', 20], ['large_bag', 25], ['huge_bag', 35]] as const) {
    s.inv[0] = newStack(id); expect(moveSlot(s, null, { c: 'inv', i: 0 }, { c: 'equip', i: BAG })).toBeNull();
    expect(capacity(s)).toBe(cap); expect(s.inv).toHaveLength(cap); expect(validateSave(s)).toBeNull(); s.inv[0] = null;
  }
  // 裝滿時不能換成小的，物品不會遺失
  addItem(s.inv, 'wood', 20 * 34); s.inv[34] = newStack('small_bag');
  expect(moveSlot(s, null, { c: 'inv', i: 34 }, { c: 'equip', i: BAG })).toMatch('背包太滿'); expect(count(s.inv, 'wood')).toBe(680); expect(validateSave(s)).toBeNull();
});
test('肉類與魚類一格可放 20 塊，舊的兩疊可以合併', () => {
  for (const id of ['raw_meat', 'cooked_meat', 'jerky', 'raw_fish', 'cooked_fish']) {
    const s = newSave(); s.inv.fill(null); addItem(s.inv, id, 21); expect(s.inv.filter(Boolean).map((x) => x!.n)).toEqual([20, 1]);
    s.inv[0] = newStack(id, 10); s.inv[1] = newStack(id, 10); expect(moveSlot(s, null, { c: 'inv', i: 1 }, { c: 'inv', i: 0 })).toBeNull(); expect(s.inv[0]!.n).toBe(20); expect(s.inv[1]).toBeNull(); expect(validateSave(s)).toBeNull();
  }
});

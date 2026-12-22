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

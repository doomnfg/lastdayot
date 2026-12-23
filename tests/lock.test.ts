import { expect, test } from 'vitest';
import { LOCKED, matches, moveSlot, newStack, quickMove, sortBag } from '../shared/inventory.ts';
import type { Slot } from '../shared/inventory.ts';
import { newSave, validateSave } from '../shared/save.ts';

test('鎖定的物品不能放進箱子，也不能與箱內物品交換', () => {
  const s = newSave(), box: Slot[] = [newStack('stone', 5), null]; s.inv[0]!.k = 1;
  expect(quickMove(s.inv, 0, box)).toBe(false);
  expect(moveSlot(s, box, { c: 'inv', i: 0 }, { c: 'box', i: 1 })).toBe(LOCKED);
  expect(moveSlot(s, box, { c: 'box', i: 0 }, { c: 'inv', i: 0 })).toBe(LOCKED);
  expect(moveSlot(s, box, { c: 'inv', i: 0 }, { c: 'inv', i: 9 })).toBeNull(); expect(s.inv[9]).toMatchObject({ id: 'water', k: 1 });
  expect(validateSave(s)).toBeNull(); (s.inv[9] as { k: number }).k = 2; expect(validateSave(s)).toBe('inv 錯誤');
});
test('從箱子取回同類可併入鎖定的那一疊；換容器後不再鎖定', () => {
  const s = newSave(); s.inv[0]!.k = 1; const box: Slot[] = [newStack('water', 3)];
  expect(quickMove(box, 0, s.inv)).toBe(true); expect(s.inv[0]).toMatchObject({ n: 5, k: 1 });
  const bag: Slot[] = [{ ...newStack('spear'), k: 1 }], out: Slot[] = [null]; delete bag[0]!.k; quickMove(bag, 0, out); expect(out[0]!.k).toBeUndefined();
});
test('整理背包保留快捷欄與鎖定的位置，數量不變', () => {
  const inv: Slot[] = Array(15).fill(null); inv[2] = newStack('stone', 3); inv[8] = { ...newStack('wood', 4), k: 1 }; inv[10] = newStack('wood', 5); inv[12] = newStack('wood', 6); inv[14] = newStack('spear');
  sortBag(inv); expect(inv[2]).toMatchObject({ id: 'stone' }); expect(inv[8]).toMatchObject({ id: 'wood', n: 4, k: 1 }); expect(inv[6]).toMatchObject({ id: 'spear' }); expect(inv[7]).toMatchObject({ id: 'wood', n: 11 }); expect(inv.filter(Boolean)).toHaveLength(4);
});
test('搜尋比對名稱、種類與詞綴', () => {
  const bow = { ...newStack('bow'), a: ['leech'] };
  expect(matches(bow, '獵弓')).toBe(true); expect(matches(bow, '吸血')).toBe(true); expect(matches(bow, ' 武器 ')).toBe(true); expect(matches(bow, '木')).toBe(false);
  expect(matches(bow, '', '武器')).toBe(true); expect(matches(bow, '', '補給')).toBe(false); expect(matches(newStack('ammo_9mm'), '9MM')).toBe(true);
});

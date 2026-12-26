import { expect, test } from 'vitest';
import { addItem, count } from '../shared/inventory.ts';
import * as L from '../shared/look.ts';
import { newSave, validateSave } from '../shared/save.ts';
test('染色收金幣，便服免費，可恢復原色', () => {
  const s = newSave(); s.inv.fill(null); expect(L.dye(s, 'head', 3)).toMatch('金幣不足'); expect(L.dye(s, 'hair', 11)).toBeNull();
  addItem(s.inv, 'token', 12); expect(L.dye(s, 'head', 3)).toBeNull(); expect(L.dye(s, 'head', 3)).toBeNull(); expect(count(s.inv, 'token')).toBe(7); expect(L.dye(s, 'head', 99)).toMatch('沒有');
  s.equip[0] = { id: 'helmet', n: 1, d: 9 }; expect(L.outfitOf(s)).toEqual({ wear: { head: 'helmet' }, color: { head: L.COLORS[3][1], hair: L.COLORS[11][1] }, face: {} });
  s.look!.bare = true; expect(L.outfitOf(s).wear.head).toBeUndefined(); expect(validateSave(s)).toBeNull();
  L.dye(s, 'head', null); expect(s.look!.dye.head).toBeUndefined(); s.look!.dye.bag = 50; expect(validateSave(s)).toBe('外觀錯誤');
});

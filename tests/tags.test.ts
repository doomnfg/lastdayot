import { expect, it } from 'vitest';
import { addItem, count, newStack } from '../shared/inventory.ts';
import type { Slot } from '../shared/inventory.ts';
import { ITEMS } from '../shared/items.ts';
import type { BuildType } from '../shared/recipes.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';
import { putStores } from '../shared/stock.ts';
import { boxesFor, cleanTag, dealOut, KINDS, setTag, tagTitle } from '../shared/tags.ts';

const make = () => {
  const s = newSave(); s.inv.fill(null);
  const add = (t: BuildType, x: number, n: number): Building => { const b: Building = { id: s.nextId++, t, x, z: 0, dir: 0, tier: 0, hp: 100, box: Array<Slot>(n).fill(null) }; s.builds.push(b); return b; };
  return { s, plain: add('chest', 0, 20), mats: add('chest', 2, 20), food: add('cabinet', 4, 30) };
};
it('每種物品都有對應的種類', () => { for (const d of Object.values(ITEMS)) expect(Object.hasOwn(KINDS, d.cat)).toBe(true); });
it('分送：依種類放、快捷欄與鎖定的不動、沒有對應的留在背包', () => {
  const { s, plain, mats, food } = make(); setTag(mats, ' 建材 ', ['材料']); setTag(food, '', ['食物', '醫療']); expect(tagTitle(mats)).toBe('建材'); expect(tagTitle(food)).toBe('醫療・食物');
  s.inv[0] = newStack('wood', 9); s.inv[6] = newStack('wood', 30); s.inv[7] = newStack('stone', 5); s.inv[8] = { ...newStack('stone', 7), k: 1 }; s.inv[9] = newStack('canned', 3); s.inv[10] = newStack('bandage', 2); s.inv[11] = newStack('token', 8); s.inv[12] = newStack('ammo_9mm', 20); addItem(plain.box!, 'ammo_9mm', 1);
  const r = dealOut(s); expect(r).toMatchObject({ moved: 60, full: 0 }); expect(count(mats.box!, 'wood')).toBe(30); expect(count(mats.box!, 'stone')).toBe(5); expect(count(food.box!, 'canned')).toBe(3); expect(count(food.box!, 'bandage')).toBe(2); expect(count(plain.box!, 'ammo_9mm')).toBe(21);
  expect(s.inv.filter(Boolean).map((x) => x!.id)).toEqual(['wood', 'stone', 'token']); expect(validateSave(s)).toBeNull(); expect(dealOut(s).moved).toBe(0);
});
it('箱子滿了就換下一個，全滿時不會弄丟物品', () => {
  const { s, plain, mats } = make(); setTag(mats, '', ['材料']); setTag(plain, '', ['材料']); mats.box!.fill(newStack('scrap', 50)); mats.box!.length = 20; plain.box = [null, ...Array.from({ length: 19 }, () => newStack('cloth', 50))];
  s.inv[6] = newStack('wood', 50); s.inv[7] = newStack('wood', 20); const r = dealOut(s); expect(r).toMatchObject({ moved: 50, full: 20 }); expect(count(s.inv, 'wood') + count(plain.box, 'wood')).toBe(70); expect(boxesFor(s, 'wood')[0]).toBe(plain);
});
it('裝備的耐久與詞綴跟著走；機器人的作物優先放指定的箱子', () => {
  const { s, plain, food } = make(); setTag(plain, '', ['武器']); setTag(food, '', ['食物']); s.inv[6] = { ...newStack('rifle'), d: 12, a: ['crit'] }; dealOut(s); expect(plain.box![0]).toEqual({ ...newStack('rifle'), d: 12, a: ['crit'] });
  putStores(s, 'carrot', 4); expect(count(food.box!, 'carrot')).toBe(4);
});
it('標籤的驗證與清除', () => {
  const { s, plain } = make(); expect(cleanTag('<b>"糧倉"</b>一二三四五六七')).toHaveLength(8); setTag(plain, '糧倉', []); expect(validateSave(s)).toBeNull(); setTag(plain, ' ', []); expect(plain.tag).toBeUndefined();
  for (const tag of [{ name: '<i>' }, { name: '' }, { take: ['鬼'] }, { take: [] }, { take: ['材料', '材料'] }, 'x']) { (plain as { tag: unknown }).tag = tag; expect(validateSave(s)).toBe('儲物箱標籤錯誤'); }
});

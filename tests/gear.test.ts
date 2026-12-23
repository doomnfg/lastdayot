import { ITEMS, item } from '../shared/items.ts';
import type { ItemId } from '../shared/items.ts';
import { expect, test } from 'vitest';
import { AFFIX_IDS, rollAffix, validAffix } from '../shared/affix.ts';
import { hordeType } from '../shared/events.ts';
import { gearName } from '../shared/forge.ts';
import { addItem, newStack, sortSlots, validSlot } from '../shared/inventory.ts';
import { weaponOf } from '../shared/mods.ts';
import { healOf, hurtPlayer, tickNeeds, useItem } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { SETS, setBonus } from '../shared/sets.ts';
import { rng, rollLoot } from '../shared/worldgen.ts';

const dress = (key: string, n = 4) => { const e = newSave().equip; SETS[key].parts.slice(0, n).forEach((id, i) => { e[[0, 1, 4, 2][i]] = newStack(id); }); return e; };

test('詞綴：數量、適用武器與存檔驗證', () => {
  const R = rng(5);
  for (let i = 0; i < 300; i++) { const a = rollAffix('rifle', R), b = rollAffix('machete', R); expect(validAffix('rifle', a)).toBe(true); expect(b).not.toContain('thrift'); expect(validAffix('machete', b)).toBe(true); }
  expect(validAffix('machete', ['thrift'])).toBe(false); expect(validAffix('wood', ['leech'])).toBe(false); expect(validAffix('rifle', [])).toBe(false); expect(validAffix('rifle', ['leech', 'leech'])).toBe(false);
  expect(validSlot({ ...newStack('rifle'), a: ['leech', 'burn'] })).toBe(true); expect(validSlot({ ...newStack('rifle'), a: ['nope'] })).toBe(false);
  expect(weaponOf({ id: 'machete', a: ['sharp'] })!.dmg).toBeCloseTo(36); expect(weaponOf({ id: 'machete', a: ['swift'] })!.cd).toBeCloseTo(0.4675); expect(gearName({ id: 'machete', u: 2, a: ['leech', 'crit'] })).toBe('吸血致命・開山刀 +2');
  expect(AFFIX_IDS).toHaveLength(10);
});
test('箱子會開出稀有武器，整理後詞綴保留', () => {
  let rare = 0, all = 0;
  for (let i = 0; i < 2000; i++) for (const x of rollLoot('military', i)) if (x && ITEMS[x.id as 'rifle'].cat === '武器') { all++; if (x.a) rare++; expect(validSlot(x)).toBe(true); }
  expect(rare / all).toBeGreaterThan(0.5); expect(rare / all).toBeLessThan(0.7);
  const s = newSave(); s.inv[7] = { ...newStack('pistol'), a: ['burn'] }; sortSlots(s.inv); expect(s.inv.find((x) => x?.id === 'pistol')?.a).toEqual(['burn']);
});
test('套裝：2 件與 4 件效果', () => {
  for (const d of Object.values(SETS)) for (const id of d.parts) expect(Object.hasOwn(ITEMS, id)).toBe(true);
  expect(setBonus(dress('medic', 1)).heal).toBe(0); expect(setBonus(dress('medic', 2)).heal).toBe(0.5); expect(setBonus(dress('medic')).heal).toBe(1); expect(setBonus(dress('riot')).guard).toBeCloseTo(0.15);
  const s = newSave(); s.equip = dress('medic'); s.player.level = 30; s.player.hp = 10; addItem(s.inv, 'medkit', 1); addItem(s.inv, 'cooked_meat', 1);
  expect(healOf(s, 'medkit')).toBe(140); expect(healOf(s, 'cooked_meat')).toBe(8);
  expect(useItem(s, s.inv.findIndex((x) => x?.id === 'medkit'))).toBeNull(); expect(s.player.hp).toBe(150);
  const a = newSave(), b = newSave(); b.equip = dress('scav'); tickNeeds(a, 60); tickNeeds(b, 60); expect(85 - b.player.food).toBeCloseTo((85 - a.player.food) * 0.8);
  const r = newSave(); r.equip = dress('riot'); r.equip[4] = null; const q = newSave(); q.equip = r.equip.map((x) => x && { ...x }); q.equip[0] = null; expect(hurtPlayer(r, 100, 1)).toBeLessThan(hurtPlayer(q, 100, 1));
  expect(validateSave(s)).toBeNull();
});
test('特殊喪屍在後面幾次屍潮才出現', () => {
  const kinds = (n: number) => new Set(Array.from({ length: 1000 }, (_, i) => hordeType(n, 2, i / 1000)));
  expect(kinds(0).has('screamer')).toBe(false); expect(kinds(1).has('screamer')).toBe(true); expect(kinds(1).has('breaker')).toBe(false); expect(kinds(3)).toEqual(new Set(['walker', 'runner', 'bloater', 'screamer', 'breaker', 'stalker']));
});
test('每雙鞋都會提升移動速度，跑鞋最快', () => {
  const shoes = (Object.keys(ITEMS) as ItemId[]).map(item).filter((d) => d.equip === 'feet');
  for (const d of shoes) expect(d.speed, d.name).toBeGreaterThan(0);
  expect(Math.max(...shoes.map((d) => d.speed!))).toBe(item('sneakers').speed);
});

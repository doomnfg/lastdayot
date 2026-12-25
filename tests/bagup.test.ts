import { expect, test } from 'vitest';
import { BAG_UP, bagSlots, upgradeBag } from '../shared/bagup.ts';
import { BAG_MAX, canUpgrade } from '../shared/forge.ts';
import { addItem, capacity, count, moveSlot, newStack } from '../shared/inventory.ts';
import { recipeById } from '../shared/recipes.ts';
import { craft, craftRoom, die } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';

const rich = (id: string) => { const s = newSave(); s.player.level = 20; s.equip[3] = newStack(id); s.inv = Array(capacity(s)).fill(null); s.builds.push({ id: 90, t: 'chest', x: 0, z: 0, dir: 0, tier: 0, hp: 100, box: Array(20).fill(null) }); for (const x of BAG_UP) for (const [k, n] of Object.entries(x.cost)) addItem(s.builds[0].box!, k, n); return s; };
test('異次元背包裝備後共 60 格；線上還沒更新的舊存檔 45 格仍可存，讀取後補滿', () => {
  const s = newSave(); s.equip[3] = newStack('dimension_bag'); s.inv = Array(45).fill(null); s.inv[44] = newStack('wood', 999);
  expect(validateSave(s)).toBeNull(); upgradeSave(s); expect(s.inv).toHaveLength(60); expect(s.inv[44]!.n).toBe(999); expect(validateSave(s)).toBeNull();
  s.inv.length = 50; expect(validateSave(s)).toMatch('inv');
});
test('背包強化：每級多 5 格、扣材料、有等級限制與上限', () => {
  expect(BAG_UP).toHaveLength(BAG_MAX);
  for (const [id, base] of [['small_bag', 25], ['tactical_bag', 45], ['dimension_bag', 60]] as const) {
    const s = rich(id), bag = s.equip[3]!;
    s.player.level = 1; expect(upgradeBag(s, bag)).toMatch('需要等級 5'); s.player.level = 20;
    for (let i = 1; i <= BAG_MAX; i++) { expect(upgradeBag(s, bag)).toBeNull(); expect(s.inv).toHaveLength(base + i * 5); expect(validateSave(s)).toBeNull(); }
    expect(s.builds[0].box!.every((x) => !x)).toBe(true); expect(upgradeBag(s, bag)).toBe('已達最高強化'); expect(bagSlots(bag)).toBe(base + 10);
    bag.u = 6; expect(validateSave(s)).not.toBeNull(); bag.u = 5; die(s); expect(s.inv).toHaveLength(15); expect(validateSave(s)).toBeNull();
  }
  const s = rich('small_bag'); s.builds[0].box!.fill(null); expect(upgradeBag(s, s.equip[3])).toBe('材料不足'); expect(s.equip[3]!.u).toBeUndefined(); expect(upgradeBag(s, newStack('helmet'))).toBe('這不是背包'); expect(canUpgrade('small_bag')).toBe(false);
});
test('裝滿強化過的背包後不能脫下，物品不會遺失', () => {
  const s = rich('small_bag'); s.equip[3]!.u = 2; s.inv = Array(35).fill(null); addItem(s.inv, 'stone', 50 * 34);
  expect(moveSlot(s, null, { c: 'equip', i: 3 }, { c: 'inv', i: 34 })).toMatch('背包太滿'); expect(count(s.inv, 'stone')).toBe(1700); expect(validateSave(s)).toBeNull();
});
test('用強化過的戰術背包製作異次元背包會保留等級', () => {
  const s = rich('huge_bag'), r = recipeById.get('workbench:dimension_bag')!, box = s.builds[0].box!; box.fill(null); for (const [k, n] of Object.entries(r.cost)) if (k !== 'tactical_bag') addItem(box, k, n);
  s.inv[0] = { id: 'tactical_bag', n: 1, u: 3 }; expect(craft(s, r, 1)).toBeNull(); const got = s.inv.find((x) => x?.id === 'dimension_bag')!; expect(got.u).toBe(3); expect(count(s.inv, 'tactical_bag')).toBe(0); expect(validateSave(s)).toBeNull();
});
test('身上穿的戰術背包可直接做成異次元背包；有備用的先用備用的', () => {
  const r = recipeById.get('workbench:dimension_bag')!, ready = () => { const s = rich('tactical_bag'), box = s.builds[0].box!; box.fill(null); for (const [k, n] of Object.entries(r.cost)) if (k !== 'tactical_bag') addItem(box, k, n); s.equip[3]!.u = 1; return s; };
  const s = ready(); expect(craftRoom(s, [], r)).toBe(1); expect(craft(s, r, 1)).toBeNull();
  expect(s.equip[3]).toMatchObject({ id: 'dimension_bag', u: 1 }); expect(s.inv).toHaveLength(capacity(s)); expect(count(s.builds[0].box!, 'token')).toBe(0); expect(validateSave(s)).toBeNull();
  expect(craftRoom(s, [], r)).toBe(0);
  const t = ready(); t.inv[0] = { id: 'tactical_bag', n: 1, u: 2 }; expect(craft(t, r, 1)).toBeNull(); expect(t.equip[3]).toMatchObject({ id: 'tactical_bag', u: 1 }); expect(t.inv.find((x) => x?.id === 'dimension_bag')?.u).toBe(2);
  const n = ready(); n.builds[0].box!.fill(null); expect(craft(n, r, 1)).toBe('材料不足'); expect(n.equip[3]?.id).toBe('tactical_bag');
});

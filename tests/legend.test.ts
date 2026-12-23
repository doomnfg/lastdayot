import { expect, test } from 'vitest';
import { newStack } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { LEGEND_ITEMS, LEGENDS } from '../shared/legend.ts';
import { gotoFloor } from '../shared/maze.ts';
import { modsFor, weaponOf } from '../shared/mods.ts';
import { RECIPES } from '../shared/recipes.ts';
import { newSave } from '../shared/save.ts';
import { ENEMIES } from '../shared/zones.ts';

test('六把傳說武器效果各不相同，都要圖紙碎片，比原型更強', () => {
  expect(new Set(LEGEND_ITEMS.map((id) => item(id).weapon!.legend)).size).toBe(Object.keys(LEGENDS).filter((k) => k !== 'plasma' && k !== 'arcane').length);
  for (const id of LEGEND_ITEMS) {
    const r = RECIPES.find((x) => x.out === id)!; expect(r.cost.blueprint).toBeGreaterThanOrEqual(8); expect(r.lv).toBeGreaterThanOrEqual(12); expect(modsFor(id).length).toBeGreaterThan(0);
    const base = Object.keys(r.cost).find((k) => item(k).weapon); if (base) expect(item(id).weapon!.dmg).toBeGreaterThan(item(base).weapon!.dmg);
    expect(weaponOf({ ...newStack(id), u: 3 })!.legend).toBe(item(id).weapon!.legend);
  }
});
test('首領必掉碎片；迷宮第 9 層起的傳送門才給', () => {
  for (const t of ['boss', 'titan'] as const) expect(ENEMIES[t].drops.find((d) => d[0] === 'blueprint')![3]).toBe(1);
  const s = newSave(), n = (d: number) => gotoFloor(s, d)!.items.find((x) => x[0] === 'blueprint')?.[1] ?? 0; expect([n(3), n(6), n(9), n(12), n(60)]).toEqual([0, 0, 1, 2, 5]);
});

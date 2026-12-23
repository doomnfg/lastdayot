import { describe, expect, it } from 'vitest';
import { newStack } from '../shared/inventory.ts';
import type { Slot } from '../shared/inventory.ts';
import { item, ITEMS } from '../shared/items.ts';
import { RECIPES } from '../shared/recipes.ts';
import { recycle, yields } from '../shared/recycle.ts';
import { newSave } from '../shared/save.ts';

describe('物品分解機', () => {
  it('退回一半材料，耐久越低越少，配件原樣退回', () => {
    expect(yields(newStack('iron_hatchet'))).toEqual([['iron_bar', 2], ['plank', 1]]);
    expect(yields({ id: 'iron_sword', n: 1, d: 0 })).toEqual([['iron_bar', 1]]);
    expect(yields({ ...newStack('machete'), m: ['whetstone'] })).toContainEqual(['whetstone', 1]);
    expect(yields(newStack('steel_hatchet'))).toContainEqual(['iron_bar', 7]); // 內含的鐵斧也拆成材料
  });
  it('食物與原料不能分解；沒有配方的裝備也能分解', () => {
    for (const id of ['cooked_meat', 'stew', 'carrot', 'wood', 'iron_bar', 'charcoal', 'token']) expect(yields(newStack(id, 20)), id).toBeNull();
    expect(yields(newStack('santa_hat'))!.length).toBeGreaterThan(0);
  });
  it('任何配方都不能靠「製作再分解」賺材料，拆成小堆也一樣', () => {
    for (const r of RECIPES) for (const n of [1, r.n]) {
      const got = yields(newStack(r.out, n)); if (!got || r.out === 'medkit') continue;
      for (const [id, k] of got) if (r.cost[id as keyof typeof r.cost]) expect(k * r.n / n, `${r.id} ${id}`).toBeLessThanOrEqual(r.cost[id as keyof typeof r.cost]!);
    }
    for (const id of Object.keys(ITEMS)) if (item(id).stack > 1) expect((yields(newStack(id, 1)) ?? []).length === 0 || RECIPES.find((r) => r.out === id)!.n === 1, id).toBe(true);
  });
  it('材料放不下時完全不動；不能分解的留在機器裡', () => {
    const s = newSave(), box: Slot[] = [newStack('iron_hatchet'), newStack('wood', 5), null, null, null, null];
    s.inv.fill(newStack('machete')); const was = structuredClone([s, box]);
    expect(recycle(s, box)).toBe('背包與儲物箱放不下分解後的材料'); expect([s, box]).toEqual(was);
    s.inv.fill(null); expect(recycle(s, box)).toEqual([['iron_bar', 2], ['plank', 1]]); expect(box[0]).toBeNull(); expect(box[1]?.id).toBe('wood');
    expect(recycle(s, box)).toBe('裡面的東西不能分解，或數量太少'); expect(recycle(s, Array(6).fill(null))).toBe('請先放入要分解的物品');
  });
});

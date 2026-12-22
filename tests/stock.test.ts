import { expect, it } from 'vitest';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { recipeById } from '../shared/recipes.ts';
import { craft, placeBuild, startJob } from '../shared/rules.ts';
import type { Building } from '../shared/save.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { stock } from '../shared/stock.ts';
import { boxGone, enterZone, generate, openBox, salvage } from '../shared/worldgen.ts';
import { SALVAGE } from '../shared/zones.ts';

const home = () => {
  const s = newSave(); s.player.level = 9; s.inv.fill(null); addItem(s.inv, 'wood', 24);
  const a = placeBuild(s, 'chest', 0, 0, 0) as Building, b = placeBuild(s, 'chest', 2, 0, 0) as Building;
  return { s, a: a.box!, b: b.box! };
};
const hatchet = recipeById.get('hand:hatchet')!; // 原木 3、石塊 3
it('在家合計背包與所有箱子，優先扣背包；離家不能動用', () => {
  const { s, a, b } = home(); addItem(s.inv, 'wood', 1); addItem(a, 'wood', 1); addItem(b, 'wood', 5); addItem(b, 'stone', 3);
  expect(stock(s, 'wood')).toBe(7);
  s.player.zone = 'forest'; expect(craft(s, hatchet)).toBe('材料不足');
  s.player.zone = 'home'; expect(craft(s, hatchet)).toBeNull();
  expect([count(s.inv, 'wood'), count(a, 'wood'), count(b, 'wood'), count(b, 'stone'), count(s.inv, 'hatchet')]).toEqual([0, 0, 4, 0, 1]);
  expect(validateSave(s)).toBeNull();
});
it('材料不足或背包已滿時，箱子內容完全不變', () => {
  const { s, a, b } = home(); addItem(a, 'wood', 2); addItem(b, 'stone', 3); const was = structuredClone([a, b]);
  expect(craft(s, hatchet)).toBe('材料不足'); expect([a, b]).toEqual(was);
  addItem(a, 'wood', 1); const full = structuredClone([a, b]); s.inv.fill(newStack('cloth', 20)).forEach((_, i) => { s.inv[i] = newStack('cloth', 20); });
  expect(craft(s, hatchet)).toBe('背包已滿'); expect([a, b]).toEqual(full); expect(s.builds[0].box).toBe(a);
});
it('建造與設施也會使用箱子材料', () => {
  const { s, a } = home(); addItem(a, 'wood', 60); addItem(a, 'stone', 40); addItem(a, 'raw_meat', 2);
  const k = placeBuild(s, 'kitchen', 4, 0, 0); if (typeof k === 'string') throw new Error(k);
  expect(startJob(s, k, recipeById.get('kitchen:cooked_meat')!)).toBeNull(); expect(count(a, 'raw_meat')).toBe(0);
});
it('只有開過且全空的箱子能拆，且只能拆一次', () => {
  const s = newSave(), st = enterZone(s, 'gas', 7);
  for (const b of generate('gas', 7).boxes) {
    expect(salvage(st, b)).toBe('請先打開看看');
    openBox(st, b); expect(salvage(st, b)).toBe('請先清空裡面的東西');
    openBox(st, b).fill(null); const out = salvage(st, b);
    if (typeof out === 'string') throw new Error(out);
    expect(out.map((x) => x.id)).toEqual(SALVAGE[b.t].map((x) => x[0])); expect(out.every((x) => x.n > 0)).toBe(true);
    expect(salvage(st, b)).toBe('已經拆掉了');
  }
  expect(validateSave(s)).toBeNull();
  s.time += 1441; expect(boxGone(enterZone(s, 'gas', 8), 's0')).toBe(false);
});
it('避難所拆掉的箱子不會隨資源重生，不能每天重複拆', () => {
  const s = newSave(), st = enterZone(s, 'home', 3), b = generate('home', 3).boxes[0];
  openBox(st, b).fill(null); salvage(st, b); st.gone.push('tree0'); s.time += 1441;
  const next = enterZone(s, 'home', 9); expect(boxGone(next, b.id)).toBe(true); expect(next.gone).toHaveLength(1);
});

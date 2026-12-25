import { expect, test } from 'vitest';
import { wants } from '../shared/gather.ts';
import { item } from '../shared/items.ts';
import { worth } from '../shared/market.ts';
import { MEALS } from '../shared/meal.ts';
import { afterPick, isFruitTree, ORCHARD, pickedId, treeOf, TREES, zonesWith } from '../shared/orchard.ts';
import { RECIPES } from '../shared/recipes.ts';
import { arrival, generate } from '../shared/worldgen.ts';
import { NODES, ZONES } from '../shared/zones.ts';
import type { FruitTree, ZoneId } from '../shared/zones.ts';

const KINDS = Object.keys(TREES) as FruitTree[];
test('每種果樹都長在某張地圖；棵數足夠，不擋路也不重疊', () => {
  for (const t of KINDS) expect(zonesWith(t).length, t).toBeGreaterThan(0);
  for (const z of Object.keys(ORCHARD) as ZoneId[]) for (let seed = 1; seed <= 25; seed++) {
    const w = generate(z, seed), trees = w.nodes.filter((n) => isFruitTree(n.t)), want = ORCHARD[z]!.reduce((a, [, n]) => a + n, 0); expect(trees.length, `${z} ${seed}`).toBeGreaterThanOrEqual(Math.ceil(want * 0.8));
    const s = arrival(z);
    for (const n of trees) {
      expect(Math.max(Math.abs(n.x), Math.abs(n.z))).toBeLessThan(ZONES[z].half - 2); expect(Math.hypot(n.x - s.x, n.z - s.z)).toBeGreaterThan(6);
      for (const o of [...w.nodes, ...w.boxes]) if (o !== n) expect(Math.hypot(o.x - n.x, o.z - n.z), `${z} ${n.id} ${o.id}`).toBeGreaterThan(1.3);
      for (const q of w.walls) expect(Math.abs(q.x - n.x) > q.w / 2 + 0.6 || Math.abs(q.z - n.z) > q.d / 2 + 0.6).toBe(true);
      for (const e of w.enemies) expect(Math.hypot(e.x - n.x, e.z - n.z)).toBeGreaterThan(1.5);
    }
  }
});
test('摘完留下可以砍的樹，砍掉才消失；其他資源照舊', () => {
  const w = generate('forest', 7), n = w.nodes.find((o) => o.t === 'apple_tree')!, tree = w.nodes.find((o) => o.t === 'tree')!;
  const a = afterPick(w.nodes, new Set([n.id, tree.id])); expect(a.some((o) => o.id === tree.id || o.id === n.id)).toBe(false); expect(a.find((o) => o.id === pickedId(n.id))).toMatchObject({ t: 'bare', x: n.x, z: n.z });
  expect(treeOf(pickedId(n.id))).toBe('apple_tree'); expect(treeOf(pickedId('cherry_tree12'))).toBe('cherry_tree');
  expect(afterPick(w.nodes, new Set([n.id, pickedId(n.id)])).some((o) => o.x === n.x && o.z === n.z)).toBe(false); expect(NODES.apple_tree.tool).toBeUndefined(); expect(NODES.bare.tool).toBe('axe');
});
test('水果都能吃、有參考價，也都做得成料理；採集指定素材包含果樹', () => {
  for (const t of KINDS) {
    const id = TREES[t].drops[0][0], uses = RECIPES.filter((r) => Object.hasOwn(r.cost, id)); expect(item(id).use?.food).toBeGreaterThan(0); expect(worth(id)).toBeGreaterThan(0); expect(uses.length, id).toBeGreaterThan(0); for (const r of uses) { expect(MEALS[r.out], r.out).toBeDefined(); expect(worth(r.out)).toBeGreaterThan(0); }
    expect(wants(['food'], t)).toBe(true); expect(wants(['wood'], t)).toBe(false);
  }
  expect(wants(['wood'], 'bare')).toBe(true);
});

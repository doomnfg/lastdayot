import { expect, test } from 'vitest';
import { newStack } from '../shared/inventory.ts';
import { LEFT, RIGHT } from '../shared/items.ts';
import { saveSet, wearSet } from '../shared/loadout.ts';
import { paint, reachOf } from '../shared/paint.ts';
import { buildHp, damaged, repairAll } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';
import type { BuildType } from '../shared/recipes.ts';
let id = 900;
const b = (t: BuildType, x: number, z: number, dir: 0 | 1 = 0): Building => ({ id: id++, t, x, z, dir, tier: 0, hp: 1 });
test('裝備組：換上最相符的裝備，換下的放回原格；背包不受影響', () => {
  const s = newSave(); s.inv.fill(null); s.equip.fill(null); s.equip[3] = newStack('small_bag'); s.inv = Array(20).fill(null);
  s.equip[RIGHT] = { ...newStack('iron_sword'), u: 2 }; s.equip[LEFT] = newStack('torch'); saveSet(s, 1); expect(s.sets![1]![3]).toBeNull();
  s.inv[4] = newStack('iron_sword'); s.inv[5] = s.equip[RIGHT]; s.equip[RIGHT] = newStack('iron_hatchet'); s.inv[6] = s.equip[LEFT]; s.equip[LEFT] = null;
  expect(wearSet(s, 1)).toEqual({ n: 2, lack: [], full: false }); expect(s.equip[RIGHT]!.u).toBe(2); expect(s.inv[5]!.id).toBe('iron_hatchet'); expect(s.equip[3]!.id).toBe('small_bag'); expect(wearSet(s, 1)!.n).toBe(0); expect(validateSave(s)).toBeNull();
  s.equip[LEFT] = null; expect(wearSet(s, 1)!.lack).toEqual(['torch']); expect(wearSet(s, 0)).toBeNull();
  saveSet(s, 0); s.inv.fill(newStack('wood', 1)); s.equip[LEFT] = newStack('torch'); expect(wearSet(s, 0)!.full).toBe(true); expect(s.equip[LEFT]).not.toBeNull();
  s.sets![0]![0] = { id: 'iron_sword' }; expect(validateSave(s)).toMatch('預設組');
});
test('裝備組：在避難所會從箱子拿，鎖定的裝備不放進箱子', () => {
  const s = newSave(); s.player.zone = 'home'; s.inv.fill(null); s.equip.fill(null); const c = { ...b('chest', 0, 0), box: Array(20).fill(null) }; s.builds.push(c);
  s.equip[RIGHT] = newStack('iron_sword'); saveSet(s, 0); c.box[2] = s.equip[RIGHT]; s.equip[RIGHT] = { ...newStack('spear'), k: 1 };
  expect(wearSet(s, 0)!.n).toBe(1); expect(c.box[2]).toBeNull(); expect(s.inv[0]!.id).toBe('spear');
  s.player.zone = 'forest'; c.box[2] = s.equip[RIGHT]; s.equip[RIGHT] = null; expect(wearSet(s, 0)!.lack).toEqual(['iron_sword']);
});
test('批次上色：整排只換同一直線相連的牆，地板換相連的整片', () => {
  const row = [b('wall', 0, 0), b('wall', 1, 0), b('door', 2, 0), b('wall', 3, 0)], other = [b('wall', 5, 0), b('wall', 0, 0, 1), b('wall', 0, 1)], floor = [b('floor', 0, 0), b('floor', 0, 1), b('floor', 4, 4)], all = [...row, ...other, ...floor];
  expect(reachOf(all, row[0], 'one')).toEqual([row[0]]); expect(new Set(reachOf(all, row[0], 'row'))).toEqual(new Set([row[0], row[1], row[3]])); expect(reachOf(all, row[0], 'all')).toHaveLength(6); expect(reachOf(all, floor[0], 'row')).toHaveLength(2);
  for (const x of reachOf(all, row[0], 'row')) expect(paint(x, 2)).toBeNull(); expect(row[2].c).toBeUndefined(); expect(row[3].c).toBe(2);
});
test('一鍵修補：材料不足時先修最嚴重的', () => {
  const s = newSave(); s.player.zone = 'home'; s.inv.fill(null); s.inv[0] = newStack('wood', 4); const list = [b('wall', 0, 0), b('wall', 1, 0), b('wall', 2, 0)]; list[1].hp = 20; s.builds = list;
  const r = repairAll(s); expect(r.fixed).toEqual([list[0], list[2]]); expect(r.left).toBe(1); expect(damaged(s)).toEqual([list[1]]); expect(list[0].hp).toBe(buildHp(list[0])); expect(s.inv[0]).toBeNull();
});

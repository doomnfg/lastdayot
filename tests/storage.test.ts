import { putStores, stock, stores } from '../shared/stock.ts';
import { expect, it } from 'vitest';
import { addItem, count, moveSlot, newStack, quickMove, sortSlots, splitStacks } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { BUILDS, RECIPES } from '../shared/recipes.ts';
import { advanceJob, collectJob, craft, demolish, nextStorage, placeBuild, startJob, storageMul, stowJob, upgradeStorage } from '../shared/rules.ts';
import type { Building } from '../shared/save.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';

const setup = (t: 'chest' | 'cabinet' | 'rift' = 'chest') => {
  const s = newSave(); s.player.level = 15; s.inv.fill(null);
  for (const [id, n] of Object.entries(BUILDS[t].cost)) addItem(s.inv, id, n);
  const b = placeBuild(s, t, 0, 0, 0) as Building; s.inv.fill(null);
  return { s, b, box: b.box! };
};
const max = (s: ReturnType<typeof newSave>, b: Building) => { for (let up = nextStorage(b); up; up = nextStorage(b)) { for (const [id, n] of Object.entries(up.cost)) addItem(s.inv, id, n); expect(upgradeStorage(s, b)).toBeNull(); } };
it('升級增加格數與堆疊倍率，原有物品保留，滿級後拒絕', () => {
  for (const t of ['chest', 'cabinet'] as const) {
    const { s, b, box } = setup(t); box[3] = newStack('cloth', 7);
    expect(upgradeStorage(s, b)).toBe('材料不足'); expect(b.lv).toBeUndefined();
    max(s, b); const top = BUILDS[t].storage!.at(-1)!;
    expect(b.box).toBe(box); expect(box).toHaveLength(top.slots); expect(storageMul(b)).toBe(3); expect(box[3]).toEqual({ id: 'cloth', n: 7 });
    expect(count(s.inv, 'plank') + count(s.inv, 'iron_bar')).toBe(0);
    expect(upgradeStorage(s, b)).toBe('已是最高等級'); expect(validateSave(s)).toBeNull();
  }
  const { s, b } = setup(); s.player.level = 1; expect(upgradeStorage(s, b)).toMatch('需要等級');
});
it('放大的堆疊只存在箱內，拿回背包自動拆開，總數不變', () => {
  const { s, b, box } = setup(); max(s, b); const cap = item('cloth').stack;
  for (let i = 0; i < 3; i++) { s.inv[0] = newStack('cloth', cap); expect(quickMove(s.inv, 0, box, 3)).toBe(true); }
  expect(box[0]!.n).toBe(cap * 3); expect(box[1]).toBeNull(); expect(validateSave(s)).toBeNull();
  expect(moveSlot(s, box, { c: 'box', i: 0 }, { c: 'inv', i: 4 }, undefined, 3)).toBeNull();
  expect([s.inv[4]!.n, box[0]!.n]).toEqual([cap, cap * 2]);
  s.inv[5] = newStack('wood', 1);
  expect(moveSlot(s, box, { c: 'box', i: 0 }, { c: 'inv', i: 5 }, undefined, 3)).toMatch('無法交換');
  expect(moveSlot(s, box, { c: 'inv', i: 5 }, { c: 'box', i: 0 }, undefined, 3)).toMatch('無法交換');
  expect(quickMove(box, 0, s.inv)).toBe(true); expect(count(s.inv, 'cloth')).toBe(cap * 3); expect(validateSave(s)).toBeNull();
});
it('武器不會疊加；超量堆疊放進一般箱子或背包的存檔會被拒絕', () => {
  const { s, b, box } = setup(); max(s, b);
  s.inv[0] = newStack('machete'); s.inv[1] = newStack('machete'); quickMove(s.inv, 0, box, 3); quickMove(s.inv, 1, box, 3);
  expect(box.filter(Boolean).map((x) => x!.n)).toEqual([1, 1]);
  const big = { id: 'cloth', n: item('cloth').stack * 3 };
  box[5] = { ...big }; expect(validateSave(s)).toBeNull();
  b.lv = 0; expect(validateSave(s)).toBe('儲物箱內容錯誤'); b.lv = 9; expect(validateSave(s)).toBe('儲物箱等級錯誤');
  b.lv = 2; box[5] = null; s.inv[2] = { ...big }; expect(validateSave(s)).toBe('inv 錯誤');
});
it('滿級箱子被毀時，掉落物拆成一般堆疊仍是合法存檔', () => {
  const { s, b, box } = setup('cabinet'); max(s, b); const n = item('cloth').stack * 3;
  box.forEach((_, i) => { box[i] = { id: 'cloth', n }; });
  const items = splitStacks(box); s.builds.length = 0;
  s.bags.push({ id: 99, zone: 'home', x: 0, z: 0, items, corpse: false });
  expect(count(items, 'cloth')).toBe(n * 50); expect(validateSave(s)).toBeNull();
});
it('拆除時退回一半的升級材料', () => {
  const { s, b } = setup(); max(s, b); s.inv.fill(null); expect(demolish(s, b)).toBeNull();
  expect([count(s.inv, 'plank'), count(s.inv, 'iron_bar'), count(s.inv, 'parts')]).toEqual([4, 3, 1]);
});
it('整理會合併同類、依種類排序，且數量、耐久與配件不變', () => {
  const { s, b, box } = setup(); max(s, b);
  const gun = { ...newStack('smg'), m: ['scope'] }, worn = { ...newStack('machete'), d: 5 };
  box[1] = newStack('wood', 18); box[4] = newStack('bandage', 2); box[7] = { ...worn }; box[9] = newStack('wood', 140); box[12] = { ...gun }; box[20] = newStack('machete'); box[39] = newStack('wood', 27);
  const size = box.length; sortSlots(box, 3);
  expect(box).toHaveLength(size); expect(count(box, 'wood')).toBe(185);
  const got = box.filter(Boolean); expect(box.slice(0, got.length)).toEqual(got);
  expect(got.slice(-3).map((x) => [x!.id, x!.n])).toEqual([['bandage', 2], ['wood', 150], ['wood', 35]]);
  expect(got).toContainEqual(gun); expect(got.filter((x) => x!.id === 'machete').map((x) => x!.d)).toEqual([item('machete').dur, 5]);
  expect(validateSave(s)).toBeNull(); const once = structuredClone(box); sortSlots(box, 3); expect(box).toEqual(once);
  const full = Array.from({ length: 4 }, () => newStack('machete')); sortSlots(full); expect(full.filter(Boolean)).toHaveLength(4);
});
it('工作台有 1 格：背包滿時成品放進去，可當材料，滿了才停止', () => {
  const s = newSave(), r = RECIPES.find((x) => x.id === 'workbench:plank')!; s.player.level = 9; s.inv.fill(null);
  addItem(s.inv, 'wood', 10); addItem(s.inv, 'stone', 4);
  const b = placeBuild(s, 'workbench', 0, 0, 0) as Building; expect(b.box).toEqual([null]);
  s.inv.forEach((_, i) => { s.inv[i] = newStack('machete'); }); s.inv[0] = newStack('wood', 20);
  expect(craft(s, r, 1)).toBeNull(); expect(b.box).toEqual([{ id: 'plank', n: 1 }]); expect(validateSave(s)).toBeNull();
  expect(stock(s, 'plank')).toBe(1); expect(stores(s)).toHaveLength(0); expect(demolish(s, b)).toBe('請先清空工作台的儲存格');
  b.box![0] = newStack('plank', item('plank').stack); const wood = count(s.inv, 'wood');
  expect(craft(s, r, 1)).toBe('背包已滿'); expect(count(s.inv, 'wood')).toBe(wood); expect(b.box![0]!.n).toBe(item('plank').stack);
  b.box![0] = null; s.player.zone = 'forest'; expect(craft(s, r, 1)).toBe('背包已滿'); expect(b.box).toEqual([null]);
});
it('舊存檔的工作台讀取時補上儲存格；超過 1 格會被拒絕', () => {
  const s = newSave(); s.builds.push({ id: 1, t: 'workbench', x: 0, z: 0, dir: 0, tier: 0, hp: 150 });
  expect(validateSave(s)).toBeNull(); expect(upgradeSave(s).builds[0].box).toEqual([null]); expect(validateSave(s)).toBeNull();
  s.builds[0].box = [null, null]; expect(validateSave(s)).toBe('儲物箱內容錯誤');
});
it('熔爐有 1 格：成品自動移入並可當材料，格子被占用時留在爐裡', () => {
  const s = newSave(), by = (id: string) => RECIPES.find((x) => x.id === id)!; s.player.level = 9; s.inv.fill(null);
  addItem(s.inv, 'stone', 20); for (const [id, n] of Object.entries(BUILDS.furnace.cost)) addItem(s.inv, id, n);
  const b = placeBuild(s, 'furnace', 0, 0, 0) as Building; s.inv.fill(null); expect(b.box).toEqual([null]);
  const run = () => { s.time += 5000; advanceJob(b, s.time); return stowJob(s, b); };
  addItem(s.inv, 'wood', 100); addItem(s.inv, 'iron_ore', 10);
  expect(startJob(s, b, by('furnace:iron_bar'), 3)).toBeNull(); expect(run()).toBe(3);
  expect(b.box).toEqual([{ id: 'iron_bar', n: 3 }]); expect(b.job).toBeUndefined(); expect(stock(s, 'iron_bar')).toBe(3); expect(s.stats.crafted.iron_bar).toBe(3); expect(stores(s)).toHaveLength(0);
  // 換別的配方不必先取出；格子裡是別種物品，成品留在爐裡
  expect(startJob(s, b, by('furnace:charcoal'), 25)).toBeNull(); expect(run()).toBe(0); expect(b.job).toMatchObject({ left: 0, out: 25 }); expect(demolish(s, b)).toBe('請先清空熔爐的儲存格');
  b.box![0] = newStack('charcoal', 30); expect(stowJob(s, b)).toBe(20); expect(b.job!.out).toBe(5); b.box![0]!.n = 20; expect(validateSave(s)).toBeNull();
  expect(collectJob(s, b)).toEqual({ id: 'charcoal', n: 25 }); expect(b.box).toEqual([null]); expect(b.job).toBeUndefined(); expect(count(s.inv, 'charcoal')).toBe(25); expect(s.stats.crafted.charcoal).toBe(25);
  s.builds[0].box = undefined; expect(upgradeSave(s).builds[0].box).toEqual([null]);
});
it('異次元儲物櫃：100 格、單格無上限，可付材料；拿出來拆疊，被毀的內容仍是合法存檔', () => {
  const { s, b, box } = setup('rift'); expect(box).toHaveLength(100); expect(storageMul(b)).toBe(Infinity); expect(nextStorage(b)).toBeUndefined(); expect(upgradeStorage(s, b)).toBe('已是最高等級');
  expect(putStores(s, 'wood', 123456)).toBe(0); expect(box.filter(Boolean)).toHaveLength(1); expect(stock(s, 'wood')).toBe(123456); expect(validateSave(s)).toBeNull();
  expect(putStores(s, 'machete', 2)).toBe(0); expect(box.filter(Boolean)).toHaveLength(3); sortSlots(box, Infinity); expect(count(box, 'wood')).toBe(123456);
  const at = box.findIndex((x) => x?.id === 'wood'); expect(quickMove(box, at, s.inv)).toBe(true); expect(s.inv.every((x) => !x || x.n <= item('wood').stack)).toBe(true); expect(count(box, 'wood') + count(s.inv, 'wood')).toBe(123456); expect(validateSave(s)).toBeNull();
  expect(demolish(s, b)).toMatch('請先清空'); box.push(null); expect(validateSave(s)).toBe('儲物箱內容錯誤'); box.pop();
  box.fill({ id: 'stone', n: 9999 }); s.builds.length = 0; s.bags.push({ id: 99, zone: 'home', x: 0, z: 0, items: box, corpse: false }); expect(validateSave(s)).toBeNull();
});

import { describe, expect, it } from 'vitest';
import { addItem, count, newStack, quickMove } from '../shared/inventory.ts';
import { CREW_NAMES, recruit, runCrew, stranded } from '../shared/crew.ts';
import type { Job } from '../shared/crew.ts';
import { CATCH, catchFish, isFish } from '../shared/fishing.ts';
import { isItem, item, ITEMS } from '../shared/items.ts';
import { modsFor, weaponOf } from '../shared/mods.ts';
import { recipeById } from '../shared/recipes.ts';
import { craft, installMod, removeMod } from '../shared/rules.ts';
import type { Building } from '../shared/save.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { stores } from '../shared/stock.ts';
import { enterZone } from '../shared/worldgen.ts';

const build = (s: ReturnType<typeof newSave>, t: Building['t'], x: number): Building => {
  const b: Building = { id: s.nextId++, t, x, z: 0, dir: 0, tier: 0, hp: 50 };
  if (t === 'chest') b.box = Array(20).fill(null);
  s.builds.push(b); return b;
};
const home = (job: Job, food = 70) => {
  const s = newSave(); s.time = 1440 + 420; const c = build(s, 'chest', 0).box!;
  s.crew.push({ id: 5, who: 0, job, food, last: s.time }); return { s, c };
};
describe('倖存者', () => {
  it('約半數外地會遇到求救者，避難所與洞穴不會', () => {
    const s = newSave(); let n = 0;
    for (let seed = 1; seed <= 300; seed++) { const st = enterZone(newSave(), 'forest', seed); const w = stranded(s, 'forest', st); if (w !== null) { n++; expect(CREW_NAMES[w]).toBeTruthy(); } expect(stranded(s, 'home', st)).toBeNull(); expect(stranded(s, 'cave', st)).toBeNull(); }
    expect(n).toBeGreaterThan(90); expect(n).toBeLessThan(180);
  });
  it('需要床與物資，同一區域不重複，上限 4 位', () => {
    const s = newSave(); s.inv.fill(null); let st = enterZone(s, 'forest', 1); s.player.zone = 'forest';
    expect(recruit(s, 0, st)).toMatch('床'); build(s, 'bed', 1); build(s, 'bed', 2);
    expect(recruit(s, 0, st)).toMatch('需要'); addItem(s.inv, 'bandage', 10); addItem(s.inv, 'water', 5);
    expect(recruit(s, 0, st)).toBeNull(); expect(count(s.inv, 'bandage')).toBe(8); expect(stranded(s, 'forest', st)).toBeNull();
    for (let i = 3; i < 8; i++) build(s, 'bed', i);
    for (let i = 1; i < 4; i++) { st = enterZone(newSave(), 'gas', i); expect(recruit(s, i, st)).toBeNull(); }
    expect(recruit(s, 5, enterZone(newSave(), 'gas', 9))).toMatch('最多'); expect(validateSave(s)).toBeNull();
  });
  it('白天採集放進箱子，夜晚不工作；離家一天可補算且會吃東西', () => {
    const { s, c } = home('gather'); addItem(c, 'cooked_meat', 5); s.time += 1440;
    expect(runCrew(s, () => 0.1)).toBe(true); expect(runCrew(s)).toBe(false);
    expect(count(c, 'wood')).toBe(12); expect(count(c, 'cooked_meat')).toBeLessThan(5); expect(s.crew[0].food).toBeGreaterThan(40); expect(validateSave(s)).toBeNull();
  });
  it('沒有食物會停止工作，但不會消失或變成負值', () => {
    const { s, c } = home('gather', 4); s.time += 1440 * 3; runCrew(s, () => 0.6);
    expect(s.crew[0].food).toBe(0); expect(count(c, 'stone')).toBeLessThanOrEqual(2);
  });
  it('烹飪需要營火與材料，箱子滿了不超量', () => {
    const { s, c } = home('cook', 100); addItem(c, 'raw_meat', 6); addItem(c, 'raw_fish', 3); addItem(c, 'wood', 20);
    s.time += 120; runCrew(s); expect(count(c, 'raw_meat')).toBe(6);
    build(s, 'campfire', 3); s.time += 360; runCrew(s);
    expect(count(c, 'raw_meat') + count(c, 'raw_fish')).toBe(0); expect(count(c, 'cooked_meat') + count(c, 'cooked_fish')).toBe(9); expect(stores(s)).toHaveLength(1);
  });
  it('舊存檔補上欄位；錯誤的工作會被拒絕', () => {
    const s = newSave() as Partial<ReturnType<typeof newSave>>; delete s.crew; expect(validateSave(s)).toBeNull(); upgradeSave(s as ReturnType<typeof newSave>); expect(s.crew).toEqual([]);
    const { s: b } = home('guard'); (b.crew[0] as { job: string }).job = 'x'; expect(validateSave(b)).toBe('crew 錯誤');
  });
});
describe('武器改造', () => {
  it('加裝後數值改變，搬移後保留，拆下可取回', () => {
    const s = newSave(); s.inv.fill(null); s.inv[0] = newStack('pistol'); const base = item('pistol').weapon!;
    expect(installMod(s, s.inv[0], 'scope')).toMatch('沒有'); for (const m of ['scope', 'silencer', 'ext_mag'] as const) { addItem(s.inv, m, 1); expect(installMod(s, s.inv[0], m)).toBeNull(); expect(count(s.inv, m)).toBe(0); }
    const w = weaponOf(s.inv[0]!)!; expect(w.range).toBeGreaterThan(base.range); expect(w.noise!).toBeLessThan(base.noise! / 2); expect(w.cd).toBeLessThan(base.cd); expect(item('pistol').weapon).toEqual(base);
    const box = [null]; quickMove(s.inv, 0, box); expect((box[0] as unknown as { m: string[] }).m).toHaveLength(3);
    s.inv[0] = box[0]; expect(validateSave(s)).toBeNull(); expect(removeMod(s, s.inv[0]!, 'scope')).toBeNull(); expect(count(s.inv, 'scope')).toBe(1); expect(weaponOf(s.inv[0]!)!.range).toBe(base.range);
  });
  it('不適用的配件會被拒絕，竄改的存檔也不合法', () => {
    const s = newSave(); addItem(s.inv, 'silencer', 1); s.inv[0] = newStack('machete');
    expect(installMod(s, s.inv[0]!, 'silencer')).toMatch('不能'); expect(modsFor('machete')).toEqual(['whetstone']); expect(modsFor('hatchet')).toEqual([]); expect(modsFor('bow')).toEqual(['scope']);
    s.inv[0]!.m = ['silencer']; expect(validateSave(s)).toBe('inv 錯誤');
  });
});
it('漁獲都是有效物品，且以魚為主', () => {
  let fish = 0; for (let i = 0; i < 1000; i++) { const c = catchFish(i / 1000, (i * 7 % 10) / 10); expect(isItem(c.id)).toBe(true); expect(c.n).toBeGreaterThan(0); if (isFish(c.id)) fish++; }
  expect(fish).toBeGreaterThan(700); expect(CATCH.length).toBeGreaterThan(4);
  const s = newSave(); s.inv.fill(null); addItem(s.inv, 'wood', 4); addItem(s.inv, 'rope', 2); expect(craft(s, recipeById.get('hand:fishing_rod')!)).toBeNull(); expect(Object.keys(ITEMS)).toContain('cooked_fish');
});

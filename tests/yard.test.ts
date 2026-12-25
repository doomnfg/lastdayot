import { expect, test } from 'vitest';
import { ARM_KINDS, ARM_STEPS, armDmg, armHit, armKind, armLv, armMove, validArms } from '../shared/armsman.ts';
import { BLOOD, bloodDay, bloodIn, bloodNow, bloodZone, isBlood } from '../shared/blood.ts';
import { CELLAR_X } from '../shared/cellar.ts';
import { CREW_SLOTS, crewArm, crewGuard, crewHp, spendAmmo } from '../shared/crewgear.ts';
import { CLV, crewLv, crewNeed, perkLeft, pickPerk, trainCrew } from '../shared/crewlv.ts';
import { runCrew } from '../shared/crew.ts';
import type { Worker } from '../shared/crew.ts';
import { RICH_MAX } from '../shared/farm.ts';
import { count, giveItem, newStack } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { advanceJob, collectJob, demolish, jobProgress, jobTime } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';
import * as Y from '../shared/yard.ts';

const DAY = 1440;
const put = (s: ReturnType<typeof newSave>, t: Building['t'], x = 0, z = 0, more: Partial<Building> = {}) => { const b = { id: s.nextId++, t, x, z, dir: 0, tier: 0, hp: 10, ...more } as Building; s.builds.push(b); return b; };
const fresh = () => { const s = newSave(); s.builds = []; s.inv = s.inv.map(() => null); return s; };

test('種果樹：扣樹苗與水果，兩天後結果，之後每天一次，最多留三次', () => {
  const s = fresh(), b = put(s, 'grove'); expect(Y.plantTree(s, b, 'apple_tree')).toBeTruthy(); giveItem(s, 'sapling', 1); giveItem(s, 'apple', 3);
  expect(Y.plantTree(s, b, 'apple_tree')).toBeNull(); expect(count(s.inv, 'apple') + count(s.inv, 'sapling')).toBe(0); expect(Y.pickTree(s, b)).toBeTypeOf('string');
  s.time += 2 * DAY - 5; Y.runYard(s); expect(b.tree!.out).toBe(0); s.time += 10; expect(Y.runYard(s)).toContain(b); expect(b.tree).toMatchObject({ out: 1 }); expect(b.tree!.young).toBeUndefined();
  s.time += 20 * DAY; Y.runYard(s); expect(b.tree!.out).toBe(Y.GROVE.max); expect(demolish(s, b)).toBeTruthy(); expect(Y.digTree(s, b)).toBeTruthy();
  const r = Y.pickTree(s, b, () => 0); expect(r).toMatchObject({ id: 'apple', seeds: 3, sapling: 3 }); expect(count(s.inv, 'apple')).toBe((r as { n: number }).n); expect(b.tree!.out).toBe(0);
  s.time += DAY - 5; Y.runYard(s); expect(b.tree!.out).toBe(0); expect(validateSave(s)).toBeNull(); expect(Y.digTree(s, b)).toBeNull();
});
test('灑水器與肥料加速；超出範圍無效；背包滿了不會弄丟果實', () => {
  const s = fresh(), a = put(s, 'garden', 0, 0), far = put(s, 'garden', 6, 0); put(s, 'sprinkler', 3, 0); put(s, 'hive', 0, 3); Y.runYard(s);
  expect(a.wet && a.bees).toBe(true); expect(far.wet).toBe(true); expect(far.bees).toBeUndefined();
  const job = () => ({ r: 'garden:carrot', left: 5, out: 0, start: s.time }), base = put(s, 'garden', 20, 0); giveItem(s, 'compost', 1); expect(Y.fertilize(s, a)).toBeNull(); expect(a.rich).toBe(3); expect(Y.fertilize(s, a)).toBeTruthy();
  for (const g of [a, base]) g.job = job(); const len = jobTime(base, 'garden:carrot'); expect(len).toBeGreaterThan(0);
  s.time += len * 1.25; advanceJob(a, s.time); advanceJob(base, s.time); expect(a.job!.out).toBeGreaterThan(base.job!.out); expect(a.rich).toBe(a.job!.out >= 3 ? undefined : 3 - a.job!.out);
  expect(jobProgress(a, s.time)).toBeTruthy(); expect(validateSave(s)).toBeNull(); collectJob(s, a, () => 1);
  const t = put(s, 'grove', 1, 1, { tree: { k: 'apple_tree', start: 0, out: 2 } }); s.inv = s.inv.map(() => ({ ...newStack('wood'), n: 50 })); expect(Y.pickTree(s, t)).toBeTypeOf('string'); expect(t.tree!.out).toBeGreaterThanOrEqual(2);
  a.rich = RICH_MAX + 1; expect(validateSave(s)).toBeTruthy(); a.rich = 1; put(s, 'chest', 9, 9, { box: Array(10).fill(null), wet: true }); expect(validateSave(s)).toBeTruthy();
});
test('蜂箱：沒有花不產蜜，有作物才產，存滿就停', () => {
  const s = fresh(), h = put(s, 'hive', 0, 0); Y.runYard(s); s.time += 5 * DAY; Y.runYard(s); expect(h.full ?? 0).toBe(0);
  put(s, 'grove', 1, 0, { tree: { k: 'pear_tree', start: s.time, out: 0 } }); s.time += Y.HIVE.min; Y.runYard(s); expect(h.full).toBe(1);
  s.time += 90 * DAY; Y.runYard(s); expect(h.full).toBe(Y.HIVE.cap); expect(validateSave(s)).toBeNull(); expect(demolish(s, h)).toBeTruthy(); expect(Y.takeHoney(s, h)).toBe(Y.HIVE.cap); expect(count(s.inv, 'honey')).toBe(Y.HIVE.cap);
});
test('釀酒桶：愈久愈好，地下室較快，酒館每天限量收購', () => {
  const s = fresh(), b = put(s, 'cask'); giveItem(s, 'apple', 30); giveItem(s, 'empty_bottle', 30);
  expect(Y.startBrew(s, b, 'wine', 'apple')).toBeNull(); expect(demolish(s, b)).toBeTruthy(); expect(Y.takeBrew(s, b)).toBeTypeOf('string');
  for (const [d, id] of [[1, 'wine1'], [3, 'wine2'], [7, 'wine3']] as const) { s.time = b.brew!.at + d * DAY; expect(Y.brewNow(s, b)).toBe(id); } expect(Y.brewLeft(s, b)).toBe(0); expect(validateSave(s)).toBeNull();
  expect(Y.takeBrew(s, b)).toMatchObject({ id: 'wine3', n: 5 }); expect(b.brew).toBeUndefined();
  const deep = put(s, 'cask', CELLAR_X + 1, 0); expect(Y.startBrew(s, deep, 'juice', 'apple')).toBeNull(); s.time += Y.BREW.juice / Y.BREW.cellar + 1; expect(Y.brewNow(s, deep)).toBe('juice');
  giveItem(s, 'juice', 20); let sold = 0; while (!Y.sellDrink(s, 'juice')) sold++; expect(sold).toBe(Y.BAR_MAX); expect(count(s.inv, 'token')).toBe(Y.BAR_MAX); expect(Y.sellDrink(s, 'wood')).toBeTruthy();
});
test('血月：第 5 天開始每 6 天一次，跨過午夜仍算同一晚，不影響村莊', () => {
  const at = (d: number, h: number) => (d - 1) * DAY + h * 60; expect(bloodDay(BLOOD.from)).toBe(true); expect(bloodDay(4)).toBe(false); expect(bloodDay(11)).toBe(true);
  const s = newSave(); s.time = 0; expect(isBlood(at(5, 21))).toBe(true); expect(isBlood(at(6, 3))).toBe(true); expect(isBlood(at(6, 21))).toBe(false); expect(isBlood(at(5, 12))).toBe(false); expect(isBlood(at(5, 3))).toBe(false); expect(bloodIn(at(5, 12))).toBe(0); expect(bloodIn(at(4, 12))).toBe(1);
  expect(bloodZone(s, 'forest')).toBe(true); expect(bloodZone(s, 'village')).toBe(false); expect(bloodZone(s, 'maze')).toBe(false);
  s.time = at(11, 20); s.horde.next = 11; expect(bloodNow(s, 'home')).toBe(false); expect(bloodNow(s, 'forest')).toBe(true); s.horde.next = 15; expect(bloodNow(s, 'home')).toBe(false); s.horde.next = 13; expect(bloodNow(s, 'home')).toBe(true);
});
test('武器大師：命中累積、升級、解鎖招式與存檔檢查', () => {
  const s = newSave(); expect(armKind('bow', item('bow').weapon)).toBe('bow'); expect(armKind('pistol', item('pistol').weapon)).toBe('gun'); expect(armKind(undefined)).toBe('fist');
  let ups = 0; for (let i = 0; i < 2100; i++) if (armHit(s, 'slash')) ups++; expect(ups).toBe(ARM_STEPS.length); expect(armLv(s, 'slash')).toBe(5); expect(armDmg(s, 'slash')).toBeCloseTo(0.15); expect(armMove(s, 'slash')).toBe(1); expect(armMove(s, 'bow')).toBe(0);
  expect(validateSave(s)).toBeNull(); expect(validArms({ slash: 9999 })).toBe(false); expect(validArms({ x: 1 })).toBe(false); expect(Object.keys(ARM_KINDS)).toHaveLength(7);
});
test('守衛成長：升級變強、選專長、存檔檢查；同行使用背包子彈', () => {
  const s = newSave(); s.crew = [{ id: 1, who: 0, sp: 'guard', job: 'guard', food: 50, last: 0 } as unknown as Worker]; const w = s.crew[0], hp = crewHp(s, w), g0 = crewGuard(w);
  expect(crewLv(w)).toBe(1); expect(pickPerk(w, 'iron')).toBeTruthy(); expect(trainCrew(w, crewNeed(4))).toBe(4); expect(crewHp(s, w)).toBe(hp + 3 * CLV.hp); expect(perkLeft(w)).toBe(1);
  expect(pickPerk(w, 'iron')).toBeNull(); expect(pickPerk(w, 'sharp')).toBeTruthy(); expect(crewGuard(w)).toBeGreaterThan(g0); trainCrew(w, 1e9); expect(crewLv(w)).toBe(CLV.max); expect(pickPerk(w, 'iron')).toBeTruthy(); expect(pickPerk(w, 'sharp')).toBeNull();
  w.gear = Array(8).fill(null); w.gear[CREW_SLOTS[0]] = newStack('pistol'); const a = crewArm(w)!; expect(a.ammo).toBeTruthy(); s.inv = s.inv.map(() => null); expect(spendAmmo(s, a, 0.99, true)).toBe(false); giveItem(s, a.ammo!, 2); expect(spendAmmo(s, a, 0.99, true)).toBe(true); expect(count(s.inv, a.ammo!)).toBe(1);
  w.gear = undefined; delete w.gear; w.out = true; expect(validateSave(s)).toBeNull(); w.perk = ['x' as never]; expect(validateSave(s)).toBeTruthy(); w.perk = []; s.player.zone = 'forest'; expect(() => runCrew(s)).not.toThrow();
});

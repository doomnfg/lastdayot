import { expect, test } from 'vitest';
import { armAlt, ARM_IDS, ARM_STEPS, armHit, swapArm, validAlts } from '../shared/armsman.ts';
import { BLOOD, lordDone, lordReady } from '../shared/blood.ts';
import { runCrew } from '../shared/crew.ts';
import type { Worker } from '../shared/crew.ts';
import { crewMul as crewDmg } from '../shared/crewlv.ts';
import { count, giveItem } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { nextLoop } from '../shared/loop.ts';
import * as M from '../shared/mood.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { bonus } from '../shared/skills.ts';
import { COMBO, comboGain } from '../shared/squad.ts';
import * as T from '../shared/trail.ts';
import * as W from '../shared/weak.ts';
import { generate } from '../shared/worldgen.ts';
import { ENEMIES, ZONE_IDS } from '../shared/zones.ts';
import type { EnemyType } from '../shared/zones.ts';

const fresh = () => { const s = newSave(); s.inv = s.inv.map(() => null); return s; };
const man = (more: Partial<Worker> = {}): Worker => ({ id: 1, who: 0, job: 'guard', food: 100, last: 0, ...more }) as Worker;

test('每種敵人都剛好有一類武器與一種屬性弱點', () => {
  for (const t of Object.keys(ENEMIES) as EnemyType[]) { const w = W.weakOf(t); expect(w.arm, t).toBeTruthy(); expect(w.elem, t).toBeTruthy(); }
  expect(W.weakHit('skeleton', 'crush', ['e:holy1']).mul).toBeCloseTo(1.45); expect(W.weakHit('skeleton', 'bow', []).mul).toBe(1);
});
test('弱點打中 5 次才記住，存檔可通過檢查', () => {
  const s = fresh(); for (let i = 0; i < 4; i++) expect(W.learnWeak(s, 'walker')).toBe(false);
  expect(W.weakKnown(s, 'walker')).toBe(false); expect(W.learnWeak(s, 'walker')).toBe(true); expect(W.learnWeak(s, 'walker')).toBe(false); expect(W.weakKnown(s, 'walker')).toBe(true); expect(validateSave(s)).toBeNull();
  (s.weak as Record<string, number>).nobody = 1; expect(validateSave(s)).toBeTruthy();
});
test('第二招要滿級才能更換', () => {
  const s = fresh(); expect(swapArm(s, 'gun')).toBeTruthy(); expect(armAlt(s, 'gun')).toBe(false); armHit(s, 'gun', ARM_STEPS.at(-1)! * 2);
  expect(swapArm(s, 'gun')).toBeNull(); expect(armAlt(s, 'gun')).toBe(true); expect(validateSave(s)).toBeNull(); swapArm(s, 'gun'); expect(armAlt(s, 'gun')).toBe(false);
  expect(validAlts(['x'])).toBe(false); expect(ARM_IDS.length).toBe(7);
});
test('血月首領每晚只出現一次，跨過午夜也算同一晚', () => {
  const s = fresh(); s.player.zone = 'forest'; s.time = (BLOOD.from - 1) * 1440 + 21 * 60; expect(lordReady(s)).toBe(true); lordDone(s); expect(lordReady(s)).toBe(false);
  s.time += 5 * 60; expect(lordReady(s)).toBe(false); expect(validateSave(s)).toBeNull(); s.time = (BLOOD.from - 1 + BLOOD.every) * 1440 + 21 * 60; expect(lordReady(s)).toBe(true); s.player.zone = 'home'; expect(lordReady(s)).toBe(false);
});
test('合擊要兩方以上才累積，三方更快', () => { expect(comboGain(1)).toBe(0); expect(comboGain(3)).toBeGreaterThan(comboGain(2)); expect(COMBO.full / comboGain(2)).toBe(25); });
test('心情每小時慢慢靠近生活水準，並影響戰鬥', () => {
  const s = fresh(), w = man(); s.crew = [w]; w.last = s.time; s.time += 60 * 10; runCrew(s); expect(w.hours).toBe(10); expect(w.mood).toBeLessThan(M.MOOD.start); expect(validateSave(s)).toBeNull();
  expect(crewDmg(man({ mood: 90 }))).toBeGreaterThan(crewDmg(man())); expect(crewDmg(man({ mood: 10 }))).toBeLessThan(crewDmg(man()));
  giveItem(s, 'stew', 2); const m = w.mood!; expect(M.treat(s, w, 'stew')).toBeNull(); expect(w.mood).toBe(Math.min(100, m + M.MOOD.treat)); expect(count(s.inv, 'stew')).toBe(1); expect(M.treat(s, w, 'stew')).toBeTruthy();
});
test('個人故事：每人兩段都能完成，物品與謝禮正確', () => {
  expect(M.TALES.length).toBe(12);
  for (const [who, l] of M.TALES.entries()) for (const [i, t] of l.entries()) {
    expect(item(t.get[0]), t.title).toBeTruthy(); const s = fresh(), w = man({ who, tale: i || undefined, hours: 200, mood: 80 }); expect(M.hearTale(s, w)).toBeNull(); expect(M.endTale(s, w)).toBeTypeOf('string');
    if (t.give) giveItem(s, t.give[0], t.give[1]); else s.codex.kills[t.kill![0]] = t.kill![1];
    expect(M.endTale(s, w), t.title).toBe(t); expect(w.tale).toBe(i + 1); if (t.give) expect(count(s.inv, t.give[0])).toBe(0); expect(count(s.inv, t.get[0])).toBe(t.get[1]);
  }
  expect(M.friend(man({ tale: 2 }))).toBe(true);
});
test('探索筆記：每張地圖都放得下 4 處，找齊得到加成，輪迴後保留', () => {
  const s = fresh();
  for (const z of T.TRAIL_IDS) { expect(ZONE_IDS).toContain(z); for (const seed of [1, 77, 5012]) expect(T.trailSpots(s, z, generate(z, seed), seed).length, `${z} ${seed}`).toBe(4); }
  const v = bonus(s, 'harvest'); for (let i = 0; i < 4; i++) { expect(bonus(s, 'harvest')).toBe(v); expect(T.findLeaf(s, 'forest', i)!.done).toBe(i === 3); }
  expect(T.findLeaf(s, 'forest', 0)).toBeNull(); expect(bonus(s, 'harvest')).toBeCloseTo(v + 0.03); expect(validateSave(s)).toBeNull(); expect(T.trailSpots(s, 'forest', generate('forest', 1), 1)).toEqual([]);
  s.weak = { walker: 5 }; const d = nextLoop(s); expect(d.trail).toEqual(s.trail); expect(d.weak).toEqual(s.weak);
});

test('生產線標籤：自動配方優先，其次是手動排的工作；別的設施沒有', async () => {
  const { makeTitle } = await import('../shared/line.ts'); type B = Parameters<typeof makeTitle>[0];
  const f = { id: 1, t: 'furnace', x: 0, z: 0, hp: 1, box: [] } as unknown as B;
  expect(makeTitle(f)).toBe(''); expect(makeTitle({ ...f, auto: 'furnace:iron_bar' })).toBe('⚙ 鐵錠');
  expect(makeTitle({ ...f, job: { r: 'furnace:iron_bar' } } as B)).toBe('⚙ 鐵錠'); expect(makeTitle({ ...f, t: 'chest', auto: 'furnace:iron_bar' } as B)).toBe('');
});

test('丹道：只延長丹藥，滿級加倍；要先學戰地醫術', async () => {
  const { eatMeal, mealHours, mealNow, MEALS } = await import('../shared/meal.ts'), { missing } = await import('../shared/skills.ts'), { PILL } = await import('../shared/crosstrade.ts');
  const s = newSave(); s.player.level = 20; expect(missing(s, 'alchemy')).toEqual([['medic', 2]]);
  for (const id of Object.values(PILL)) { s.skills = {}; eatMeal(s, id); expect(mealNow(s)!.until - Math.round(s.time)).toBe(960); s.skills = { hands: 3, medic: 2, alchemy: 5 }; eatMeal(s, id); expect(mealNow(s)!.until - Math.round(s.time)).toBe(1920); }
  expect(mealHours({ ...s, skills: { alchemy: 1 } }, 'pill_power')).toBe(19.2); eatMeal(s, 'farm_feast'); expect(mealNow(s)!.until - Math.round(s.time)).toBe(MEALS.farm_feast.min); expect(validateSave(s)).toBeNull();
});

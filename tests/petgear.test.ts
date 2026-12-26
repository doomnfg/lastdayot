import { expect, test } from 'vitest';
import { valueOf } from '../shared/auction.ts';
import * as EV from '../shared/events.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { item, type ItemId } from '../shared/items.ts';
import { BOSS_PLANS, needPlan, planHint, plansOf } from '../shared/learn.ts';
import { nextLoop } from '../shared/loop.ts';
import * as P from '../shared/petgear.ts';
import { recipeById } from '../shared/recipes.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { petWarm } from '../shared/petgear.ts';

const own = (kind: EV.PetKind = 'dog') => { const s = newSave(); s.player.level = 20; expect(EV.adopt(s, kind)).toBe(true); return s; };
const wear = (s: ReturnType<typeof newSave>, id: ItemId) => { addItem(s.inv, id, 1); expect(P.wearPet(s, id), id).toBeNull(); };

test('每件都有配方、說明與數值；設計圖來源正確', () => {
  expect(P.PET_WEARS).toHaveLength(10);
  for (const id of P.PET_WEARS) { expect(recipeById.has(`workbench:${id}`), id).toBe(true); expect(P.wearText(id), id).not.toBe(''); if (id !== 'pet_dragon') expect(valueOf(newStack(id)), id).toBeGreaterThan(0); } // 龍鱗用到異界結晶，和異世界套裝一樣不能交易
  expect(P.PET_WEARS.filter(needPlan).sort()).toEqual(['pet_dragon', 'pet_meteor']); expect(BOSS_PLANS.chimera).toContain('pet_meteor'); expect(plansOf('ember')).toContain('pet_dragon'); expect(planHint('pet_dragon')).toContain('冰與火');
  const lv = (id: string) => recipeById.get(`workbench:${id}`)!.lv; expect(['pet_titan', 'pet_polar', 'pet_meteor', 'pet_dragon'].map(lv)).toEqual([12, 12, 16, 20]);
});
test('舊存檔的防具原樣進入防具格，效果不變', () => {
  for (const [id, left] of [['pet_vest', 75], ['pet_plate', 55]] as const) { const s = own(); s.pet!.gear = id; const t = upgradeSave(structuredClone(s)); expect(validateSave(t)).toBeNull(); expect(P.wornBy(t.pet, 'armor')).toBe(id); expect(EV.petGuard(t.pet!, 100)).toBe(left); }
  const s = own(); s.pet!.gear = 'wood'; expect(validateSave(s)).toBe('pet 錯誤'); s.pet!.gear = 'collar_claw'; expect(validateSave(s)).toBe('pet 錯誤'); s.pet!.gear = undefined; s.pet!.collar = 'pet_vest'; expect(validateSave(s)).toBe('pet 錯誤');
});
test('防具與項圈的加成', () => {
  const s = own(), hp = EV.petMaxHp(s.pet!), dmg = EV.petDamage(s); wear(s, 'pet_dragon'); expect(EV.petMaxHp(s.pet!)).toBe(Math.round(80 * EV.PETS.dog.hp * 1.35)); expect(EV.petMaxHp(s.pet!)).toBeGreaterThan(hp); expect(EV.petGuard(s.pet!, 100)).toBe(35); expect(EV.petGuard(s.pet!, 100, 'cinder')).toBe(18); expect(EV.petGuard(s.pet!, 100, 'frostling')).toBe(35);
  wear(s, 'collar_claw'); expect(EV.petDamage(s)).toBeGreaterThan(dmg); wear(s, 'collar_swift'); expect(P.petSum(s.pet, 'speed')).toBe(0.15); expect(EV.petDamage(s)).toBe(dmg);
  wear(s, 'collar_heal'); s.pet!.hp = 10; EV.tickPet(s, 100); expect(s.pet!.hp).toBeCloseTo(22); wear(s, 'pet_polar'); expect(petWarm(s.pet!)).toBe(true); expect(EV.petGuard(s.pet!, 100)).toBe(50); wear(s, 'pet_meteor'); expect(P.petSum(s.pet, 'thorn')).toBeGreaterThan(0); expect(validateSave(s)).toBeNull();
});
test('守護項圈：主人生命偏低、寵物跟在身邊才分擔', () => {
  const s = own(); wear(s, 'collar_ward'); expect(EV.petWard(s, false)).toBe(0); expect(EV.petWard(s, true)).toBe(0.15); s.pet!.hp = 1; expect(EV.petWard(s, true)).toBe(0); s.pet!.hp = 50; s.pet!.mode = 'home'; expect(EV.petWard(s, true)).toBe(0);
});
test('換裝不會多出或消失，背包滿了就不變', () => {
  const s = own(); addItem(s.inv, 'pet_vest', 2); addItem(s.inv, 'pet_plate', 1); expect(P.wearPet(s, 'pet_vest')).toBeNull(); expect(count(s.inv, 'pet_vest')).toBe(1); expect(P.wearPet(s, 'pet_vest')).toMatch('已經'); expect(P.wearPet(s, 'pet_plate')).toBeNull(); expect(count(s.inv, 'pet_vest')).toBe(2); expect(count(s.inv, 'pet_plate')).toBe(0);
  s.inv = s.inv.map(() => ({ ...newStack('wood'), n: 50 })); s.inv[0] = { ...newStack('pet_titan'), n: 2 }; const was = JSON.stringify([s.inv, s.pet]); expect(P.wearPet(s, 'pet_titan')).toMatch('背包已滿'); expect(P.bareNow(s, 'armor')).toBe('背包已滿'); expect(JSON.stringify([s.inv, s.pet])).toBe(was);
  const list = s.pet!.pack; expect(P.bareNow(s, 'armor', { list, i: 2 })).toBeNull(); expect(list[2]).toEqual({ id: 'pet_plate', n: 1 }); expect(s.pet!.gear).toBeUndefined(); expect(P.wearPet(s, 'pet_plate', { list, i: 2 })).toBeNull(); expect(list[2]).toBeNull(); expect(P.wearPet(s, 'wood')).toMatch('不是');
});
test('每隻寵物各自保存，換寵物與輪迴都不會掉', () => {
  const s = own(); wear(s, 'pet_plate'); wear(s, 'collar_claw'); EV.adopt(s, 'cat'); expect(EV.switchPet(s, 'cat')).toBeNull(); expect(s.pet!.gear).toBeUndefined(); wear(s, 'pet_polar'); expect(EV.switchPet(s, 'dog')).toBeNull(); expect([s.pet!.gear, s.pet!.collar, s.kennel![0].gear]).toEqual(['pet_plate', 'collar_claw', 'pet_polar']); expect(validateSave(s)).toBeNull();
  // 最壞情況：十種裝備全穿在身上，新背包也要放得下起步物資
  for (const k of ['hawk', 'bear', 'griffin', 'drake', 'drone'] as const) EV.adopt(s, k); const all = [s.pet!, ...s.kennel!], armor = P.PET_WEARS.filter((id) => P.wearOf(id)!.slot === 'armor'), collar = P.PET_WEARS.filter((id) => P.wearOf(id)!.slot === 'collar'); all.forEach((p, i) => { p.gear = armor[i % 6]; p.collar = collar[i % 4]; });
  const n = nextLoop(s), num = (id: string) => all.filter((p) => p.gear === id || p.collar === id).length; expect(all.length).toBeGreaterThan(5); for (const id of P.PET_WEARS) expect(count(n.inv, id) + n.bags.reduce((a, b) => a + count(b.items, id), 0), id).toBe(num(id)); expect(count(n.inv, 'medkit')).toBeGreaterThanOrEqual(2); expect(count(n.inv, 'token')).toBeGreaterThanOrEqual(40); expect(n.pet).toBeUndefined(); expect(validateSave(n)).toBeNull();
});
test('挑選清單只列出這一格能穿的，在家時包含箱子', () => {
  const s = own(); s.player.zone = 'home'; addItem(s.inv, 'pet_vest', 1); addItem(s.inv, 'collar_ward', 1); const box = s.builds.find((b) => b.box && b.t === 'chest'); if (box) box.box![0] = { id: 'pet_titan', n: 1 };
  expect(P.wearChoices(s, s.pet!, 'armor').map((x) => x.id)).toEqual(box ? ['pet_vest', 'pet_titan'] : ['pet_vest']); expect(P.wearChoices(s, s.pet!, 'collar').map((x) => x.id)).toEqual(['collar_ward']); expect(item('pet_vest').pet!.slot).toBe('armor');
});

import { expect, it } from 'vitest';
import { moveSlot, newStack, offhand } from '../shared/inventory.ts';
import { EQUIP_ORDER, HANDS, LEFT, RIGHT } from '../shared/items.ts';
import { die, gripOf, hurtPlayer } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';

it('武器只能拿右手、盾牌左手、手套手部', () => {
  const s = newSave(); s.inv[3] = newStack('machete'); s.inv[4] = newStack('wood_shield'); s.inv[5] = newStack('leather_gloves');
  expect(moveSlot(s, null, { c: 'inv', i: 3 }, { c: 'equip', i: LEFT })).toBeTruthy();
  for (const [i, k] of [[3, RIGHT], [4, LEFT], [5, HANDS]]) expect(moveSlot(s, null, { c: 'inv', i }, { c: 'equip', i: k })).toBeNull();
  expect(gripOf(s.equip)).toBe(0.1); expect(validateSave(s)).toBeNull();
});
it('盾牌擋下攻擊並磨損，拿雙手武器時無效', () => {
  const s = newSave(); s.equip[LEFT] = newStack('iron_shield');
  expect(hurtPlayer(s, 20, 0.1)).toBe(0); expect(s.player.hp).toBe(100); expect(s.equip[LEFT]!.d).toBe(109);
  expect(hurtPlayer(s, 20, 0.9)).toBe(20);
  s.equip[RIGHT] = newStack('rifle'); expect(offhand(s.equip)).toBeNull(); expect(hurtPlayer(s, 20, 0.1)).toBe(20);
});
it('四格舊存檔可驗證，升級後物品不增不減', () => {
  const s = newSave(); s.equip = [newStack('helmet'), null, null, null]; s.inv[3] = newStack('hatchet'); s.inv[4] = newStack('machete');
  expect(validateSave(s)).toBeNull(); upgradeSave(s);
  expect(s.equip).toHaveLength(EQUIP_ORDER.length); expect(s.equip[0]!.id).toBe('helmet'); expect(s.equip[RIGHT]!.id).toBe('machete');
  expect(s.inv[3]!.id).toBe('hatchet'); expect(s.inv[4]).toBeNull(); expect(validateSave(s)).toBeNull();
  const again = structuredClone(s); expect(upgradeSave(s)).toEqual(again);
});
it('死亡時手上的裝備也留在遺物中', () => {
  const s = newSave(); s.equip[RIGHT] = newStack('machete'); s.equip[LEFT] = newStack('torch'); die(s);
  expect(s.bags[0].items.map((x) => x!.id)).toEqual(expect.arrayContaining(['machete', 'torch'])); expect(s.equip).toHaveLength(EQUIP_ORDER.length); expect(validateSave(s)).toBeNull();
});

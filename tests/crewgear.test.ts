import { expect, test } from 'vitest';
import { canWear, crewArm, crewGuard, crewHp, gearOf, giveGear, picks, spendAmmo, stripGear, takeGear } from '../shared/crewgear.ts';
import { count, newStack } from '../shared/inventory.ts';
import { HANDS, RIGHT } from '../shared/items.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';

const home = () => {
  const s = newSave(); s.inv.fill(null); s.player.level = 10;
  s.builds.push({ id: s.nextId++, t: 'chest', x: 0, z: 0, dir: 0, tier: 0, hp: 50, box: Array(20).fill(null) });
  s.crew.push({ id: s.nextId++, who: 0, job: 'guard', food: 80, last: s.time });
  return { s, w: s.crew[0], box: s.builds.at(-1)!.box! };
};
test('配發與收回：從背包或箱子拿，換下來的放回同一格，不會變多或變少', () => {
  const { s, w, box } = home(); box[3] = { ...newStack('pistol'), u: 2 }; s.inv[0] = newStack('machete');
  expect(crewArm(w)).toBeNull(); expect(picks(s, RIGHT).map((p) => p.st.id).sort()).toEqual(['machete', 'pistol']);
  expect(giveGear(s, w, RIGHT, 1, 3)).toBeNull(); expect(box[3]).toBeNull(); expect(gearOf(w)[RIGHT]).toMatchObject({ id: 'pistol', u: 2 }); expect(crewArm(w)?.ammo).toBe('ammo_9mm'); expect(validateSave(s)).toBeNull();
  expect(giveGear(s, w, RIGHT, 0, 0)).toBeNull(); expect(s.inv[0]?.id).toBe('pistol'); expect(crewArm(w)?.ammo).toBeUndefined();
  expect(takeGear(s, w, RIGHT)).toBeNull(); expect(w.gear).toBeUndefined(); expect(s.inv.filter(Boolean)).toHaveLength(2); expect(validateSave(upgradeSave(structuredClone(s)))).toBeNull();
});
test('部位要相符、鎖定的不能配發；防具會減傷，專長與等級有加成', () => {
  const { s, w } = home(); s.inv[0] = newStack('helmet'); s.inv[1] = newStack('plate_vest'); s.inv[2] = { ...newStack('machete'), k: 1 };
  expect(canWear('helmet', 1)).toBe(false); expect(canWear('tactical_bag', 3)).toBe(false); expect(canWear('combat_gloves', HANDS)).toBe(true); expect(giveGear(s, w, 1, 0, 0)).toMatch('不能使用'); expect(giveGear(s, w, RIGHT, 0, 2)).toMatch('不能使用'); expect(picks(s, RIGHT)).toHaveLength(0);
  expect(crewGuard(w)).toBe(0); giveGear(s, w, 0, 0, 0); giveGear(s, w, 1, 0, 1); expect(crewGuard(w)).toBeGreaterThan(0.2); expect(crewHp(s)).toBe(150);
  delete s.inv[2]!.k; giveGear(s, w, RIGHT, 0, 2); const d = crewArm(w)!.dmg; w.sp = 'guard'; expect(crewArm(w)!.dmg).toBeCloseTo(d * 1.5);
});
test('放不下時不能收回也不能請離；存檔裡的錯誤裝備會被擋下', () => {
  const { s, w, box } = home(); s.inv[0] = newStack('helmet'); giveGear(s, w, 0, 0, 0); s.inv = s.inv.map(() => newStack('wood')); box.fill(newStack('wood'));
  expect(takeGear(s, w, 0)).toMatch('滿了'); expect(stripGear(s, w)).toMatch('滿了'); expect(gearOf(w)[0]?.id).toBe('helmet');
  w.gear = gearOf(w).map((_, i) => (i === 1 ? newStack('helmet') : null)); expect(validateSave(s)).toBe('crew 錯誤');
});
test('開槍從儲物箱扣一發；省彈 25% 不扣，但箱子裡要有子彈', () => {
  const { s, w, box } = home(); s.inv[0] = { ...newStack('rifle'), a: ['thrift', 'burn'] }; expect(giveGear(s, w, RIGHT, 0, 0)).toBeNull();
  const a = crewArm(w)!, left = () => count(box, 'ammo_rifle'); expect(a.marks).toContain('thrift');
  expect(spendAmmo(s, a, 0)).toBe(false); s.inv[1] = newStack('ammo_rifle', 5); expect(spendAmmo(s, a, 0)).toBe(false); // 背包裡的不算
  box[0] = newStack('ammo_rifle', 2); expect(spendAmmo(s, a, 0.24)).toBe(true); expect(left()).toBe(2); expect(spendAmmo(s, a, 0.25)).toBe(true); expect(left()).toBe(1);
  expect(spendAmmo(s, { ...a, marks: [] }, 0)).toBe(true); expect(left()).toBe(0); expect(spendAmmo(s, a, 0.9)).toBe(false);
  let used = 0; for (let i = 0; i < 4000; i++) { box[0] = newStack('ammo_rifle', 2); spendAmmo(s, a); used += 2 - left(); }
  expect(used / 4000).toBeGreaterThan(0.71); expect(used / 4000).toBeLessThan(0.79);
});

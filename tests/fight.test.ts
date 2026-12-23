import { expect, test } from 'vitest';
import { aimPart, HEAD, LIMB, newWounds, ROLL_COST, STAMINA, woundPart } from '../shared/fight.ts';

test('爆頭依機率加傷，沒中要害則較低', () => {
  const w = newWounds();
  expect(aimPart('head', w, true, 0)).toEqual({ mul: HEAD.hit, crit: true });
  expect(aimPart('head', w, false, 0.99)).toEqual({ mul: HEAD.miss, crit: false });
  expect(aimPart('body', w, true, 0).mul).toBe(1);
});
test('手腳累積傷害後折斷一次，之後恢復正常傷害', () => {
  const w = newWounds();
  expect(aimPart('leg', w, true, 0).mul).toBe(LIMB.mul);
  expect(woundPart('leg', w, 30, 100, false)).toBe(false);
  expect(woundPart('leg', w, 10, 100, false)).toBe(true);
  expect(woundPart('leg', w, 50, 100, false)).toBe(false);
  expect(w.noArm).toBe(false);
  expect(aimPart('leg', w, true, 0).mul).toBe(1);
  expect(woundPart('arm', newWounds(), 200, 1000, true)).toBe(true);
  expect(woundPart('head', w, 999, 100, false)).toBe(false);
});
test('滿體力至少能連續翻滾三次', () => { expect(Math.floor(STAMINA / ROLL_COST)).toBeGreaterThanOrEqual(3); });

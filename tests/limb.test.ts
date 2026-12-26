import { expect, test } from 'vitest';
import { ARM_KINDS } from '../shared/armsman.ts';
import { gradeOf } from '../shared/bosschest.ts';
import { CHARM_IDS, CHARMS } from '../shared/charms.ts';
import { LIMB, newWounds, woundPart } from '../shared/fight.ts';
import { POWERS } from '../shared/job.ts';
import { TWISTS, TWISTS2 } from '../shared/jobtree.ts';
import { artName, limbShare } from '../shared/limb.ts';
import { PHASES } from '../shared/phase.ts';

test('技能、變招、招式與合擊算全額，召喚物算一半', () => {
  for (const [k, p] of Object.entries(POWERS)) expect(limbShare(p.name), p.name).toBe(k === 'gas' ? 0 : ['turret', 'drone', 'souls', 'bones', 'arise'].includes(k) ? 0.5 : 1);
  for (const [name] of [...Object.values(TWISTS), ...Object.values(TWISTS2)]) expect(limbShare(name), name).toBe(1);
  for (const a of Object.values(ARM_KINDS)) for (const m of [a.move, a.alt]) expect(limbShare(artName(m)), m).toBe(1);
  for (const p of Object.values(PHASES)) expect(limbShare(p!.move.name), p!.move.name).toBe(0.5);
  for (const n of ['合擊', '穿雲', '破軍']) expect(limbShare(n)).toBe(1);
});
test('寵物、夥伴、砲塔守衛、護身符、燃燒與沒有來源的傷害都不算', () => {
  for (const n of ['寵物', '夥伴', '守衛與砲塔', '車輛撞擊', '燃燒', '附魔與詞綴', '其他', ...CHARM_IDS.map((k) => CHARMS[k].name)]) expect(limbShare(n), n).toBe(0);
  expect(limbShare(null)).toBe(0); expect(limbShare(undefined)).toBe(0);
});
test('瞄準身體不累積；一次只打壞瞄準的那一處，打壞後不重複', () => {
  const w = newWounds(); expect(woundPart('body', w, 999, 100, true, true)).toBe(false); expect(w).toEqual(newWounds());
  expect(woundPart('head', w, 100 * LIMB.head, 100, true, true)).toBe(true); expect([w.noArm, w.noLeg]).toEqual([false, false]); expect(woundPart('head', w, 999, 100, true, true)).toBe(false);
});
test('一秒打倒、沒受傷、打壞一處就是彩色寶箱', () => {
  expect(gradeOf({ sec: 1, hurts: 0, parts: 0, full: true })).toBe(2); expect(gradeOf({ sec: 1, hurts: 0, parts: 1, full: true })).toBe(3); expect(gradeOf({ sec: 1, hurts: 0, parts: 1, full: false })).toBe(1);
});

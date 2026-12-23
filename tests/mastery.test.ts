import { expect, test } from 'vitest';
import { addItem, count } from '../shared/inventory.ts';
import { chooseJob, DMG, firstAid, POWERS } from '../shared/job.ts';
import type { PowerId } from '../shared/job.ts';
import * as M from '../shared/mastery.ts';
import { newSave, validateSave } from '../shared/save.ts';

const train = (s: ReturnType<typeof newSave>, id: PowerId, n: number) => { const ups: number[] = []; for (let i = 0; i < n; i++) { const u = M.practice(s, id); if (u) ups.push(u); } return ups; };
test('施放累積熟練度，每升一級可強化一次，滿級後不再增加', () => {
  const s = newSave(); expect(M.enhance(s, 'dash', 'p')).toMatch('沒有'); expect(M.coolOf(s, 'dash')).toBe(8); expect(M.powerMul(s, 'dash')).toBe(1);
  expect(train(s, 'dash', 200)).toEqual([1, 2, 3, 4, 5]); expect(M.masteryOf(s, 'dash').n).toBe(120); expect(M.pointsOf(s, 'dash')).toBe(5);
  for (let i = 0; i < 3; i++) expect(M.enhance(s, 'dash', 'p')).toBeNull(); for (let i = 0; i < 2; i++) expect(M.enhance(s, 'dash', 'c')).toBeNull();
  expect(M.enhance(s, 'dash', 'c')).toMatch('沒有'); expect(M.powerMul(s, 'dash')).toBeCloseTo(1.3); expect(M.coolOf(s, 'dash')).toBe(7); expect(M.coolOf(s, 'roar')).toBe(30); expect(validateSave(s)).toBeNull();
});
test('重選要付代幣，退回全部強化；轉職後保留熟練度', () => {
  const s = newSave(); s.player.level = 5; chooseJob(s, 'warrior'); train(s, 'dash', 15); M.enhance(s, 'dash', 'c');
  expect(M.resetMastery(s, 'dash')).toMatch('代幣'); addItem(s.inv, 'token', 75); expect(M.resetMastery(s, 'dash')).toBeNull(); expect(count(s.inv, 'token')).toBe(55); expect(M.pointsOf(s, 'dash')).toBe(2); expect(M.resetMastery(s, 'dash')).toMatch('沒有');
  expect(chooseJob(s, 'medic')).toBeNull(); expect(M.pointsOf(s, 'dash')).toBe(2);
});
test('說明會反映威力；急救恢復量提高', () => {
  for (const [id, d] of Object.entries(POWERS)) { expect(d.text(10, 1.5), id).not.toBe(d.text(10)); expect(d.gain).toBeTruthy(); }
  expect(POWERS.dash.text(10, 1.5)).toContain(String(Math.round(DMG.dash(10) * 1.5))); const s = newSave(); s.player.hp = 10; expect(firstAid(s, 1.2)).toBe(42);
});
test('壞資料會被擋下', () => {
  const s = newSave(); for (const bad of [{ x: { n: 1, p: 0, c: 0 } }, { dash: { n: 5, p: 1, c: 1 } }, { dash: { n: 999, p: 0, c: 0 } }, { dash: null }, []]) { s.mastery = bad as never; expect(validateSave(s)).toBe('熟練度錯誤'); }
});

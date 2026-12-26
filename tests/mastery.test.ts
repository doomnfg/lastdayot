import { expect, test } from 'vitest';
import { chooseJob, DMG, firstAid, POWERS } from '../shared/job.ts';
import type { PowerId } from '../shared/job.ts';
import { growNode, treeLeft } from '../shared/jobtree.ts';
import * as M from '../shared/mastery.ts';
import { newSave, validateSave } from '../shared/save.ts';

const train = (s: ReturnType<typeof newSave>, id: PowerId, n: number) => { const ups: number[] = []; for (let i = 0; i < n; i++) { const u = M.practice(s, id); if (u) ups.push(u); } return ups; };
test('施放累積熟練度，每升一級得 1 點職業點數，滿級後不再增加', () => {
  const s = newSave(); s.player.level = 5; chooseJob(s, 'warrior'); expect(growNode(s, 'p', 'dash')).toMatch('不足'); expect(M.coolOf(s, 'dash')).toBe(8); expect(M.powerMul(s, 'dash')).toBe(1);
  expect(train(s, 'dash', 200)).toEqual([1, 2, 3, 4, 5]); expect(M.masteryOf(s, 'dash').n).toBe(120); expect(treeLeft(s)).toBe(5);
  for (let i = 0; i < 3; i++) expect(growNode(s, 'p', 'dash')).toBeNull(); for (let i = 0; i < 2; i++) expect(growNode(s, 'c', 'dash')).toBeNull();
  expect(growNode(s, 'c', 'dash')).toMatch('不足'); expect(M.powerMul(s, 'dash')).toBeCloseTo(1.3); expect(M.coolOf(s, 'dash')).toBe(7); expect(M.coolOf(s, 'roar')).toBe(30); expect(validateSave(s)).toBeNull();
});
test('說明會反映威力；急救恢復量提高', () => {
  for (const [id, d] of Object.entries(POWERS)) { expect(d.text(10, 1.5), id).not.toBe(d.text(10)); expect(d.gain).toBeTruthy(); }
  expect(POWERS.dash.text(10, 1.5)).toContain(String(Math.round(DMG.dash(10) * 1.5))); const s = newSave(); s.player.hp = 10; expect(firstAid(s, 1.2)).toBe(42);
});
test('壞資料會被擋下', () => {
  const s = newSave(); for (const bad of [{ x: { n: 1, p: 0, c: 0 } }, { dash: { n: 5, p: 1, c: 1 } }, { dash: { n: 999, p: 0, c: 0 } }, { dash: null }, []]) { s.mastery = bad as never; expect(validateSave(s)).toBe('熟練度錯誤'); }
});

import { expect, test } from 'vitest';
import { addItem, count } from '../shared/inventory.ts';
import * as J from '../shared/job.ts';
import { newSave, validateSave } from '../shared/save.ts';

test('等級 3 起可選，第一次免費，轉職扣金幣', () => {
  const s = newSave(); expect(J.chooseJob(s, 'medic')).toMatch('等級 3'); s.player.level = 3;
  expect(J.chooseJob(s, 'medic')).toBeNull(); expect(J.chooseJob(s, 'medic')).toMatch('已經'); expect(J.chooseJob(s, 'hunter')).toMatch('金幣'); expect(s.job).toBe('medic');
  addItem(s.inv, 'token', 60); expect(J.chooseJob(s, 'hunter')).toBeNull(); expect(count(s.inv, 'token')).toBe(10); expect(validateSave(s)).toBeNull();
  (s as { job: string }).job = 'x'; expect(validateSave(s)).toBe('job 錯誤');
});
test('每個職業有兩個不同技能，說明有數字，傷害隨等級提高', () => {
  const all = J.JOB_IDS.flatMap((id) => J.JOBS4[id].powers); expect(new Set(all).size).toBe(10);
  for (const p of all) { expect(J.POWERS[p].cd).toBeGreaterThan(0); expect(J.POWERS[p].text(5)).toMatch(/\d/); }
  for (const f of Object.values(J.DMG)) expect(f(20)).toBeGreaterThan(f(3));
});
test('急救恢復 35% 且不超過上限', () => {
  const s = newSave(); s.player.hp = 20; expect(J.firstAid(s)).toBe(35); expect(s.player.hp).toBe(55); s.player.hp = 90; expect(J.firstAid(s)).toBe(10); expect(J.firstAid(s)).toBe(0);
});

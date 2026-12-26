import { expect, test } from 'vitest';
import * as B from '../shared/branch.ts';
import { addItem, count } from '../shared/inventory.ts';
import { chooseJob, DMG, JOB_IDS, JOBS4, MYSTERY_IDS, POWERS } from '../shared/job.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { bonus } from '../shared/skills.ts';

test('等級 15 開放，只能選自己職業的分支；改選收代幣，轉職會清除', () => {
  const s = newSave(); s.player.level = 14; chooseJob(s, 'warrior'); expect(B.chooseBranch(s, 'berserker')).toMatch('等級 15'); s.player.level = 15;
  expect(B.chooseBranch(s, 'sniper')).toMatch('不符'); expect(B.chooseBranch(s, 'berserker')).toBeNull(); expect(bonus(s, 'melee')).toBeCloseTo(0.12); expect(validateSave(s)).toBeNull();
  expect(B.chooseBranch(s, 'guardian')).toMatch('80'); addItem(s.inv, 'token', 200); expect(B.chooseBranch(s, 'guardian')).toBeNull(); expect(count(s.inv, 'token')).toBe(120); expect(bonus(s, 'melee')).toBe(0);
  chooseJob(s, 'medic'); expect(s.branch).toBeUndefined(); s.branch = 'guardian'; expect(validateSave(s)).toBe('職業進階錯誤');
});
test('每個職業有兩個分支與不重複的技能，傷害隨等級提高', () => {
  const used = JOB_IDS.flatMap((j) => { const b = B.branchesOf(j); expect(b).toHaveLength(j === 'warrior' || j === 'hunter' ? 3 : 2); return [...JOBS4[j].powers, ...b.map((x) => B.BRANCHES[x].power)]; });
  used.push(...MYSTERY_IDS.flatMap((j) => { const b = B.branchesOf(j); expect(b).toHaveLength(j === 'necro' ? 1 : 0); return [...JOBS4[j].powers, ...b.map((x) => B.BRANCHES[x].power)]; }));
  expect(new Set(used).size).toBe(Object.keys(POWERS).length);
  for (const f of Object.values(DMG)) expect(f(20)).toBeGreaterThan(f(15));
});

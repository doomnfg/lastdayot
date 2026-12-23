import { expect, test } from 'vitest';
import { addItem, count } from '../shared/inventory.ts';
import { gainXp, guardAll, healOf, maxHp } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { bonus } from '../shared/skills.ts';
import * as T from '../shared/talent.ts';
import { rng } from '../shared/worldgen.ts';

test('機率合計 100，抽出的比例相符', () => {
  expect(Object.values(T.ODDS).reduce((a, b) => a + b)).toBe(100);
  const R = rng(9), n: Record<string, number> = {}, N = 100000;
  for (let i = 0; i < N; i++) { const g = T.rollGrade(R()); n[g] = (n[g] ?? 0) + 1; }
  for (const g of T.GRADES) expect(Math.abs(n[g] / N * 100 - T.ODDS[g])).toBeLessThan(0.6);
  for (let i = 0; i < 500; i++) expect(['S', 'SS', 'SSS']).toContain(T.rollGrade(R(), true));
});
test('第一次免費直接獲得，之後扣代幣並可選擇', () => {
  const s = newSave(), a = T.rollTalent(s, () => 0.99) as T.Talent; expect(a.g).toBe('C'); expect(s.talent.has).toBe(a);
  expect(T.rollTalent(s)).toMatch('代幣不足'); expect(s.talent.total).toBe(1); addItem(s.inv, 'token', 70);
  const b = T.rollTalent(s, () => 0) as T.Talent; expect(b).toEqual({ id: 'warlord', g: 'SSS' }); expect(count(s.inv, 'token')).toBe(40); expect(s.talent.has).toBe(a); expect(T.rollTalent(s)).toMatch('請先決定'); expect(count(s.inv, 'token')).toBe(40); expect(validateSave(s)).toBeNull();
  T.settleTalent(s, true); expect(s.talent.has).toEqual(b); expect(s.talent.next).toBeUndefined(); expect(bonus(s, 'melee')).toBeCloseTo(0.6);
  T.rollTalent(s, () => 0.99); T.settleTalent(s, false); expect(s.talent.has).toEqual(b);
});
test('第 20 次保底 S 以上', () => {
  const s = newSave(); for (let i = 0; i < 19; i++) { addItem(s.inv, 'token', 30); expect((T.rollTalent(s, () => 0.99) as T.Talent).g).toBe('C'); (T.settleTalent(s, false), delete s.talent.bag); }
  addItem(s.inv, 'token', 30); expect((T.rollTalent(s, () => 0.99) as T.Talent).g).toBe('S'); expect(s.talent.miss).toBe(0);
});
test('每種天賦都有效果，等級愈高愈強', () => {
  const on = (id: string, g: T.Grade) => { const s = newSave(); s.talent.has = { id, g }; return s; };
  for (const id of Object.keys(T.TALENTS)) { const v = T.GRADES.map((g) => T.talentValue({ id, g })); expect([...v].sort((a, b) => a - b)).toEqual(v); expect(T.talentText({ id, g: 'SSS' })).toMatch(/\d/); }
  expect(maxHp(on('giant', 'SSS'))).toBe(220); expect(guardAll(on('bulwark', 'S'))).toBeCloseTo(0.12); expect(healOf(on('healer', 'SS'), 'medkit')).toBe(119);
  const p = on('prodigy', 'SS'); gainXp(p, 10); expect(p.player.xp).toBe(14); expect(bonus(on('wind', 'C'), 'swift')).toBeCloseTo(0.02); expect(bonus(on('wind', 'C'), 'melee')).toBe(0);
});
test('舊存檔補上天賦欄位；拒絕錯誤資料', () => {
  const s = newSave(); delete (s as Partial<typeof s>).talent; expect(validateSave(s)).toBeNull(); upgradeSave(s); expect(s.talent).toEqual(T.newTalent());
  for (const t of [{ miss: 0, total: 0, has: { id: 'x', g: 'S' } }, { miss: 0, total: 0, has: { id: 'wind', g: 'Z' } }, { miss: 0, total: 0, next: { id: 'wind', g: 'S' } }, { miss: -1, total: 0 }]) { const b = newSave(); b.talent = t as T.TalentState; expect(validateSave(b)).toBe('talent 錯誤'); }
});
test('沒選的天賦進天賦庫，可備用、切換與合成', () => {
  const s = newSave(), C = (id: string): T.Talent => ({ id, g: 'C' });
  s.talent = { miss: 0, total: 3, has: C('wind'), next: { id: 'giant', g: 'A' } };
  T.settleTalent(s, true); expect(s.talent.has?.id).toBe('giant'); expect(T.bankOf(s)).toEqual([C('wind')]);
  expect(T.swapTalent(s)).toMatch('還沒有'); expect(T.useTalent(s, 0, 'alt')).toBeNull(); expect(T.bankOf(s)).toEqual([]);
  T.swapTalent(s); expect(s.talent.has?.id).toBe('wind'); expect(s.talent.alt?.id).toBe('giant'); expect(validateSave(s)).toBeNull();
  s.talent.bag = [C('lucky'), C('lucky'), { id: 'wind', g: 'B' }, C('earth')];
  expect(T.fuseTalent(s, [0, 1, 2])).toMatch('相同等級'); expect(T.fuseTalent(s, [0, 0, 1])).toMatch('選 3 個');
  expect(T.fuseTalent(s, [0, 1, 3], () => 0)).toEqual({ id: 'warlord', g: 'B' }); expect(T.bankOf(s)).toHaveLength(2); expect(validateSave(s)).toBeNull();
  s.talent.bag = Array(3).fill({ id: 'wind', g: 'SSS' }); expect(T.fuseTalent(s, [0, 1, 2])).toMatch('最高');
  s.talent.bag = Array(12).fill(C('wind')); addItem(s.inv, 'token', 99); expect(T.rollTalent(s)).toMatch('已滿'); expect(count(s.inv, 'token')).toBe(99);
  s.talent.bag.push(C('wind')); expect(validateSave(s)).toBe('talent 錯誤');
});

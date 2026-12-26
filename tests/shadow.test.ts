import { expect, test } from 'vitest';
import { chooseBranch } from '../shared/branch.ts';
import { addItem } from '../shared/inventory.ts';
import { POWERS, XTRA } from '../shared/job.ts';
import type { PowerId } from '../shared/job.ts';
import { nextLoop } from '../shared/loop.ts';
import * as M from '../shared/mastery.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import * as S from '../shared/shadow.ts';
import { branchBonus } from '../shared/branch.ts';
import { isBoss } from '../shared/zones.ts';

const king = (): SaveData => { const s = newSave(); s.player.level = 30; s.realm = { next: 0, jobs: ['necro'], clear: {} } as never; s.job = 'necro'; expect(chooseBranch(s, 'monarch')).toBeNull(); return s; };
test('死靈法師等級 30 進階暗影君王，附帶起始影子與召喚加成', () => {
  const s = newSave(); s.realm = { next: 0, jobs: ['necro'], clear: {} } as never; s.job = 'necro'; s.player.level = 29; expect(chooseBranch(s, 'monarch')).toMatch('等級 30');
  const k = king(); expect(k.shades).toHaveLength(3); expect(branchBonus(k, 'summon')).toBeCloseTo(0.2); expect(validateSave(k)).toBeNull();
});
test('一般敵人依機率抽取，動物與首領不算，滿員時只換掉更弱的', () => {
  const s = king(); s.shades = []; expect(S.extract(s, 'walker', 0.34)).toBe(true); expect(S.extract(s, 'walker', 0.35)).toBe(false); expect(S.extract(s, 'brute', 0.59)).toBe(true);
  expect(S.extract(s, 'deer', 0)).toBe(false); expect(S.extract(s, 'butcher', 0)).toBe(false);
  while (s.shades.length < S.SHADE.max) S.extract(s, 'walker', 0); expect(S.extract(s, 'walker', 0)).toBe(false); expect(S.extract(s, 'brute', 0)).toBe(true); expect(s.shades).toHaveLength(10); expect(s.shades.filter((t) => t === 'brute')).toHaveLength(2);
  delete s.branch; s.shades = []; expect(S.extract(s, 'walker', 0)).toBe(false);
});
test('每一種首領都能收服；打倒次數決定星級與傷害，進階前打倒的也算', () => {
  const s = newSave(); for (const t of S.LORDS) s.codex.kills[t] = 1; expect(S.lordsOf(s)).toEqual(S.LORDS); expect(S.LORDS.every(isBoss)).toBe(true); expect(S.LORDS.length).toBeGreaterThan(30);
  expect([1, 2, 3, 6, 10, 15, 99].map((n) => { s.codex.kills.butcher = n; return S.starOf(s, 'butcher'); })).toEqual([1, 1, 2, 3, 4, 5, 5]); expect(S.lordDmg(s, 'butcher')).toBeCloseTo(1.5 * 1.4); expect(S.lordDmg(s, 'clown')).toBeCloseTo(1.5);
});
test('最多三名將軍出戰，其餘名額由影子兵補上', () => {
  const s = king(); expect(S.armyOf(s, 4)).toHaveLength(3); expect(S.pickLord(s, 'butcher')).toMatch('還沒有');
  for (const t of ['butcher', 'clown', 'warden', 'titan'] as const) s.codex.kills[t] = 1;
  expect(S.squadOf(s)).toEqual(['titan', 'warden', 'butcher']); expect(S.pickLord(s, 'clown')).toMatch('最多 3'); expect(S.pickLord(s, 'titan')).toBeNull(); expect(S.pickLord(s, 'clown')).toBeNull();
  expect(S.squadOf(s)).toEqual(['warden', 'butcher', 'clown']); expect(S.armyOf(s, 4)).toHaveLength(4); expect(S.armyOf(s, 4).filter(isBoss)).toHaveLength(3); expect(validateSave(s)).toBeNull();
  for (const t of ['warden', 'butcher', 'clown'] as const) S.pickLord(s, t); expect(S.squadOf(s)).toEqual([]); expect(S.armyOf(s, 4).some(isBoss)).toBe(false);
  const d = nextLoop(s); expect(d.shades).toEqual(s.shades); expect(S.lordsOf(d)).toHaveLength(4);
  for (const bad of [{ squad: ['walker'] }, { squad: ['clown', 'clown'] }, { squad: 1 }, { shades: ['clown'] }, { shades: ['x'] }]) expect(validateSave({ ...s, ...bad })).toBe('影子軍團錯誤');
});
test('每個技能都有特化：說明跟著變、有次數上限、重選全退，舊存檔沒有特化欄位也有效', () => {
  for (const id of Object.keys(POWERS) as PowerId[]) {
    const s = newSave(); addItem(s.inv, 'token', 60); s.mastery = { [id]: { n: 120, p: 0, c: 0 } }; expect(validateSave(s)).toBeNull();
    const plain = POWERS[id].text(30, 1, 0); for (let i = 0; i < XTRA[id].max; i++) expect(M.enhance(s, id, 'x')).toBeNull(); expect(M.enhance(s, id, 'x')).toMatch('上限');
    expect(M.extraOf(s, id)).toBeCloseTo(XTRA[id].unit * XTRA[id].max); expect(POWERS[id].text(30, 1, M.extraOf(s, id)), id).not.toBe(plain); expect(M.pointsOf(s, id)).toBe(5 - XTRA[id].max); expect(validateSave(s)).toBeNull();
    expect(M.resetMastery(s, id)).toBeNull(); expect(M.pointsOf(s, id)).toBe(5); expect(M.extraOf(s, id)).toBe(0);
  }
  const s = newSave(); s.mastery = { bones: { n: 120, p: 0, c: 0, x: 4 } }; expect(validateSave(s)).toBe('熟練度錯誤'); s.mastery = { bones: { n: 5, p: 1, c: 0, x: 1 } }; expect(validateSave(s)).toBe('熟練度錯誤');
});

import { describe, expect, it } from 'vitest';
import { ACHS } from '../shared/codex.ts';
import { coolOf } from '../shared/mastery.ts';
import * as R from '../shared/rules.ts';
import { newSave } from '../shared/save.ts';
import { bonus, extra } from '../shared/skills.ts';
import { TITLES, titleBonus, titleText } from '../shared/title.ts';
import { priceOf } from '../shared/village.ts';

const wear = (id?: string) => { const s = newSave(); if (id) { s.codex.got.push(id); s.codex.title = id; } return s; };
describe('稱號效果', () => {
  it('每個稱號都有效果與說明，且沒有多餘的項目', () => {
    expect(Object.keys(TITLES).sort()).toEqual(ACHS.filter((a) => a.title).map((a) => a.id).sort());
    for (const id of Object.keys(TITLES)) expect(titleText(id), id).toMatch(/\d/);
  });
  it('只有配戴中的稱號生效', () => {
    const s = wear(); s.codex.got.push('kill3', 'horde2'); expect(titleBonus(s, 'slayer')).toBe(0);
    s.codex.title = 'kill3'; expect([titleBonus(s, 'slayer'), titleBonus(s, 'guard')]).toEqual([0.14, 0]); s.codex.title = 'horde2'; expect(titleBonus(s, 'slayer')).toBe(0); expect(R.guardAll(s)).toBeCloseTo(0.06);
  });
  it('套用到生命、消耗、冷卻、價格與建材', () => {
    expect(R.maxHp(wear('talent')) - R.maxHp(wear())).toBe(18); expect(bonus(wear('winter'), 'stomach') - bonus(wear(), 'stomach')).toBeCloseTo(0.12); expect(extra(wear('loop'), 'xp') - extra(wear(), 'xp')).toBeCloseTo(0.12);
    expect(priceOf(wear('invest'), 100)).toBe(88); expect(priceOf(wear(), 100)).toBe(100); expect(coolOf(wear('power'), 'dash')).toBeLessThan(coolOf(wear(), 'dash'));
    expect(R.buildCost(wear('build'), 'chest')).toEqual({ wood: 10 }); expect(R.buildCost(wear(), 'chest')).toEqual({ wood: 12 }); expect(R.buildCost(wear('build'), 'robot')).toEqual({ farm_robot: 1 });
  });
});

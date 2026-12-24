import { expect, it } from 'vitest';
import { canEnchant, ENCHANT_IDS, ENCHANTS, enchantsFor, enchantText } from '../shared/enchant.ts';
import { enchant, enchantCost, ENCHANTER, enchanterHere, enchanterIn, enchantLock, nextEnchant } from '../shared/enchanter.ts';
import { gearName } from '../shared/forge.ts';
import { enchantSum } from '../shared/gem.ts';
import { matches, newStack } from '../shared/inventory.ts';
import { LEFT, RIGHT } from '../shared/items.ts';
import { saveSet, wearSet } from '../shared/loadout.ts';
import { precious } from '../shared/recycle.ts';
import { guardAll, maxHp } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { forge, villageDay } from '../shared/village.ts';

const DAY = 1440;
const visit = () => { const s = newSave(); s.time = 12 * 60; while (!enchanterHere(s)) s.time += DAY; s.inv.fill(null); s.inv[0] = { id: 'token', n: 999 }; s.inv[1] = { id: 'parts', n: 50 }; s.inv[2] = { id: 'blueprint', n: 20 }; s.village.rep = 200; return s; };
it('每三天隨機來一天，只在 8 到 22 點；預告的天數正確', () => {
  const s = newSave(), days: number[] = [];
  for (let d = 0; d < 300; d++) { s.time = d * DAY + 720; if (enchanterHere(s)) days.push(villageDay(s)); }
  expect(days.length).toBeGreaterThanOrEqual(99); expect(days.length).toBeLessThanOrEqual(101);
  const gaps = days.slice(1).map((d, i) => d - days[i]); expect(Math.max(...gaps)).toBeLessThanOrEqual(5); expect(new Set(gaps).size).toBeGreaterThan(2);
  const v = visit(), noon = v.time; expect(enchanterIn(v)).toBe(0);
  for (const h of [7, 22, 23, 26]) { v.time = noon + (h - 12) * 60; expect(enchanterHere(v)).toBe(false); }
  for (const h of [3, 7, 12, 23, 27]) for (let d = 0; d < 12; d++) { v.time = noon + d * DAY + (h - 12) * 60; const n = enchanterIn(v), day = villageDay(v); v.time = (day + n - 1) * DAY + 720; expect(villageDay(v)).toBe(day + n); expect(enchanterHere(v)).toBe(true); }
});
it('附魔必定成功；同種升級、換種類保留等級；材料與聲望不足時不變', () => {
  const s = visit(), w = newStack('machete'); s.equip[RIGHT] = w; s.village.rep = 0;
  expect(enchant(s, w, 'flame')).toBeNull(); expect(w.e).toBe('flame1'); expect(enchant(s, w, 'flame')).toMatch('聲望'); s.village.rep = 200;
  expect(enchant(s, w, 'flame')).toBeNull(); expect(enchant(s, w, 'soul')).toBeNull(); expect(w.e).toBe('soul2'); expect(enchant(s, w, 'soul')).toBeNull(); expect(w.e).toBe('soul3');
  expect(enchant(s, w, 'soul')).toMatch('最高'); expect(nextEnchant(w, 'soul')).toBeNull(); expect(enchant(s, w, 'ward')).toMatch('不適合'); expect(validateSave(s)).toBeNull();
  expect(gearName(w)).toContain('〔噬魂 III〕'); expect(matches(w, '噬魂')).toBe(true); expect(precious(w)).toBe(true);
  s.inv.fill(null); expect(enchant(s, w, 'frost')).toMatch('不足'); expect(w.e).toBe('soul3'); s.time += 12 * 60; expect(enchant(s, w, 'frost')).toMatch('離開');
});
it('防具與盾牌附魔計入生命、減傷；拿雙手武器時左手不算', () => {
  const s = visit(), h = newStack('helmet'), b = newStack('iron_shield'); s.equip[0] = h; s.equip[LEFT] = b; const hp = maxHp(s), g = guardAll(s);
  expect(enchant(s, h, 'vigor')).toBeNull(); expect(maxHp(s)).toBe(hp + ENCHANTS.vigor.v[0]); expect(enchant(s, b, 'ward')).toBeNull(); expect(guardAll(s)).toBeGreaterThan(g);
  s.equip[RIGHT] = newStack('bow'); expect(enchantSum(s.equip, 'ward')).toBe(0); expect(enchantCost(s, h, 'thorns').token).toBeLessThan(enchantCost(s, h, 'vigor').token!);
});
it('拒絕無效的附魔；工具與材料不能附魔', () => {
  for (const [id, e] of [['machete', 'ward1'], ['helmet', 'flame1'], ['machete', 'flame4'], ['machete', 'flame0'], ['machete', 'x1'], ['machete', 3], ['wood', 'flame1'], ['machete', 'toString1']] as const) { const s = newSave(); s.inv[0] = { ...newStack(id), e: e as string }; expect(validateSave(s)).not.toBeNull(); }
  expect(canEnchant('wood')).toBe(false); expect(enchantLock(newSave(), newStack('wood'), 'flame')).toMatch('不適合');
  for (const k of ENCHANT_IDS) for (const l of [1, 2, 3]) expect(enchantText(k + l)).toMatch(/\d/); expect([...enchantsFor('machete'), ...enchantsFor('helmet')].sort()).toEqual([...ENCHANT_IDS].sort());
});
it('附魔師可在鐵匠打烊後代為強化', () => {
  const s = visit(), w = newStack('machete'); s.village.story = 1; s.inv[3] = { id: 'iron_bar', n: 50 }; s.time += 9 * 60;
  expect(enchanterHere(s)).toBe(true); expect(ENCHANTER.close).toBeGreaterThan(20); expect(forge(s, w)).toMatch('打烊'); expect(forge(s, w, true)).toBeNull(); expect(w.u).toBe(1);
});
it('預設組分得出不同附魔的同名裝備', () => {
  const s = visit(); s.equip[RIGHT] = { ...newStack('machete'), e: 'flame1' }; saveSet(s, 0); s.inv[5] = s.equip[RIGHT]; s.equip[RIGHT] = { ...newStack('machete'), e: 'frost1' };
  expect(wearSet(s, 0)!.n).toBe(1); expect(s.equip[RIGHT]!.e).toBe('flame1'); expect(validateSave(s)).toBeNull();
});

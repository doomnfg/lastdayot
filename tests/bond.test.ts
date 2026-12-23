import { expect, test } from 'vitest';
import * as A from '../shared/after.ts';
import * as B from '../shared/bond.ts';
import { hordeOf } from '../shared/events.ts';
import { addItem, count } from '../shared/inventory.ts';
import { endingKeys } from '../shared/plot.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { bonus, extra } from '../shared/skills.ts';
import { healPrice, heal, priceOf, shopGoods } from '../shared/village.ts';

const rich = () => { const s = newSave(); s.inv.fill(null); return s; };
test('每種結局都有對應的影響', () => { expect(Object.keys(A.AFTER).sort()).toEqual([...endingKeys].sort()); });
test('舊存檔依達成過的結局補上影響，目前主線的結局優先', () => {
  const s = newSave(); s.ends = ['raven:home', 'raven:debt']; s.plot = { id: 'raven', ch: 5, prog: [1], picks: {}, end: 'home' };
  upgradeSave(s); expect(s.after?.raven?.end).toBe('home'); expect(validateSave(s)).toBeNull(); expect(extra(newSave(), 'guard')).toBe(0);
});
test('結局影響：物資、屍潮、診所、物價與阿辰修補', () => {
  const s = rich(); s.time = 1440 * 5 + 480;
  A.setAfter(s, 'cure', 'ark'); expect(A.dueGifts(s)).toEqual([]); s.time += 1440 * 4; expect(A.dueGifts(s)).toHaveLength(1); expect(A.dueGifts(s)).toEqual([]);
  const base = hordeOf(s, 1); A.setAfter(s, 'cure', 'ash'); expect(hordeOf(s, 1)).toBeLessThan(base);
  A.setAfter(s, 'cure', 'dawn'); expect(shopGoods(s, 'clinic').some((o) => o.id === 'serum')).toBe(true);
  A.setAfter(s, 'cure', 'blood'); s.player.hp = 20; expect(healPrice(s)).toBeGreaterThan(0); expect(heal(s)).toBeNull(); expect(s.player.hp).toBeGreaterThan(90);
  const p = priceOf(s, 100); A.setAfter(s, 'raven', 'crown'); expect(priceOf(s, 100)).toBe(Math.round(p * 1.1));
  A.setAfter(s, 'raven', 'home'); s.builds.push({ id: 1, t: 'wall', x: 0, z: 0, dir: 0, tier: 0, hp: 5 }); s.time += 60; expect(A.chenFix(s)).toBe(true); expect(s.builds[0].hp).toBeGreaterThan(5);
  expect(validateSave(s)).toBeNull();
});
test('聊天與送禮每天一次，喜歡的禮物加更多', () => {
  const s = rich(); expect(B.talk(s, 'smith')).toMatchObject({ n: B.POINTS.talk }); expect(B.talk(s, 'smith')).toBe('今天已經聊過了');
  expect(B.gift(s, 'smith', 'parts')).toMatch(/不足/); expect(B.gift(s, 'smith', 'water')).toMatch(/沒有興趣/);
  addItem(s.inv, 'parts', 1); expect(B.gift(s, 'smith', 'parts')).toMatchObject({ n: B.POINTS.love }); expect(count(s.inv, 'parts')).toBe(0);
  addItem(s.inv, 'parts', 1); expect(B.gift(s, 'smith', 'parts')).toBe('今天已經送過禮了'); s.time += 1440; expect(typeof B.gift(s, 'smith', 'parts')).toBe('object');
  expect(validateSave(s)).toBeNull();
});
test('委託、折扣、私下交易與五顆心的信物', () => {
  const s = rich(); expect(B.errandStart(s, 'store')).toBe('交情還不夠');
  s.bond = { store: { ...B.bondOf(s, 'store'), n: B.HEARTS[3] } };
  expect(B.errandStart(s, 'store')).toBeNull(); expect(B.bondKill(s, 'walker')).toEqual([]); B.bondKill(s, 'screamer'); expect(B.errandReady(s, 'store')).toBe(false); B.bondKill(s, 'screamer');
  expect(typeof B.errandClaim(s, 'store')).toBe('object'); expect(B.bondOf(s, 'store').task).toBe(1); expect(count(s.inv, 'token')).toBe(15);
  expect(B.dealBuy(s, 'store')).toBeNull(); expect(B.dealBuy(s, 'store')).toBe('今天已經買過了');
  expect(priceOf(s, 100, 'store')).toBeLessThan(priceOf(s, 100));
  const was = bonus(s, 'scavenge'); s.bond!.store!.n = B.HEARTS[5]; expect(bonus(s, 'scavenge')).toBeCloseTo(was + 0.1); expect(validateSave(s)).toBeNull();
  s.bond!.store!.n = 9999; expect(validateSave(s)).toBe('好感錯誤');
});
test('NPC 資料完整', () => { for (const id of B.BOND_IDS) { expect(B.BONDS[id].lines).toHaveLength(6); expect(new Set([...B.BONDS[id].love, ...B.BONDS[id].like]).size).toBe(6); } });

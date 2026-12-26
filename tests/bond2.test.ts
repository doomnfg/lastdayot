import { expect, test } from 'vitest';
import { armGain, feeOf, pointMax } from '../shared/academy.ts';
import * as A from '../shared/adventure.ts';
import { AUCTION, feeRate, tomorrow } from '../shared/auction.ts';
import { blessMin } from '../shared/bless.ts';
import * as B from '../shared/bond.ts';
import { extraChest } from '../shared/bosschest.ts';
import { isCharm } from '../shared/charms.ts';
import { ACHS } from '../shared/codex.ts';
import { DREAM_TIME, dreamMin } from '../shared/dream.ts';
import { TIERS, townTier } from '../shared/growth.ts';
import { INN_PRICE, innPrice } from '../shared/inn.ts';
import { count } from '../shared/inventory.ts';
import { isItem, item } from '../shared/items.ts';
import { gainMastery, masteryOf } from '../shared/mastery.ts';
import { mealMin } from '../shared/meal.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { bonus, extra } from '../shared/skills.ts';
import { titleText } from '../shared/title.ts';
import * as T from '../shared/town.ts';
import { dayGain, rateOf } from '../shared/townbank.ts';
import { ZONES } from '../shared/zones.ts';

const NEW: B.BondId[] = ['master', 'judge', 'inn', 'dealer', 'baker', 'scholar', 'banker', 'priest', 'auctioneer'];
const hearts = (s: ReturnType<typeof newSave>, id: B.BondId, h: number) => { (s.bond ??= {})[id] = { ...B.bondOf(s, id), n: B.HEARTS[h] }; };
const town = (tier: number) => { const s = newSave(); s.inv.fill(null); s.village.fund = 30; s.village.lv = { chief: 2, store: 2, smith: 2, clinic: 2, tavern: 2 }; if (tier < 2) { s.village.fund = 0; s.village.lv = {}; } return s; };

test('新的九位：資料完整，禮物與交易不含限定物，要打的敵人出現在一般地圖或商路', () => {
  expect(B.BOND_IDS).toHaveLength(16); const ban = ['keycard', 'lab_card', 'star_scroll', 'treasure_map', 'curio'];
  const foes = new Set(Object.values(ZONES).flatMap((z) => Object.keys(z.enemies))); foes.add('raider');
  for (const id of NEW) {
    const d = B.BONDS[id]; expect(d.lines).toHaveLength(6); expect(new Set(d.lines).size).toBe(6); expect(d.tasks).toHaveLength(2); expect(d.tasks[0].bring).toBeTruthy(); expect(d.tasks[1].kill).toBeTruthy(); expect(d.perks!.length).toBeGreaterThan(0); expect(d.at).toBeTruthy();
    for (const g of [...d.love, ...d.like]) { expect(isItem(g), g).toBe(true); expect(ban.includes(g) || isCharm(g) || item(g).cat === '貨幣', `${id} ${g}`).toBe(false); }
    for (const t of d.tasks) { expect(isItem(t.item[0])).toBe(true); for (const k of Object.keys(t.bring ?? {})) expect(isItem(k), k).toBe(true); if (t.kill) expect(foes.has(t.kill[0]), t.kill[0]).toBe(true); }
  }
});
test('鎮與城才認識的人；舊存檔沒有新欄位也有效', () => {
  const s = newSave(); expect(validateSave(s)).toBeNull(); expect(B.heartsOf(s, 'baker')).toBe(0); expect(townTier(s)).toBe(0); expect(['baker', 'scholar', 'banker', 'priest', 'auctioneer'].some((id) => B.known(s, id as B.BondId))).toBe(false); expect(['master', 'judge', 'inn', 'dealer'].every((id) => B.known(s, id as B.BondId))).toBe(true);
  const c = town(2); expect(TIERS).toHaveLength(3); if (townTier(c) === 2) expect(NEW.every((id) => B.known(c, id))).toBe(true); else throw Error('測試用的城沒有升到第二階');
  for (const id of NEW) hearts(c, id, 5); expect(validateSave(c)).toBeNull(); (c.bond as Record<string, unknown>).nobody = { ...B.bondOf(c, 'inn') }; expect(validateSave(c)).toBe('好感錯誤');
});
test('五顆心的信物都接到實際計算', () => {
  const s = town(2), a = town(2); for (const id of NEW) hearts(s, id, 5);
  expect(mealMin(s, 'herb_tea')).toBeGreaterThan(mealMin(a, 'herb_tea')); expect(dreamMin(s)).toBe(DREAM_TIME * 1.25); expect(feeRate(a)).toBe(AUCTION.fee); expect(feeRate(s)).toBe(0.06);
  expect(extra(s, 'regen') - extra(a, 'regen')).toBeCloseTo(0.2); expect(B.bondBonus(s, 'boss')).toBe(0.04); expect(B.bondBonus(s, 'coin')).toBe(0.06);
  expect(extraChest(a, () => 0.01)).toEqual([]); expect(extraChest(s, () => 0.01).length).toBeGreaterThan(0); expect(extraChest(s, () => 0.06)).toEqual([]);
  const job = A.jobOf(s.adv.board[0] ?? (A.refreshBoard(s), s.adv.board[0])), p = A.prizeOf(s.adv, job), q = A.prizeOf(s.adv, job, B.bondBonus(s, 'guild')); expect(q.xp).toBe(Math.round(p.xp * 1.08) || q.xp); expect(q.xp).toBeGreaterThan(p.xp); expect(q.token).toBe(p.token);
  for (let i = 0; i < 10; i++) gainMastery(s, 'roar', 1); expect(masteryOf(s, 'roar').n).toBe(11); expect(validateSave(s)).toBeNull();
  expect(armGain(s, 'slash')).toBeGreaterThanOrEqual(armGain(a, 'slash')); expect(bonus(s, 'swift')).toBe(bonus(a, 'swift'));
});
test('三顆心與五顆心的店鋪好處', () => {
  const s = town(2), a = town(2); for (const id of NEW) hearts(s, id, 3);
  expect(T.freeLeft(a)).toBe(1); expect(T.freeLeft(s)).toBe(2); expect(T.bakeFree(s)).toBeNull(); expect(T.bakeFree(s)).toBeNull(); expect(T.bakeFree(s)).toBe('今天已經試吃過了');
  expect(feeOf(s, 100)).toBeLessThan(feeOf(a, 100) * 0.85); expect(pointMax(s)).toBe(pointMax(a)); hearts(s, 'scholar', 5); expect(pointMax(s)).toBe(pointMax(a) + 1);
  expect(innPrice(a)).toBeLessThanOrEqual(INN_PRICE); expect(innPrice(s)).toBeLessThan(innPrice(a)); expect(A.judgeFee(a)).toBe(A.JUDGE.fee); expect(A.judgeFee(s)).toBe(4);
  expect(blessMin(a)).toBe(1440); expect(blessMin(s)).toBe(1800); expect(rateOf(a).day).toBe(10); expect(dayGain(a, 500)).toBe(5); expect(dayGain(s, 500)).toBe(6); expect(dayGain(s, 5000)).toBe(12);
  expect(tomorrow(a)).toBeNull(); expect(tomorrow(s)).toBeTruthy(); const had = count(s.inv, 'token'); expect(T.treat(a)).toBe('三顆心後開放'); expect(T.treat(s)).toBeNull(); expect(count(s.inv, 'token')).toBe(had + T.TREAT); expect(T.treat(s)).toBe('今天領過了'); expect(validateSave(s)).toBeNull();
});
test('公會長換告示板：每天一次，已接下的不變', () => {
  const s = town(0); A.refreshBoard(s); expect(A.swapBoard(s)).toBe('公會長三顆心後開放'); hearts(s, 'master', 3); const was = [...s.adv.board]; A.takeJob(s, was[0]); const mine = structuredClone(s.adv.list);
  expect(A.swapBoard(s)).toBeNull(); expect(s.adv.board).not.toEqual(was); expect(s.adv.list).toEqual(mine); expect(s.adv.board).not.toContain(mine[0]?.id); expect(A.swapBoard(s)).toBe('今天換過了'); expect(validateSave(s)).toBeNull();
  s.time += 1440; A.refreshBoard(s); expect(A.swapLock(s)).toBeNull();
});
test('全村的家人：阿辰不列入', () => {
  const a = ACHS.find((x) => x.id === 'family')!, s = town(2); expect(B.FAMILY).toHaveLength(15); expect(a.n).toBe(15); expect(titleText('family')).toBeTruthy(); for (const id of B.FAMILY) hearts(s, id, 5); expect(a.val(s)).toBe(15); hearts(s, 'baker', 4); expect(a.val(s)).toBe(14);
});

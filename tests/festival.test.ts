import { doTrade, tradeOffers } from '../shared/events.ts';
import { MACHINES, spin } from '../shared/slots.ts';
import { expect, test } from 'vitest';
import * as F from '../shared/festival.ts';
import { addItem, count } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { MOVES } from '../shared/moves.ts';
import { stock } from '../shared/stock.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { bonus, extra } from '../shared/skills.ts';
import { ENEMIES } from '../shared/zones.ts';
const tw = (y: number, m: number, d: number, h = 12) => Date.UTC(y, m - 1, d, h - 8);
test('節日依台灣日期開始與結束', () => {
  const on = (y: number, m: number, d: number, h?: number) => F.festAt(tw(y, m, d, h))?.id ?? null;
  expect(on(2026, 12, 17, 23)).toBeNull(); expect(on(2026, 12, 18, 0)).toBe('xmas'); expect(on(2026, 12, 28, 23)).toBe('xmas'); expect(on(2026, 12, 29, 0)).toBe('newyear'); expect(on(2027, 1, 5, 23)).toBe('newyear'); expect(on(2027, 1, 6, 0)).toBeNull();
  expect(on(2027, 2, 5)).toBe('lunar'); expect(on(2027, 2, 20)).toBe('lunar'); expect(on(2027, 6, 9)).toBe('dragon'); expect(on(2027, 9, 15)).toBe('moon'); expect(on(2027, 10, 31)).toBe('hallow'); expect(on(2027, 7, 1)).toBeNull();
  for (let y = 2026; y < 2035; y++) { const l = F.upcoming(tw(y, 1, 6), 6); expect(new Set(l.map((f) => f.id)).size, `${y}`).toBe(6); l.reduce((a, b) => { expect(b.from).toBeGreaterThan(a.to); return b; }); }
});
test('活動資料完整', () => { for (const id of F.FEST_IDS) { const d = F.FESTS[id]; expect(ENEMIES[d.boss].name).toBe(d.bossName); expect(ENEMIES[d.boss].tier).toBe('boss'); expect(MOVES[d.boss]!.length).toBeGreaterThan(1); expect(item(d.hat).equip).toBe('head'); expect(item(d.food).use).toBeTruthy(); } });
test('每日禮物、兌換上限、加成與跨年度重置', () => {
  const s = newSave(), t = tw(2026, 12, 23); s.inv.fill(null); expect(F.syncFest(s, t)).toBe(true); expect(F.syncFest(s, t)).toBe(false); expect(extra(s, 'xp')).toBe(0.25);
  expect(F.claimGift(s, t, 0)).toContainEqual(['candy_cane', 10]); expect(F.claimGift(s, t)).toMatch('領過'); expect(F.giftReady(s, tw(2026, 12, 24, 0))).toBe(true);
  expect(F.festBuy(s, 0)).toBe('數量不足'); addItem(s.inv, 'candy_cane', 100); expect(F.festBuy(s, 0)).toBeNull(); expect(F.festBuy(s, 0)).toBe('已經換完了'); expect(count(s.inv, 'santa_hat')).toBe(1); expect(validateSave(s)).toBeNull();
  const full = structuredClone(s); full.inv = full.inv.map((x) => x ?? { id: 'wood', n: 20 }); full.fest!.gift = 0; full.inv = full.inv.map((x) => (x!.id === 'medkit' || x!.id === 'gingerbread' ? { id: 'wood', n: 20 } : x)); const before = structuredClone(full.inv); expect(F.claimGift(full, t, 0)).toBe('背包已滿'); expect(full.inv).toEqual(before);
  F.syncFest(s, tw(2026, 12, 30)); expect(s.fest!.id).toBe('newyear'); expect(bonus(s, 'ranged')).toBeCloseTo(0.15); F.syncFest(s, tw(2027, 1, 20)); expect(extra(s, 'ranged')).toBe(0); expect(F.festBuy(s, 1)).toMatch('結束');
  F.syncFest(s, tw(2027, 12, 20)); expect(s.fest!.used).toEqual([]); expect(validateSave(s)).toBeNull();
});
test('活動代幣以背包加儲物箱合計，先用背包，失敗時全部退回', () => {
  const s = newSave(); s.inv.fill(null); F.syncFest(s, tw(2026, 12, 23));
  const box = Array(20).fill(null); s.builds.push({ id: 1, t: 'chest', x: 0, z: 0, dir: 0, tier: 0, hp: 100, box });
  addItem(s.inv, 'candy_cane', 10); addItem(box, 'candy_cane', 35); expect(stock(s, 'candy_cane')).toBe(45);
  const full = structuredClone(s); full.inv = full.inv.map((x) => x ?? { id: 'wood', n: 20 }); full.inv[0]!.n = 50; const was = structuredClone(full); expect(F.festBuy(full, 0)).toBe('背包已滿'); expect(full).toEqual(was);
  expect(F.festBuy(s, 0)).toBeNull(); expect([count(s.inv, 'candy_cane'), count(box, 'candy_cane'), count(s.inv, 'santa_hat')]).toEqual([0, 5, 1]); expect(F.festBuy(s, 1)).toBe('數量不足');
  expect(validateSave(s)).toBeNull();
});
test('商人與拉霸機也以背包加儲物箱合計；不在避難所時只算背包', () => {
  const s = newSave(); s.inv.fill(null); s.time = 2 * 1440 + 12 * 60;
  const box = Array(20).fill(null); s.builds.push({ id: 1, t: 'chest', x: 0, z: 0, dir: 0, tier: 0, hp: 100, box });
  const day = [1, 2, 3, 4, 5, 6, 7, 8].filter((d) => { s.time = (d - 1) * 1440 + 12 * 60; return doTrade(s, 0) !== '商人已經離開了'; }); expect(day.length).toBeGreaterThan(1);
  for (const d of day) {
    s.time = (d - 1) * 1440 + 12 * 60; s.inv.fill(null); box.fill(null);
    const o = tradeOffers(d)[0]; addItem(s.inv, o.give, 1); addItem(box, o.give, o.giveN - 1);
    expect(doTrade(s, 0), `${d}`).toBeNull(); expect([count(s.inv, o.give), count(box, o.give), count(s.inv, o.get)]).toEqual([0, 0, o.getN]);
  }
  s.inv.fill(null); box.fill(null); addItem(box, 'token', 10); expect(typeof spin(s, 2, 0.99)).toBe('object'); expect(count(box, 'token')).toBe(0);
  addItem(box, 'token', 10); s.player.zone = 'village'; expect(spin(s, 2, 0.99)).toBe(`需要 ${MACHINES[2].bet} 枚代幣`); expect(validateSave(s)).toBeNull();
});
test('兌換清單：每個節慶 19 項、不重複組合、順序與舊紀錄相容，全部換完仍是有效存檔', () => {
  for (const id of F.FEST_IDS) {
    const d = F.FESTS[id], w = F.waresOf(d); expect(w.length, id).toBe(19); expect(w.slice(0, 6).map((x) => x.id)).toEqual([d.hat, d.food, 'medkit', 'blueprint', 'skill_book', 'token']); expect(w.filter((x) => x.own).length).toBe(7);
    const s = newSave(); F.syncFest(s, tw(2026, 12, 23)); s.fest!.id = id; s.fest!.used = [1, 0, 0, 0, 2, 0];
    w.forEach((x, i) => { for (let k = s.fest!.used[i] ?? 0; k < x.max; k++) { s.inv.fill(null); addItem(s.inv, d.coin, x.price); expect(F.festBuy(s, i), `${id} ${x.id}`).toBeNull(); expect(count(s.inv, x.id), x.id).toBe(x.n); expect(validateSave(s), x.id).toBeNull(); } s.inv.fill(null); addItem(s.inv, d.coin, 200); expect(F.festBuy(s, i)).toBe('已經換完了'); });
    expect(s.fest!.used).toEqual(w.map((x) => x.max));
  }
});

import { expect, test } from 'vitest';
import * as F from '../shared/festival.ts';
import { addItem, count } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { MOVES } from '../shared/moves.ts';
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

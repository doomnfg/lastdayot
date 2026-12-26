import { expect, test } from 'vitest';
import { addItem, newStack } from '../shared/inventory.ts';
import { newSave, validateSave } from '../shared/save.ts';
import * as S from '../shared/siege.ts';
import * as V from '../shared/village.ts';

const rich = () => { const s = newSave(); s.time = 1440 * 4 + 600; s.village.rep = 400; s.village.story = 2; s.inv = Array(15).fill(null); s.equip[3] = newStack('large_bag'); s.inv = Array(25).fill(null); for (const [id, n] of [['token', 500], ['plank', 60], ['brick', 80], ['iron_bar', 60], ['parts', 40]] as const) addItem(s.inv, id, n); return s; };
test('投資店鋪：條件、費用與上限', () => {
  const s = newSave(); expect(V.invest(s, 'store').err).toMatch('聲望'); s.village.rep = 50; expect(V.invest(s, 'store').err).toBe('材料不足');
  const r = rich(); expect(V.invest(r, 'store').rep).toBe(20); expect(V.shopLv(r, 'store')).toBe(1); V.invest(r, 'store'); expect(V.shopLv(r, 'store')).toBe(2); expect(V.invest(r, 'store').err).toMatch('萬寶閣'); expect(validateSave(r)).toBeNull();
  r.village.lv = { store: 4 }; expect(validateSave(r)).toBe('village 錯誤');
});
test('投資不會打亂當天的貨單，並追加商品', () => {
  for (let d = 1; d < 40; d++) {
    const a = V.offersOf('store', d), b = V.offersOf('store', d, 2); expect(b.slice(0, a.length)).toEqual(a); expect(b).toHaveLength(a.length + 4); expect(new Set(b.map((o) => o.id)).size).toBe(b.length);
    expect(V.donationsOf(d, 2).slice(0, 3)).toEqual(V.donationsOf(d)); expect(V.donationsOf(d, 2)).toHaveLength(5);
  }
  expect(V.offersOf('clinic', 1, 2).map((o) => o.id)).toEqual(expect.arrayContaining(['medic_cap', 'medic_coat', 'medic_gloves', 'medic_shoes']));
});
test('鐵匠鋪：折扣與重鑄', () => {
  const s = rich(), st = { ...newStack('pistol'), a: ['leech', 'crit'] }; expect(V.recast(s, st)).toMatch('最高級'); expect(V.forgeCost(s, 0).token).toBe(15);
  s.village.lv = { smith: 2 }; expect(V.forgeCost(s, 0).token).toBe(12); expect(V.recast(s, newStack('helmet'))).toMatch('武器');
  const was = st.a.join(); expect(V.recast(s, st)).toBeNull(); expect(st.a).toHaveLength(2); expect(st.a.join()).not.toBe(was); const plain = newStack('machete'); V.recast(s, plain); expect(plain.a).toHaveLength(1);
});
test('房屋耐久與弓手隨投資增加', () => { const s = rich(); expect(S.houseHp(s, 'chief')).toBe(500); s.village.lv = { chief: 2 }; expect(S.houseHp(s, 'chief')).toBe(750); expect(S.archers(s)).toBe(3); });
test('村莊遇襲：時限、每次只能支援一次與獎勵', () => {
  const days = Array.from({ length: 300 }, (_, i) => i + 1).filter((d) => S.raidAt(d) !== null); expect(days.length).toBeGreaterThan(70); expect(days.length).toBeLessThan(135);
  const s = rich(), day = days[3], at = S.raidAt(day)!; s.time = at - 1; expect(S.raidNow(s)).toBeNull(); s.time = at; expect(S.raidNow(s)).toEqual({ day, left: S.RAID_LAST, diff: 0 });
  s.village.story = 1; expect(S.raidNow(s)).toBeNull(); s.village.story = 2; s.player.level = 16; expect(S.raidNow(s)!.diff).toBe(2); s.time = at + S.RAID_LAST; expect(S.raidNow(s)).toBeNull(); s.time = at + 60; V.useToday(s, 'raid'); expect(S.raidNow(s)).toBeNull();
  const rep = s.village.rep, r = S.claimRaid(s, 1, 'A'); expect(s.village.rep - rep).toBe(S.RAID[1].rep); expect(r.first).toBe(false); expect(s.codex.tally.raid).toBe(1); expect(s.village.best).toBeUndefined(); expect(S.startSiege(s, 0)).toBeNull(); expect(validateSave(s)).toBeNull();
});

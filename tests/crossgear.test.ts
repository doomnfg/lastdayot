import { expect, test } from 'vitest';
import { crossCost, crossLeft, crossLog, crossTrade, DEALS, dealsOf } from '../shared/crosstrade.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { isItem, item } from '../shared/items.ts';
import { yields } from '../shared/recycle.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { villageDay } from '../shared/village.ts';

test('每天都有 2 把武器與 2 件防具，四個世界各一件；分解賺不回來', () => {
  const arms = new Set<string>(), wear = new Set<string>(), marks = new Set<string>();
  for (let d = 0; d < 400; d++) {
    const all = dealsOf(d), g = all.slice(4); expect(all).toHaveLength(DEALS); expect(g.map((x) => x.kind)).toEqual(['arm', 'arm', 'wear', 'wear']); expect(new Set(g.map((x) => x.w)).size).toBe(4);
    expect(dealsOf(d)).toEqual(all); const got = all.map((x) => x.get).filter((id) => item(id).cat !== '醫療'); expect(new Set(got).size, '同一天不重複').toBe(got.length);
    for (const x of g) {
      expect(item(x.get).cat).toBe(x.kind === 'arm' ? '武器' : '防具'); expect(x.stock).toBe(1); expect(Object.keys(x.want).every(isItem)).toBe(true); (x.kind === 'arm' ? arms : wear).add(x.get); x.a?.forEach((k) => marks.add(k));
      if (x.kind === 'arm') expect(x.a).toHaveLength(1);
      for (const [id, n] of yields(newStack(x.get)) ?? []) if (id === 'rift_shard') expect(n).toBeLessThan(x.want.rift_shard!);
    }
  }
  expect(arms.size).toBe(4); expect(wear.size).toBe(16); expect(marks.size).toBeGreaterThan(5);
});
test('換到的武器帶詞綴；每件一次；背包滿不扣材料；舊的交易紀錄照樣能用', () => {
  const s = newSave(), day = villageDay(s), deals = dealsOf(day); s.inv = Array(80).fill(null); s.cross = { day, used: [1, 0, 0, 0], total: 5 }; expect(crossLeft(s, 0)).toBe(deals[0].stock - 1);
  s.inv.length = newSave().inv.length;
  for (const i of [4, 5, 6, 7]) {
    s.inv.fill(null); const c = crossCost(s, deals[i]); for (const [id, n] of Object.entries(c)) addItem(s.inv, id, n!, 20);
    expect(crossTrade(s, i)).toBeNull(); const st = s.inv.find((x) => x?.id === deals[i].get)!; expect(st.n).toBe(1); expect(st.a).toEqual(deals[i].a); expect(count(s.inv, 'rift_shard')).toBe(0); expect(crossTrade(s, i)).toContain('換夠'); expect(validateSave(s)).toBeNull();
  }
  expect(s.cross).toEqual({ day, used: [1, 0, 0, 0, 1, 1, 1, 1], total: 9 });
  delete s.cross; const c = crossCost(s, deals[4]); s.inv = s.inv.map(() => newStack('machete')); Object.entries(c).forEach(([id, n], i) => { s.inv[i] = { ...newStack(id), n: n! + 1 }; });
  const before = structuredClone(s.inv); expect(crossTrade(s, 4)).toBe('背包已滿'); expect(s.inv).toEqual(before); expect(crossLog(s).total).toBe(0);
});

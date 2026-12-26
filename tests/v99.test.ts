import { describe, expect, it } from 'vitest';
import * as A from '../shared/auction.ts';
import * as B from '../shared/bless.ts';
import { chestBonus, extraChest } from '../shared/bosschest.ts';
import { ACHS } from '../shared/codex.ts';
import { free, fuse, fuseLock, fusePlan } from '../shared/fuse.ts';
import { count, newStack } from '../shared/inventory.ts';
import type { ItemId } from '../shared/items.ts';
import { nextLoop } from '../shared/loop.ts';
import { gainOf } from '../shared/mastery.ts';
import { recipeById, RECIPES } from '../shared/recipes.ts';
import * as R from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { SaveData } from '../shared/save.ts';
import { extra } from '../shared/skills.ts';
import { stock } from '../shared/stock.ts';
import { rng } from '../shared/worldgen.ts';

const rec = (id: string) => RECIPES.find((r) => r.out === id) ?? recipeById.get(id)!;
const city = (token = 999) => { const s = newSave(); s.time = 4 * 1440 + 660; s.village.tier = 2; s.village.fund = 30; s.player.level = 30; s.inv.fill(null); if (token) s.inv[0] = { id: 'token', n: token }; return s; };
const bag = (list: [string, number][], token = 999) => { const s = city(token); list.forEach(([id, n], i) => { s.inv[i + 1] = { id: id as ItemId, n }; }); return s; };
const gems = (s: SaveData) => ['ruby1', 'ruby2', 'ruby3', 'sapphire1', 'sapphire2', 'sapphire3', 'token'].map((id) => stock(s, id));

describe('寶石一鍵合成', () => {
  it('結果、統計與逐次製作一致，餘數不動', () => {
    const list: [string, number][] = [['ruby1', 20], ['ruby2', 2], ['sapphire1', 8]];
    const a = bag(list), b = bag(list), p = fusePlan(a, 3), r = fuse(a, 3, () => 0.99); expect(r.err).toBeUndefined(); expect(r.made).toHaveLength(p.n);
    for (const x of r.made) expect(R.craft(b, rec(x.out), 0.99, 0.99, 0.99)).toBeNull();
    expect(gems(a)).toEqual(gems(b)); expect(a.stats.crafted).toEqual(b.stats.crafted); expect(gems(a).slice(0, 3)).toEqual([2, 2, 2]); expect(gems(a).slice(3, 6)).toEqual([2, 2, 0]); expect(gems(a)[6]).toBe(999 - p.coin); expect(validateSave(a)).toBeNull();
    const c = bag([['ruby1', 7], ['ruby2', 6]]); fuse(c, 2, () => 0.99); expect(gems(c).slice(0, 3)).toEqual([1, 8, 0]);
  });
  it('省料的機率和逐次製作相同', () => {
    const a = bag([['ruby1', 30]]), b = bag([['ruby1', 30]]); a.skills.thrift = b.skills.thrift = 5; const roll = rng(7), rolls: number[] = [], r = fuse(a, 2, () => { const v = roll(); rolls.push(v); return v; });
    rolls.forEach((v) => R.craft(b, rec('ruby2'), v, 0.99, 0.99)); expect(r.saved).toBeGreaterThan(0); expect(gems(a)).toEqual(gems(b));
  });
  it('錢不夠時五種輪流；現成的精緻先合成完美', () => {
    const s = bag([['ruby1', 9], ['sapphire1', 9]], 35), p = fusePlan(s, 2); expect([p.n, p.want, p.coin]).toEqual([3, 6, 30]); expect(p.rows.map((x) => x.to2)).toEqual([2, 1]);
    const t = bag([['ruby1', 9], ['ruby2', 3]], 50); expect(fusePlan(t, 3).rows[0]).toMatchObject({ to3: 1, to2: 1 }); expect(fuseLock(bag([['ruby1', 9]], 5), 2)).toMatch('金幣不足'); expect(fuseLock(bag([['ruby1', 2]]), 2)).toMatch('3 顆'); const low = bag([['ruby1', 9]]); low.player.level = 3; expect(fuseLock(low, 2)).toMatch('等級');
  });
  it('鎖定的格子不使用，也不收新的寶石', () => {
    const s = bag([['ruby1', 6], ['ruby1', 9], ['ruby2', 4]]); s.inv[2]!.k = 1; s.inv[3]!.k = 1; expect(free(s, 'ruby1')).toBe(6); fuse(s, 2, () => 0.99);
    expect(s.inv[2]).toEqual({ id: 'ruby1', n: 9, k: 1 }); expect(s.inv[3]).toEqual({ id: 'ruby2', n: 4, k: 1 }); expect(stock(s, 'ruby2')).toBe(6); expect(validateSave(s)).toBeNull();
  });
  it('放不下時整批取消，什麼都沒少', () => {
    const s = bag([['ruby1', 7]], 999); s.inv = s.inv.slice(0, 2); s.inv[0] = { id: 'token', n: 999 }; s.player.zone = 'forest'; const was = structuredClone(s), r = fuse(s, 2, () => 0.99); expect(r.err).toMatch('放不下'); expect(r.made).toEqual([]); expect(s).toEqual(was);
  });
  it('在家會用到箱子裡的寶石；在外面不會', () => {
    const s = bag([]); s.player.zone = 'home'; s.builds.push({ id: s.nextId++, t: 'chest', x: 2, z: 2, r: 0, hp: 100, box: [{ id: 'ruby1', n: 6 }, null] } as never); expect(fusePlan(s, 2).n).toBe(2); s.player.zone = 'forest'; expect(fusePlan(s, 2).n).toBe(0);
  });
});

describe('拍賣會會員', () => {
  it('賣出算成交價、買進算付出的錢，流標不計，當天就多名額', () => {
    let sold = 0, back = 0;
    for (let k = 0; k < 60; k++) {
      const s = city(); s.inv[1] = newStack('rifle'); const r = A.consign(s, A.offersFor(s)[0].key, k % 2 ? 1.25 : 0.5, rng(k)); if ('err' in r) throw new Error(r.err);
      expect(A.soldSum(s)).toBe(r.price); expect(A.boughtSum(s)).toBe(0); if (r.price) { sold++; expect(count(s.inv, 'rifle')).toBe(0); } else back++;
    }
    expect(sold).toBeGreaterThan(20); expect(back).toBeGreaterThan(0);
    const s = city(); expect(A.consignLeft(s)).toBe(2); s.village.auc = { sold: 950, bought: 0 }; expect(A.winLot(s, newStack('rifle'), 50)).toBeNull(); expect([A.boughtSum(s), A.memberOf(s), A.consignLeft(s)]).toEqual([50, 1, 3]);
    expect([0, 999, 1000, 3000, 8000, 20000].map((n) => { s.village.auc = { sold: 0, bought: n }; return A.consignCap(s); })).toEqual([2, 2, 3, 4, 5, 6]); expect(validateSave(s)).toBeNull();
    expect(ACHS.find((a) => a.id === 'aucvip')!.val(s)).toBe(20000); expect(nextLoop(s).village.auc).toBeUndefined();
  });
  it('買回再賣不能無限累積：每件拍品每天一次，委託件數有上限', () => {
    const s = city(999); s.village.auc = { sold: 0, bought: 20000 }; let n = 0;
    for (let round = 0; round < 30; round++) { for (let i = 0; i < 5; i++) { const o = A.openLot(s, i); if (!('err' in o) && o.st) { s.inv[0] = { id: 'token', n: 999 }; A.winLot(s, o.st, 10); } } for (const o of A.offersFor(s)) if (!('err' in A.consign(s, o.key, 0.5, rng(round)))) n++; }
    expect(n).toBeGreaterThan(0); expect(n).toBeLessThanOrEqual(6); expect(A.consignLeft(s)).toBe(6 - n); expect([0, 1, 2, 3, 4].every((i) => A.lotDone(s, i))).toBe(true);
  });
  it('存檔拒絕負數與小數', () => { for (const bad of [{ sold: -1, bought: 0 }, { sold: 1.5, bought: 0 }, { sold: 1 }, { sold: 2e7, bought: 0 }]) { const s = city(); s.village.auc = bad as never; expect(validateSave(s)).toBeTruthy(); } });
});

describe('神殿分級祝福', () => {
  it('價格、補差額與更換；升級時結束時間不變', () => {
    const s = city(); expect(B.bless(s, 0)).toBeNull(); const end = s.village.bless!.until; expect(stock(s, 'token')).toBe(999); expect(B.blessLock(s, 0, 0)).toBe('生效中');
    s.time += 60; expect(B.bless(s, 0, 1)).toBeNull(); expect(B.bless(s, 0, 2)).toBeNull(); expect(stock(s, 'token')).toBe(799); expect(s.village.bless!.until).toBe(end); expect(B.almsOf(s)).toBe(200); expect(B.bless(s, 0, 1)).toBeTruthy();
    expect(B.bless(s, 3, 2)).toMatch('再確認'); expect(B.blessPrice(s, 3, 2)).toBe(200); expect(B.bless(s, 3, 2, true)).toBeNull(); expect(stock(s, 'token')).toBe(599); expect(B.blessNow(s)).toMatchObject({ name: '戰意', grade: '聖光' }); expect(B.bless(s, 3, 3)).toBeNull(); expect(stock(s, 'token')).toBe(199); expect(validateSave(s)).toBeNull();
    const poor = city(100); expect(B.bless(poor, 4, 2)).toBe('金幣不足'); expect(poor.village.bless).toBeUndefined(); expect(B.bless(poor, 4, 0)).toMatch('燭火'); poor.bond = { priest: { n: 260, talk: -1, gift: -1, deal: -1, task: 0, on: false, prog: 0 } }; expect(B.blessPrice(poor, 0, 2)).toBe(170);
  });
  it('數值進到遊戲規則，並受上限限制', () => {
    const s = city(), base = extra(s, 'melee'); B.bless(s, 3, 3); expect(extra(s, 'melee') - base).toBeCloseTo(0.15); expect(extra(s, 'ranged')).toBeGreaterThanOrEqual(0.15);
    const g = city(); B.bless(g, 0, 3); expect(R.guardAll(g)).toBeCloseTo(0.2); expect(R.GUARD_CAP).toBe(0.8);
    const w = city(); B.bless(w, 4, 3); expect(B.gustOf(w, 0.3)).toBeCloseTo(0.12); expect(B.gustOf(w, 0.95)).toBeCloseTo(0.05); expect(B.gustOf(w, 1.4)).toBe(0);
    const l = city(); B.bless(l, 5, 3); expect(extraChest(l, () => 0.2)).toHaveLength(chestBonus(1, 30).length); expect(extraChest(city(), () => 0.2)).toEqual([]);
    const x = city(), n = gainOf(x, 'dash', 10); B.bless(x, 1, 3); expect([n, gainOf(x, 'dash', 10)]).toEqual([10, 12]);
  });
  it('神諭守護只擋一次；其他等級不擋', () => {
    const s = city(); B.bless(s, 0, 2); s.player.hp = 0; expect(B.guardian(s)).toBe(false); B.bless(s, 0, 3); expect(B.guardian(s)).toBe(true); expect(s.player.hp).toBe(1); s.player.hp = 0; expect(B.guardian(s)).toBe(false); expect(validateSave(s)).toBeNull(); s.time += 1441; s.inv[0] = { id: 'token', n: 999 }; expect(B.bless(s, 0, 3)).toBeNull(); expect(B.guardian(s)).toBe(true);
  });
  it('舊存檔視為微光；驗證上限；香油錢', () => {
    const s = city(); s.village.bless = { k: 1, until: s.time + 100 }; expect(validateSave(s)).toBeNull(); expect(B.blessNow(s)).toMatchObject({ lv: 0, grade: '微光' }); expect(B.blessBonus(s, 'xp')).toBe(0.12);
    for (const bad of [{ k: 6, until: 1 }, { k: 0, until: 1, lv: 4 }, { k: 3, until: 1 }, { k: 0, until: -1 }]) { const t = city(); t.village.bless = bad; expect(validateSave(t)).toBeTruthy(); }
    expect(B.donate(s, 7)).toBeTruthy(); expect(B.donate(s, 500)).toBeNull(); expect(B.almsLv(s)).toBe(1); expect(ACHS.filter((a) => a.line === 'alms').map((a) => a.val(s))).toEqual([500, 500, 500]); expect(validateSave(s)).toBeNull();
  });
});

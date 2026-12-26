import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ascend, ascendable, ascendLock, RUNE } from '../shared/ascend.ts';
import { AUCTION, beastOn, headline, lotsOf, offersFor, openLot, runeDay, winBeast } from '../shared/auction.ts';
import { artOf, BEAST_MAX, BEAST_TALES, BEASTS, beastLock, BORN, bornHp, comboPace, farmHand, freeBeast, isBeast, KIN, sworn } from '../shared/beast.ts';
import { brew, CREW_MAX, crewName, humans, OUT_MAX, runCrew, toggleOut } from '../shared/crew.ts';
import { crewArm } from '../shared/crewgear.ts';
import { crewMul } from '../shared/crewlv.ts';
import { FORGE_MAX, SMITH_MAX } from '../shared/forge.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { worth } from '../shared/market.ts';
import { moodCap, taleReady, talesFor } from '../shared/mood.ts';
import { RECIPES } from '../shared/recipes.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { stock } from '../shared/stock.ts';
import { villageDay } from '../shared/village.ts';

const DAYS = Array.from({ length: 400 }, (_, i) => i + 1);
const city = (day: number) => { const s = newSave(); s.time = day * 1440 + 660; while (villageDay(s) !== day) s.time += (day - villageDay(s)) * 1440; s.village.tier = 2; s.village.fund = 30; s.inv.fill(null); s.inv[0] = { id: 'token', n: 999 }; s.inv[1] = { id: 'token', n: 999 }; return s; };
const beastDay = DAYS.find((d) => beastOn(d))!;

describe('神秘的異界強化卷軸', () => {
  it('每四天出現一次，不和獸人同一天，也不影響其他拍品', () => {
    const l = DAYS.filter((d) => runeDay(d) >= 0); expect(l.length).toBeGreaterThanOrEqual(99); expect(l.length).toBeLessThanOrEqual(101);
    for (const d of DAYS) {
      const at = runeDay(d), lots = lotsOf(d); expect(lots).toHaveLength(AUCTION.lots); expect(lots).toEqual(lotsOf(d));
      expect(lots.map((x, i) => (x.id === RUNE ? i : -1)).filter((i) => i >= 0)).toEqual(at >= 0 ? [at] : []);
      if (at >= 0) { expect(beastOn(d)).toBeNull(); expect(at).toBeLessThan(3); expect(headline(d)).toContain('卷軸'); }
    }
  });
  it('只有拍賣會拿得到：程式裡沒有其他地方提到它，也不能製作、出售或委託', () => {
    const files = readdirSync('shared').filter((f) => f.endsWith('.ts') && readFileSync(`shared/${f}`, 'utf8').includes(RUNE));
    expect(files.sort()).toEqual(['ascend.ts', 'auction.ts', 'icons.ts', 'items.ts']);
    expect(readdirSync('shared').filter((f) => /\bRUNE\b/.test(readFileSync(`shared/${f}`, 'utf8'))).sort()).toEqual(['ascend.ts', 'auction.ts']);
    expect(RECIPES.some((r) => r.out === RUNE || RUNE in r.cost)).toBe(false); expect(worth(RUNE)).toBeFalsy();
    const s = city(3); addItem(s.inv, RUNE, 2); expect(offersFor(s).some((o) => o.st.id === RUNE)).toBe(false);
  });
  it('鐵匠到 +3 為止；卷軸從 +3 升到 +5，之後不能再用', () => {
    expect([SMITH_MAX, FORGE_MAX]).toEqual([3, 5]); const s = city(3); addItem(s.inv, RUNE, 3);
    s.equip[5] = { ...newStack('iron_sword'), u: 2 }; s.equip[0] = { ...newStack('helmet'), u: 3 }; expect(ascendable(s).map((m) => m.st.id)).toEqual(['helmet']);
    expect(ascend(s, 'equip', 5)).toContain('+3'); expect(count(s.inv, RUNE)).toBe(3);
    expect(ascend(s, 'equip', 0)).toBeNull(); expect(ascend(s, 'equip', 0)).toBeNull(); expect(s.equip[0]!.u).toBe(5); expect(count(s.inv, RUNE)).toBe(1); expect(validateSave(s)).toBeNull();
    expect(ascend(s, 'equip', 0)).toContain('最高'); expect(count(s.inv, RUNE)).toBe(1);
    expect(ascendLock({ ...newStack('small_bag') })).toBeTruthy(); expect(ascendLock({ ...newStack('hatchet') })).toBeTruthy();
    s.equip[0]!.u = 6; expect(validateSave(s)).not.toBeNull();
  });
});

describe('異界獸人', () => {
  const w = (who: number, o = {}) => ({ id: who, who, job: 'guard' as const, food: 80, last: 0, ...o });
  it('每五天一位，價格在 400～600；五位各不相同，介紹寫明成年', () => {
    const l = DAYS.flatMap((d) => beastOn(d) ?? []); expect(l.length).toBeGreaterThanOrEqual(79); expect(l.length).toBeLessThanOrEqual(81);
    for (const b of l) { expect(b.price).toBeGreaterThanOrEqual(400); expect(b.price).toBeLessThanOrEqual(600); }
    expect(new Set(l.map((b) => b.who)).size).toBe(5); expect(BEASTS.map((b) => b.name)).toEqual(['貓女・米菈', '兔女・露娜', '妖狐女・緋月', '白虎女・白凜', '狼女・銀牙']);
    expect(new Set(BEASTS.map((b) => b.kin)).size).toBe(Object.keys(KIN).length); expect(BEAST_TALES).toHaveLength(5);
    for (const b of BEASTS) expect(Number(/(\d+) 歲/.exec(b.intro)![1])).toBeGreaterThanOrEqual(20);
  });
  it('已經是夥伴的不再出現，離隊後才會；五位都在時恢復原本的壓軸', () => {
    for (const d of DAYS.filter((d) => beastOn(d))) { const b = beastOn(d)!, n = beastOn(d, [{ who: sworn(b.who) }])!; expect(n.who).not.toBe(b.who); expect(beastOn(d, [])).toEqual(b); }
    const all = BEASTS.map((_, i) => ({ who: sworn(i) })); expect(beastOn(beastDay, all)).toBeNull(); expect(headline(beastDay, all)).toBeNull();
    const s = city(beastDay); s.crew = all.map((x) => w(x.who)) as never; const o = openLot(s, AUCTION.lots - 1); expect('st' in o && o.st).toBeTruthy(); expect(validateSave(s)).toBeNull();
  });
  it('標下後直接住進避難所，不佔背包與一般名額，同一天不能再標', () => {
    const s = city(beastDay); for (let i = 2; i < s.inv.length; i++) s.inv[i] = { id: 'stone', n: 1 };
    const o = openLot(s, AUCTION.lots - 1); if ('err' in o) throw new Error(o.err); expect(o.st).toBeUndefined(); const t = stock(s, 'token');
    expect(winBeast(s, o.beast!, 500)).toBeNull(); expect(stock(s, 'token')).toBe(t - 500); expect(validateSave(s)).toBeNull();
    const w = s.crew[0]; expect(isBeast(w)).toBe(true); expect(humans(s)).toBe(0); expect(CREW_MAX).toBe(4); expect(BEAST_MAX).toBe(5); expect(w.pact).toBe(true);
    expect(openLot(s, AUCTION.lots - 1)).toHaveProperty('err'); expect(winBeast(s, o.beast!, 500)).toContain('夥伴'); expect(s.crew).toHaveLength(1);
  });
  it('代幣不足不會加入；同一位不能重複', () => {
    const s = city(beastDay), b = beastOn(beastDay)!;
    s.inv[1] = null; s.inv[0]!.n = 10; expect(winBeast(s, b, 500)).toBe('代幣不足'); expect(s.crew).toHaveLength(0); s.inv[0]!.n = 999;
    for (let i = 0; i < 5; i++) expect(winBeast(s, { who: i, lv: 1, price: 1 }, 1)).toBeNull(); expect(s.crew).toHaveLength(5); expect(beastLock(s, 0)).toContain('已經');
  });
  it('契約：傷害 +10%、心情有上限、沒有故事；撕毀後變成夥伴，不能改回', () => {
    const s = city(beastDay), b = beastOn(beastDay)!; winBeast(s, b, 1); const w = s.crew[0], m = crewMul(w), plain = { ...w }; delete plain.pact; expect(m / crewMul(plain)).toBeCloseTo(1.1);
    expect(moodCap(w)).toBe(60); w.tale = 1; expect(artOf(w)).toBeNull(); delete w.tale; w.mood = 60; expect(taleReady(w)).toBe(false);
    expect(freeBeast(w)).toBeNull(); expect(w.pact).toBeUndefined(); expect(w.mood).toBe(70); expect(moodCap(w)).toBe(100); expect(validateSave(s)).toBeNull();
    expect(artOf(w)).toBeNull(); w.tale = 1; expect(artOf(w)!.name).toBe(KIN[BEASTS[b.who].kin].art.name); expect(freeBeast(w)).toBeTruthy(); expect(talesFor(w.who)).toHaveLength(2); expect(crewName(w.who)).toBe(BEASTS[b.who].name);
  });
  it('五位各有專長：自備武器、血量、連擊、農務、製藥與打獵', () => {
    expect(BEASTS.map((_, i) => crewArm(w(sworn(i)) as never)?.id ?? null)).toEqual(['kin_cat', 'kin_hare', null, 'kin_tiger', 'kin_wolf']); expect(crewArm(w(0) as never)).toBeNull();
    expect(bornHp(w(sworn(3)) as never)).toBe(1.6); expect(comboPace(w(sworn(4)) as never, 99)).toBeCloseTo(1 - BORN.fast); expect(comboPace(w(sworn(0)) as never, 99)).toBe(1);
    const s = newSave(); s.crew = [w(sworn(1))] as never; expect(farmHand(s)).toBe(0.15); s.crew[0].out = true; expect(farmHand(s)).toBe(0);
    s.builds.push({ id: 900, t: 'chest', x: 0, z: 0, hp: 100, box: Array(40).fill(null) } as never); const box = s.builds.at(-1)!.box!;
    addItem(box, 'cloth', 11); expect(brew(s)).toBeNull(); addItem(box, 'cloth', 1); expect(brew(s)).toBe('bandage'); expect(count(box, 'cloth')).toBe(10);
    addItem(box, 'alcohol', 1); addItem(box, 'bandage', 1); expect(brew(s)).toBe('medkit');
    s.crew = [{ ...w(sworn(4)), job: 'gather', last: s.time }] as never; s.time += 60 * 30; runCrew(s); expect(count(box, 'raw_meat') + count(box, 'leather')).toBeGreaterThan(0); expect(count(box, 'wood') + count(box, 'stone')).toBe(0);
  });
  it('一次最多帶兩位出門，滿了要先取消，不會自動換人', () => {
    const s = newSave(); s.crew = [w(0), w(100), w(104)] as never; expect(OUT_MAX).toBe(2);
    expect(toggleOut(s, s.crew[0])).toBeNull(); expect(toggleOut(s, s.crew[1])).toBeNull(); expect(toggleOut(s, s.crew[2])).toContain('先取消'); expect(s.crew.map((x) => !!x.out)).toEqual([true, true, false]);
    s.nextId = 999; expect(validateSave(s)).toBeNull(); expect(toggleOut(s, s.crew[0])).toBeNull(); expect(toggleOut(s, s.crew[2])).toBeNull(); expect(s.crew.map((x) => !!x.out)).toEqual([false, true, true]);
    s.crew[0].out = true; expect(validateSave(s)).not.toBeNull();
  });
  it('存檔驗證擋下錯誤資料', () => {
    const t = (...l: object[]) => { const s = newSave(); s.nextId = 999; s.crew = l as never; return validateSave(s); }, five = [100, 101, 102, 103, 104].map((x) => w(x));
    expect(t(...five, w(0), w(1), w(2), w(3))).toBeNull();
    for (const l of [[w(100), { ...w(100), id: 5 }], [w(105)], [w(1, { pact: true })], [w(100, { pact: false })], [w(0), w(1), w(2), w(3), w(4)]]) expect(t(...l)).not.toBeNull();
  });
});

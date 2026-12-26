import { describe, expect, it } from 'vitest';
import { HAND_NAMES, handName, handValue, shuffled } from '../shared/cards.ts';
import type { Card } from '../shared/cards.ts';
import { addBet, bjDeal, bjDouble, bjHit, bjStand, MAX_BET, OUTSIDE, points, rouletteBack, SICBO, sicboBack } from '../shared/casino.ts';
import { act, alive, deal, equity, newTable, options, pot, shown, think } from '../shared/poker.ts';
import type { Table } from '../shared/poker.ts';
import { rng } from '../shared/worldgen.ts';

const C = (t: string): Card[] => t.split(' ').map((x) => ('23456789TJQKA'.indexOf(x[0])) * 4 + 'shdc'.indexOf(x[1]));
describe('牌型', () => {
  it('辨認九種牌型並正確比大小', () => {
    const l = ['As Kd 9h 7c 4s 3d 2h', 'As Ad 9h 7c 4s 3d 2h', 'As Ad 9h 9c 4s 3d 2h', 'As Ad Ah 9c 4s 3d 2h', 'As 2d 3h 4c 5s Kd Kh', 'As 9s 7s 4s 2s Kd Kh', 'As Ad Ah 9c 9s 3d 2h', 'As Ad Ah Ac 9s 3d 2h', '5h 6h 7h 8h 9h Ad As'].map(C);
    l.forEach((h, i) => { expect(handName(h)).toBe(HAND_NAMES[i]); if (i) expect(handValue(h)).toBeGreaterThan(handValue(l[i - 1])); });
    expect(handValue(C('2s 3d 4h 5c 6s'))).toBeGreaterThan(handValue(C('As 2d 3h 4c 5s'))); expect(handValue(C('As Kd Qh Jc Ts'))).toBeGreaterThan(handValue(C('9s Kd Qh Jc Ts')));
    expect(handValue(C('As Ad Kh 5c 3s'))).toBeGreaterThan(handValue(C('Ah Ac Qh Jc Ts'))); expect(handValue(C('As Kd Qh Jc Ts 2d 3d'))).toBe(handValue(C('Ad Ks Qh Jc Th 4d 4c')));
    expect(handName(C('As Ad Ah Ks Kd Kh 2c'))).toBe('葫蘆'); expect(handName(C('Ks Qs Js Ts 9s As 2c'))).toBe('同花順');
  });
});
describe('二十一點', () => {
  it('A 可算 1 或 11', () => { expect(points(C('As Kd'))).toEqual({ n: 21, soft: true }); expect(points(C('As 9d 5h'))).toEqual({ n: 15, soft: false }); expect(points(C('As Ad 9h'))).toEqual({ n: 21, soft: true }); });
  it('莊家補到 17；派彩正確，長期由莊家略佔優勢', () => {
    const r = rng(7); let paid = 0, back = 0;
    for (let i = 0; i < 30_000; i++) {
      let g = bjDeal(10, r); while (!g.done) { const n = points(g.me).n, up = points([g.dealer[0]]).n; g = g.me.length === 2 && (n === 10 || n === 11) && up < 10 ? bjDouble(g) : n < 12 || (n < 17 && up >= 7) ? bjHit(g) : bjStand(g); }
      const me = points(g.me).n, d = points(g.dealer).n; if (me <= 21 && !(g.me.length === 2 && me === 21)) expect(d).toBeGreaterThanOrEqual(17); if (me > 21) expect(g.back).toBe(0);
      expect([0, g.bet, g.bet * 2, 25]).toContain(g.back); paid += g.bet; back += g.back;
    }
    expect(back / paid).toBeGreaterThan(0.93); expect(back / paid).toBeLessThan(1.01);
  });
});
describe('輪盤與骰寶', () => {
  it('輪盤每種下注的回報率都是 36/37', () => { for (const k of [...Object.keys(OUTSIDE), 'n0', 'n17', 'n36']) { let b = 0; for (let n = 0; n <= 36; n++) b += rouletteBack({ [k]: 1 }, n); expect(b, k).toBe(36); } expect(rouletteBack({ n37: 5, x: 5, toString: 1 }, 3)).toBe(0); });
  it('骰寶每種下注莊家都佔優勢，但不低於八成', () => {
    for (const k of Object.keys(SICBO)) { let b = 0; for (let i = 0; i < 216; i++) b += sicboBack({ [k]: 1 }, [1 + i % 6, 1 + Math.floor(i / 6) % 6, 1 + Math.floor(i / 36)]); expect(b / 216, k).toBeLessThan(1); expect(b / 216, k).toBeGreaterThan(0.8); }
    expect(sicboBack({ big: 5, small: 5 }, [4, 4, 4])).toBe(0); expect(sicboBack({ any: 1, s4: 2 }, [4, 4, 4])).toBe(31 + 8);
  });
  it('下注上限', () => { const b = {}; expect(addBet(b, 'red', 50, 999)).toBeNull(); expect(addBet(b, 'red', 50, 999)).toBeNull(); expect(addBet(b, 'red', 1, 999)).toMatch(`${MAX_BET}`); expect(addBet(b, 'black', 5, 104)).toMatch('不足'); });
});
describe('德州撲克', () => {
  const total = (t: Table) => t.seats.reduce((a, s) => a + s.chips, 0) + (t.over ? 0 : pot(t));
  it('籌碼總數不變、牌不重複、一定會結束', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const r = rng(seed), t = newTable(100); let hands = 0;
      while (deal(t, r) && hands++ < 40) {
        for (let n = 0; !t.over; n++) {
          expect(n).toBeLessThan(200); expect(total(t)).toBe(400); const s = t.seats[t.turn]; expect(s.folded || s.chips <= 0).toBe(false);
          const o = options(t); const x = r(); act(t, x < 0.12 ? { k: 'fold' } : x < 0.7 ? { k: 'call' } : { k: 'raise', to: o.min + r() * (o.max - o.min) * (r() < 0.3 ? 1 : 0.2) });
        }
        expect(total(t)).toBe(400); expect(t.wins.reduce((a, b) => a + b, 0)).toBe(pot(t)); const seen = [...t.board, ...t.seats.flatMap((s) => s.cards)]; expect(new Set(seen).size).toBe(seen.length);
      }
      expect(t.seats[0].chips === 0 || alive(t) < 2 || hands >= 40).toBe(true);
    }
  });
  it('邊池：全下較少的人只能贏到對應的份', () => {
    const t = newTable(100); t.seats[0].chips = 20; t.seats[2].chips = 60; deal(t, rng(3)); while (!t.over) { const o = options(t); act(t, o.canRaise ? { k: 'raise', to: o.max } : { k: 'call' }); }
    expect(t.wins.reduce((a, b) => a + b, 0)).toBe(280); expect(t.wins[0]).toBeLessThanOrEqual(80); expect(t.wins[2]).toBeLessThanOrEqual(80 + 120); expect(t.board).toHaveLength(5);
  });
  it('大盲在無人加注時仍有一次行動；其他人蓋牌就直接獲勝', () => {
    const t = newTable(100); deal(t, rng(9)); const big = t.seats.findIndex((s) => s.say === '大盲'); for (let i = 0; i < 3; i++) act(t, { k: 'call' }); expect(t.turn).toBe(big); expect(t.board).toHaveLength(0); expect(options(t).canRaise).toBe(true); act(t, { k: 'call' }); expect(t.board).toHaveLength(3);
    const u = newTable(100); deal(u, rng(9)); for (let i = 0; i < 3; i++) act(u, { k: 'fold' }); expect(u.over).toBe(true); expect(u.showdown).toBe(false); expect(u.seats.reduce((a, s) => a + s.chips, 0)).toBe(400);
  });
  it('強牌勝率高；電腦的決定合法，且不受其他人手牌影響', () => {
    const r = rng(5); expect(equity(C('As Ad'), [], 1, r, 800)).toBeGreaterThan(0.78); expect(equity(C('7s 2d'), [], 1, r, 800)).toBeLessThan(0.42); expect(equity(C('As Ks'), C('Qs Js Ts'), 3, r)).toBe(1);
    const t = newTable(100); deal(t, rng(11)); const u = structuredClone(t); u.seats.forEach((s, i) => { if (i !== u.turn) s.cards = shuffled(rng(99), 1, u.seats[u.turn].cards).slice(i * 2, i * 2 + 2); }); expect(think(u, rng(2))).toEqual(think(t, rng(2)));
    let calls = 0, raises = 0, folds = 0; const q = rng(21); for (let i = 0; i < 12; i++) { const g = newTable(100); while (deal(g, q) && g.hand < 6) while (!g.over) { const m = think(g, q); if (m.k === 'call') calls++; else if (m.k === 'fold') folds++; else raises++; act(g, m); } } expect(Math.min(calls, raises, folds)).toBeGreaterThan(15);
  });
});

it('其他人都蓋牌時，贏家也會開牌並標出牌型；蓋牌的人不亮牌', () => {
  const t = newTable(100); deal(t); expect(t.seats.some((_, i) => shown(t, i))).toBe(false);
  for (let k = 0; k < 9 && !t.over; k++) act(t, { k: 'fold' });
  const w = t.wins.findIndex((n) => n > 0); expect(t.over && !t.showdown).toBe(true); expect(t.seats.map((_, i) => shown(t, i))).toEqual(t.seats.map((_, i) => i === w));
  expect(t.seats[w].say).toMatch(/高牌|一對/);
});

it('比到最後時，沒蓋牌的各家都亮牌並標出牌型；中途蓋牌的不亮', () => {
  for (const quit of [false, true]) {
    const t = newTable(100); deal(t); let out = -1;
    for (let k = 0; k < 60 && !t.over; k++) { if (quit && out < 0 && options(t).call) { out = t.turn; act(t, { k: 'fold' }); } else act(t, { k: 'call' }); }
    expect(t.over && t.showdown && t.board.length === 5).toBe(true); expect(t.seats.map((_, i) => shown(t, i))).toEqual(t.seats.map((_, i) => i !== out));
    t.seats.forEach((x, i) => { if (i !== out) expect(x.say).toMatch(/高牌|對|三條|順|同花|葫蘆|四條/); else expect(x.say).toBe('蓋牌'); });
  }
});

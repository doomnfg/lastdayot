import { shuffled, rankOf } from './cards.ts';
import type { Card } from './cards.ts';
import type { SaveData } from './save.ts';
import { pay, stock } from './stock.ts';

/** 村莊賭場：只使用遊戲內金幣，不能用真錢買賣 */
type Roll = () => number;
export const CHIPS = [1, 5, 10, 25, 50];
/** 每一注的上限，以及一次開獎的總下注上限 */
export const MAX_BET = 100, MAX_TOTAL = 300;
export const purse = (s: SaveData) => stock(s, 'token');
export const stake = (s: SaveData, n: number): string | null => (!Number.isInteger(n) || n < 1 ? '請先下注' : pay(s, { token: n }) ? null : '金幣不足');

// ---------- 二十一點 ----------
export interface Bj { bet: number; shoe: Card[]; me: Card[]; dealer: Card[]; done: boolean; doubled: boolean; back: number; text: string }
/** 牌面點數；A 算 11，爆牌時改算 1 */
export function points(cards: Card[]): { n: number; soft: boolean } {
  let n = 0, aces = 0;
  for (const c of cards) { const r = rankOf(c); if (r === 14) aces++; n += r === 14 ? 11 : Math.min(10, r); }
  while (n > 21 && aces) { n -= 10; aces--; }
  return { n, soft: aces > 0 };
}
const natural = (c: Card[]) => c.length === 2 && points(c).n === 21;
function finish(g: Bj): Bj {
  const me = points(g.me).n, mine = natural(g.me);
  if (me <= 21 && !mine) while (points(g.dealer).n < 17) g.dealer.push(g.shoe.pop()!);
  const d = points(g.dealer).n, his = natural(g.dealer);
  const [back, text] = me > 21 ? [0, `${me} 點，爆牌`] : mine && !his ? [Math.floor(g.bet * 2.5), '二十一點！1.5 倍獎金'] : his && !mine ? [0, '莊家二十一點'] : d > 21 ? [g.bet * 2, `莊家 ${d} 點爆牌，你贏了`] : me > d ? [g.bet * 2, `${me} 比 ${d}，你贏了`] : me === d ? [g.bet, `${me} 點平手，退回下注`] : [0, `${me} 比 ${d}，莊家贏`];
  g.done = true; g.back = back as number; g.text = text as string;
  return g;
}
/** 六副牌，每局重洗；莊家 17 點以上停牌 */
export function bjDeal(bet: number, r: Roll = Math.random): Bj {
  const shoe = shuffled(r, 6), g: Bj = { bet, shoe, me: [shoe.pop()!, shoe.pop()!], dealer: [shoe.pop()!, shoe.pop()!], done: false, doubled: false, back: 0, text: '' };
  return natural(g.me) || natural(g.dealer) ? finish(g) : g;
}
export function bjHit(g: Bj): Bj { if (g.done) return g; g.me.push(g.shoe.pop()!); return points(g.me).n >= 21 ? finish(g) : g; }
export const bjStand = (g: Bj) => (g.done ? g : finish(g));
/** 加倍：再下一份賭注，只補一張牌；賭注由呼叫端先扣 */
export function bjDouble(g: Bj): Bj { if (g.done || g.me.length !== 2) return g; g.bet *= 2; g.doubled = true; g.me.push(g.shoe.pop()!); return finish(g); }

// ---------- 輪盤（歐式，單一個 0） ----------
export type Bets = Record<string, number>;
export const REDS = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
/** 下注項目：名稱、賠率（不含本金）與中獎條件；數字另以 n0–n36 表示 */
export const OUTSIDE: Record<string, { name: string; odds: number; hit: (n: number) => boolean }> = {
  red: { name: '紅', odds: 1, hit: (n) => REDS.includes(n) }, black: { name: '黑', odds: 1, hit: (n) => n > 0 && !REDS.includes(n) },
  odd: { name: '單', odds: 1, hit: (n) => n % 2 === 1 }, even: { name: '雙', odds: 1, hit: (n) => n > 0 && n % 2 === 0 },
  low: { name: '1–18', odds: 1, hit: (n) => n >= 1 && n <= 18 }, high: { name: '19–36', odds: 1, hit: (n) => n >= 19 },
  d1: { name: '1–12', odds: 2, hit: (n) => n >= 1 && n <= 12 }, d2: { name: '13–24', odds: 2, hit: (n) => n >= 13 && n <= 24 }, d3: { name: '25–36', odds: 2, hit: (n) => n >= 25 },
};
const numberOf = (k: string) => (/^n([0-9]|[12][0-9]|3[0-6])$/.test(k) ? Number(k.slice(1)) : -1);
export const rouletteName = (k: string) => OUTSIDE[k]?.name ?? `數字 ${numberOf(k)}`;
export const rouletteSpin = (r: Roll = Math.random) => Math.floor(r() * 37);
/** 開出 n 時拿回的金幣（含本金） */
export const rouletteBack = (bets: Bets, n: number) => Object.entries(bets).reduce((a, [k, v]) => a + (Object.hasOwn(OUTSIDE, k) ? OUTSIDE[k].hit(n) ? v * (OUTSIDE[k].odds + 1) : 0 : numberOf(k) === n ? v * 36 : 0), 0);

// ---------- 骰寶 ----------
const TOTAL_ODDS: Record<number, number> = { 4: 60, 5: 30, 6: 17, 7: 12, 8: 8, 9: 6, 10: 6, 11: 6, 12: 6, 13: 8, 14: 12, 15: 17, 16: 30, 17: 60 };
const triple = (d: number[]) => d[0] === d[1] && d[1] === d[2], sum = (d: number[]) => d[0] + d[1] + d[2];
/** odds 不含本金；回傳 0 表示沒中。大小與單雙遇到圍骰（三顆相同）由莊家通吃 */
export const SICBO: Record<string, { name: string; note: string; odds: (d: number[]) => number }> = {
  small: { name: '小', note: '4–10・1:1', odds: (d) => (!triple(d) && sum(d) <= 10 ? 1 : 0) }, big: { name: '大', note: '11–17・1:1', odds: (d) => (!triple(d) && sum(d) >= 11 ? 1 : 0) },
  odd: { name: '單', note: '1:1', odds: (d) => (!triple(d) && sum(d) % 2 ? 1 : 0) }, even: { name: '雙', note: '1:1', odds: (d) => (!triple(d) && sum(d) % 2 === 0 ? 1 : 0) },
  any: { name: '圍骰', note: '三顆相同・30:1', odds: (d) => (triple(d) ? 30 : 0) },
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`s${n}`, { name: ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][n - 1], note: '出現幾顆賠幾倍', odds: (d: number[]) => d.filter((x) => x === n).length }])),
  ...Object.fromEntries(Object.entries(TOTAL_ODDS).map(([t, o]) => [`t${t}`, { name: `${t} 點`, note: `${o}:1`, odds: (d: number[]) => (sum(d) === Number(t) ? o : 0) }])),
};
export const rollDice = (r: Roll = Math.random) => [0, 0, 0].map(() => 1 + Math.floor(r() * 6));
export const sicboBack = (bets: Bets, d: number[]) => Object.entries(bets).reduce((a, [k, v]) => { const o = Object.hasOwn(SICBO, k) ? SICBO[k].odds(d) : 0; return a + (o ? v * (o + 1) : 0); }, 0);
export const betTotal = (b: Bets) => Object.values(b).reduce((a, n) => a + n, 0);
/** 加一注；超過上限時回傳原因 */
export function addBet(b: Bets, k: string, n: number, have: number): string | null {
  if ((b[k] ?? 0) + n > MAX_BET) return `每一項最多下 ${MAX_BET} 金幣`;
  if (betTotal(b) + n > MAX_TOTAL) return `一次最多下 ${MAX_TOTAL} 金幣`;
  if (betTotal(b) + n > have) return '金幣不足';
  b[k] = (b[k] ?? 0) + n;
  return null;
}

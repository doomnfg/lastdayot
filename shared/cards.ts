/** 撲克牌：0–51，點數為 floor(n / 4) + 2（11–14 為 J、Q、K、A），花色為 n % 4 */
export type Card = number;
type Roll = () => number;
export const rankOf = (c: Card) => (c >> 2) + 2;
export const suitOf = (c: Card) => c & 3;
export const SUITS = ['♠', '♥', '♦', '♣'];
export const cardText = (c: Card) => `${({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' } as Record<number, string>)[rankOf(c)] ?? rankOf(c)}${SUITS[suitOf(c)]}`;
export const isRed = (c: Card) => suitOf(c) === 1 || suitOf(c) === 2;
/** 洗好的牌；decks 為幾副 */
export function shuffled(r: Roll, decks = 1, without: Card[] = []): Card[] {
  const d = Array.from({ length: 52 * decks }, (_, i) => i % 52).filter((c) => !without.includes(c));
  for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}

export const HAND_NAMES = ['高牌', '一對', '兩對', '三條', '順子', '同花', '葫蘆', '四條', '同花順'];
/** 從 5–7 張中取最好的 5 張；數字愈大愈強，同分表示平手 */
export function handValue(cards: Card[]): number {
  const cnt = Array<number>(15).fill(0), mask = [0, 0, 0, 0], num = [0, 0, 0, 0];
  let all = 0;
  for (const c of cards) { const r = rankOf(c), s = suitOf(c); cnt[r]++; mask[s] |= 1 << r; num[s]++; all |= 1 << r; }
  const run = (m: number) => { if (m & (1 << 14)) m |= 2; for (let h = 14; h >= 5; h--) if (((m >> (h - 4)) & 31) === 31) return h; return 0; };
  const score = (k: number, ...v: number[]) => { let n = k; for (let i = 0; i < 5; i++) n = n * 15 + (v[i] ?? 0); return n; };
  const tops = (m: number, n: number, skip: number[] = []) => { const out: number[] = []; for (let r = 14; r >= 2 && out.length < n; r--) if (m & (1 << r) && !skip.includes(r)) out.push(r); return out; };
  const fl = num.findIndex((n) => n >= 5);
  if (fl >= 0) { const h = run(mask[fl]); if (h) return score(8, h); }
  const of = (n: number) => { const out: number[] = []; for (let r = 14; r >= 2; r--) if (cnt[r] === n) out.push(r); return out; };
  const four = of(4), three = of(3), two = of(2);
  if (four.length) return score(7, four[0], ...tops(all, 1, [four[0]]));
  if (three.length && (three.length > 1 || two.length)) return score(6, three[0], Math.max(three[1] ?? 0, two[0] ?? 0));
  if (fl >= 0) return score(5, ...tops(mask[fl], 5));
  const st = run(all);
  if (st) return score(4, st);
  if (three.length) return score(3, three[0], ...tops(all, 2, [three[0]]));
  if (two.length > 1) return score(2, two[0], two[1], ...tops(all, 1, [two[0], two[1]]));
  if (two.length) return score(1, two[0], ...tops(all, 3, [two[0]]));
  return score(0, ...tops(all, 5));
}
export const handName = (cards: Card[]) => HAND_NAMES[Math.floor(handValue(cards) / 15 ** 5)];

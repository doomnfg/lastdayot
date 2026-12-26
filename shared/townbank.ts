import { closeTo } from './bond.ts';
import { giveItem } from './inventory.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot } from './stock.ts';

/** 河谷銀行：每個遊戲日 1% 利息，每天最多 10 金幣，最多累積 7 天；存進去的金幣倒下時不會掉 */
export const BANK = { rate: 0.01, day: 10, near: 0.012, nearDay: 12, days: 7, max: 5000 };
const DAY = 1440;
/** 目前的利率與每日上限；和白朗三顆心後提高 */
export const rateOf = (s: SaveData) => (closeTo(s, 'banker') ? { rate: BANK.near, day: BANK.nearDay } : { rate: BANK.rate, day: BANK.day });
export const dayGain = (s: SaveData, n: number) => { const r = rateOf(s); return Math.min(r.day, Math.floor(n * r.rate + 1e-9)); };
/** 目前可提領的金額與其中的利息 */
export function bankNow(s: SaveData): { n: number; gain: number } {
  const b = s.village.bank; if (!b) return { n: 0, gain: 0 };
  const days = Math.max(0, Math.min(BANK.days, Math.floor((s.time - b.at) / DAY))), gain = days * dayGain(s, b.n);
  return { n: b.n + gain, gain };
}
export function bankAdd(s: SaveData, n: number): string | null {
  const now = bankNow(s).n;
  if (!Number.isInteger(n) || n < 1) return '金額錯誤'; if (now + n > BANK.max) return `最多存 ${BANK.max} 金幣`;
  if (!pay(s, { token: n })) return '金幣不足';
  s.village.bank = { n: now + n, at: Math.round(s.time) }; return null;
}
export function bankOut(s: SaveData, n: number): string | null {
  const now = bankNow(s).n; if (!Number.isInteger(n) || n < 1 || n > now) return '存款不足';
  const undo = snapshot(s); if (giveItem(s, 'token', n)) { undo(); return '背包已滿'; }
  if (now - n) s.village.bank = { n: now - n, at: Math.round(s.time) }; else delete s.village.bank;
  return null;
}

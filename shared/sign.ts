import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { raidDay } from './raid.ts';

/** 七日簽到與回歸禮；以真實日期（台灣時間）計算，漏簽不會歸零 */
export interface Sign { /** 上次領取的日期 */ day: number; /** 已簽到的次數 */ n: number; /** 上次遊玩的日期 */ seen: number; /** 等著領的回歸禮天數 */ away?: number }
export const SIGN: [ItemId, number][][] = [
  [['token', 15], ['water', 3]], [['canned', 5], ['bandage', 4]], [['token', 25], ['tape', 4]], [['parts', 4], ['medkit', 2]],
  [['token', 40], ['nails', 30]], [['blueprint', 2], ['adrenaline', 2]], [['skill_book', 1], ['token', 80]],
];
export const AWAY = 3;
/** 回歸禮：離開愈久愈多，三十天封頂 */
export const awayGift = (days: number): [ItemId, number][] => { const w = Math.min(30, days); return [['token', 20 + w * 4], ['canned', 5], ['water', 5], ['medkit', 1 + Math.floor(w / 7)], ['home_scroll', 1], ...(w >= 14 ? [['skill_book', 1] as [ItemId, number]] : [])]; };
/** 進入遊戲時呼叫；記下離開的天數 */
export function greet(s: SaveData, now: number): void {
  const day = raidDay(now), g = (s.sign ??= { day: 0, n: 0, seen: day }), gap = day - g.seen;
  if (gap >= AWAY) g.away = Math.min(999, Math.max(g.away ?? 0, gap));
  if (gap > 0) g.seen = day;
}
export const canSign = (s: SaveData, now: number) => !!s.sign && raidDay(now) > s.sign.day;
export const signStep = (s: SaveData) => (s.sign?.n ?? 0) % SIGN.length;
export function sign(s: SaveData, now: number): [ItemId, number][] | null {
  if (!canSign(s, now)) return null;
  const got = SIGN[signStep(s)];
  s.sign!.n++; s.sign!.day = raidDay(now);
  return got;
}
export function takeAway(s: SaveData): [ItemId, number][] | null {
  const d = s.sign?.away;
  if (!d) return null;
  delete s.sign!.away;
  return awayGift(d);
}
const whole = (x: unknown, hi = 1e6) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= hi;
export const validSign = (x: unknown): boolean => { const g = x as Sign; return typeof x === 'object' && x !== null && whole(g.day) && whole(g.n) && whole(g.seen) && (g.away === undefined || whole(g.away, 999)); };

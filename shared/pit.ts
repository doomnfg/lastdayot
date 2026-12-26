import { FIGHTERS } from './fighters.ts';
import type { Fighter } from './fighters.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { pay } from './stock.ts';
import { usedToday, useToday, villageDay } from './village.ts';
import { rng } from './worldgen.ts';

export { FIGHTERS };
export type { Fighter };
/** 地下競技場：觀戰下注，或自己下場單挑；只使用遊戲內金幣，倒下不會掉落物品 */
export const PIT_CHIPS = [5, 10, 25, 50, 100];
/** 每天可下注的場次與可下場的次數 */
export const BOUTS = 12, DUELS = 6, SELF_MAX = 50;
export interface PitState { /** 已連續擊敗到第幾位 */ best: number; won: number; lost: number; /** 進行中賽事已贏得、還沒交付的彩金 */ due?: number }
export const pitOf = (s: SaveData): PitState => (s.pit ??= { best: 0, won: 0, lost: 0 });

// ---------- 觀戰 ----------
export interface Blow { /** 出手的一方 */ who: 0 | 1; k: 'hit' | 'crit' | 'miss' | 'block'; dmg: number; /** 這一下之後雙方的生命 */ hp: [number, number] }
export const fightHp = (f: Fighter) => Math.round(90 + f.lv * 4 + f.def * 3);
/** 模擬一場比賽 */
export function brawl(a: Fighter, b: Fighter, r: () => number = Math.random): { win: 0 | 1; log: Blow[] } {
  const f = [a, b], hp: [number, number] = [fightHp(a), fightHp(b)], log: Blow[] = [];
  while (log.length < 60 && hp[0] > 0 && hp[1] > 0) {
    const who = (r() < (a.spd + 8) / (a.spd + b.spd + 16) ? 0 : 1) as 0 | 1, me = f[who], foe = f[1 - who];
    const x = r(), miss = 0.06 + foe.spd * 0.007, k = x < miss ? 'miss' : x < miss + foe.def * 0.008 ? 'block' : r() < 0.05 + me.luck * 0.012 ? 'crit' : 'hit';
    const dmg = k === 'miss' ? 0 : Math.max(1, Math.round((me.pow + 6) * (0.75 + r() * 0.5) * (k === 'crit' ? 1.8 : k === 'block' ? 0.35 : 1)));
    hp[1 - who] = Math.max(0, hp[1 - who] - dmg);
    log.push({ who, k, dmg, hp: [...hp] });
  }
  return { win: hp[0] / fightHp(a) >= hp[1] / fightHp(b) ? 0 : 1, log };
}
/** 莊家抽成 */
export const EDGE = 0.08;
const rates = new Map<string, number>();
/** a 的勝率，以固定種子模擬估算 */
export function winRate(a: number, b: number): number {
  const key = `${a}:${b}`;
  if (!rates.has(key)) { const r = rng(a * 977 + b * 31 + 5); let n = 0; for (let i = 0; i < 1500; i++) if (!brawl(FIGHTERS[a], FIGHTERS[b], r).win) n++; rates.set(key, n / 1500); }
  return rates.get(key)!;
}
/** 含本金的賠率 */
export const oddsOf = (p: number) => Math.max(1.02, Math.floor((1 - EDGE) / Math.max(0.04, Math.min(0.96, p)) * 100) / 100);
export interface Bout { n: number; a: number; b: number; odds: [number, number] }
/** 今天的下一場；只安排實力接近的對手 */
export function boutOf(s: SaveData): Bout | null {
  const n = usedToday(s, 'pit:bout');
  if (n >= BOUTS) return null;
  const r = rng(villageDay(s) * 5381 + n * 67 + 11), pairs: [number, number][] = [];
  for (let a = 0; a < FIGHTERS.length; a++) for (let b = 0; b < FIGHTERS.length; b++) { const p = a === b ? 0 : winRate(a, b); if (p > 0.2 && p < 0.8) pairs.push([a, b]); }
  const [a, b] = pairs[Math.floor(r() * pairs.length)], p = winRate(a, b);
  return { n, a, b, odds: [oddsOf(p), oddsOf(1 - p)] };
}
export interface Ticket { bout: Bout; side: 0 | 1; bet: number; back: number; log: Blow[]; win: 0 | 1 }
/** 下注並決定賽果；彩金先記在存檔，比賽結束或重新載入時交付 */
export function placeBet(s: SaveData, side: 0 | 1, bet: number, r: () => number = Math.random): Ticket | string {
  const bout = boutOf(s);
  if (!bout) return '今天的比賽都結束了，明天 6:00 再來';
  if (!PIT_CHIPS.includes(bet) || (side !== 0 && side !== 1)) return '下注金額不正確';
  if (!pay(s, { token: bet })) return '金幣不足';
  const { win, log } = brawl(FIGHTERS[bout.a], FIGHTERS[bout.b], r), back = win === side ? Math.floor(bet * bout.odds[side]) : 0;
  useToday(s, 'pit:bout');
  if (back) pitOf(s).due = back;
  return { bout, side, bet, back, log, win };
}
/** 取出尚未交付的彩金 */
export function takeDue(s: SaveData): number { const n = s.pit?.due ?? 0; if (s.pit) delete s.pit.due; return n; }

// ---------- 下場單挑 ----------
/** 押自己獲勝的賠率（含本金）：對手比你強愈多愈高，打過的對手較低 */
export const selfOdds = (s: SaveData, i: number) => Math.round(Math.max(1.1, Math.min(3, 1.5 + (FIGHTERS[i].lv - s.player.level) * 0.12) * (i < (s.pit?.best ?? 0) ? 0.8 : 1)) * 100) / 100;
export const duelsLeft = (s: SaveData) => Math.max(0, DUELS - usedToday(s, 'pit:duel'));
export const duelLock = (s: SaveData, i: number): string | null => (i > (s.pit?.best ?? 0) ? `先擊敗${FIGHTERS[i - 1].name}` : duelsLeft(s) ? null : '今天已經打滿了');
export interface Duel { i: number; bet: number; odds: number }
export function startDuel(s: SaveData, i: number, bet: number): Duel | string {
  if (!FIGHTERS[i]) return '沒有這位選手';
  const lock = duelLock(s, i);
  if (lock) return lock;
  if (bet !== 0 && (!PIT_CHIPS.includes(bet) || bet > SELF_MAX)) return '下注金額不正確';
  const odds = selfOdds(s, i);
  if (bet && !pay(s, { token: bet })) return '金幣不足';
  useToday(s, 'pit:duel');
  return { i, bet, odds };
}
/** 結算；回傳應交付的金幣、物品與經驗 */
export function endDuel(s: SaveData, d: Duel, won: boolean): { token: number; item?: [ItemId, number]; xp: number; first: boolean } {
  const p = pitOf(s), f = FIGHTERS[d.i];
  if (!won) { p.lost++; return { token: 0, xp: 0, first: false }; }
  const first = d.i === p.best;
  p.won++; if (first) p.best++;
  return { token: Math.floor(d.bet * d.odds) + (first ? f.token : Math.ceil(f.token * 0.15)), item: first ? f.prize : undefined, xp: f.lv * (first ? 14 : 5), first };
}
export const validPit = (x: unknown) => { const p = x as Record<string, unknown> | null, int = (n: unknown, hi: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= hi; return typeof x === 'object' && !!p && int(p.best, FIGHTERS.length) && int(p.won, 1e6) && int(p.lost, 1e6) && (p.due === undefined || int(p.due, 1e4)); };


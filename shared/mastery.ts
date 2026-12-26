import { titleBonus } from './title.ts';
import { count, removeItem } from './inventory.ts';
import { POWERS, XTRA } from './job.ts';
import type { PowerId } from './job.ts';
import type { SaveData } from './save.ts';

/** 職業技能熟練度：愈用愈熟，每升一級得 1 次強化，可選提高威力、縮短冷卻或特化（召喚數量、範圍等，見 XTRA）。轉職後保留 */
export interface Mastery { /** 累積熟練度 */ n: number; /** 選了幾次威力、幾次冷卻 */ p: number; c: number; /** 特化幾次 */ x?: number }
/** 升到第 1～5 級所需的累積熟練度 */
export const STEPS = [5, 15, 35, 70, 120];
export const POWER_UP = 0.1, COOL_UP = 0.06, RESET_COST = 20;
const none: Mastery = { n: 0, p: 0, c: 0 };
export const masteryOf = (s: SaveData, id: PowerId): Mastery => s.mastery?.[id] ?? none;
export const rankOf = (m: Mastery) => STEPS.filter((x) => m.n >= x).length;
export const pointsOf = (s: SaveData, id: PowerId) => { const m = masteryOf(s, id); return rankOf(m) - m.p - m.c - (m.x ?? 0); };
/** 特化增加的量：召喚數量、範圍、秒數等 */
export const extraOf = (s: SaveData, id: PowerId) => Math.round((masteryOf(s, id).x ?? 0) * XTRA[id].unit * 100) / 100;
export const extraFull = (s: SaveData, id: PowerId) => (masteryOf(s, id).x ?? 0) >= XTRA[id].max;
/** 威力倍率：傷害、治療量，或沒有傷害的技能的持續時間 */
export const powerMul = (s: SaveData, id: PowerId) => 1 + masteryOf(s, id).p * POWER_UP;
/** 計入熟練度後的冷卻秒數 */
export const coolOf = (s: SaveData, id: PowerId) => Math.round(POWERS[id].cd * (1 - masteryOf(s, id).c * COOL_UP) * (1 - titleBonus(s, 'cool')) * 10) / 10;
/** 施放一次；升級時回傳新等級，否則為 0 */
export function practice(s: SaveData, id: PowerId): number {
  const all = (s.mastery ??= {}), m = (all[id] ??= { ...none }), old = rankOf(m);
  m.n = Math.min(STEPS.at(-1)!, m.n + 1);
  return rankOf(m) > old ? rankOf(m) : 0;
}
export function enhance(s: SaveData, id: PowerId, k: 'p' | 'c' | 'x'): string | null {
  if (pointsOf(s, id) <= 0) return '還沒有可用的強化次數';
  if (k === 'x' && extraFull(s, id)) return '這項特化已經到上限';
  const m = s.mastery![id]!; m[k] = (m[k] ?? 0) + 1;
  return null;
}
/** 退回這個技能的所有強化，重新選擇 */
export function resetMastery(s: SaveData, id: PowerId): string | null {
  const m = s.mastery?.[id];
  if (!m || !(m.p + m.c + (m.x ?? 0))) return '還沒有選過強化';
  if (count(s.inv, 'token') < RESET_COST) return `重選需要 ${RESET_COST} 代幣`;
  removeItem(s.inv, 'token', RESET_COST);
  m.p = m.c = 0; delete m.x;
  return null;
}
export function validMastery(x: unknown): boolean {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return false;
  const int = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return Object.entries(x).every(([id, m]) => Object.hasOwn(POWERS, id) && typeof m === 'object' && m !== null && int(m.n) && int(m.p) && int(m.c) && (m.x === undefined || (int(m.x) && m.x <= XTRA[id as PowerId].max)) && m.n <= STEPS.at(-1)! && m.p + m.c + (m.x ?? 0) <= rankOf(m));
}

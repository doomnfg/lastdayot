import { titleBonus } from './title.ts';
import { MAGE, POWERS, XTRA } from './job.ts';
import type { PowerId } from './job.ts';
import type { SaveData } from './save.ts';

/** 職業技能熟練度：愈用愈熟，每升一級得 1 點職業點數，在職業技能樹（jobtree.ts）自由分配。熟練度轉職後保留，分配會清空 */
export interface Mastery { /** 累積熟練度 */ n: number; /** 選了幾次威力、幾次冷卻 */ p: number; c: number; /** 特化幾次 */ x?: number; /** 學會變招；2 為前輩教的第二種 */ f?: 1 | 2 }
/** 升到第 1～5 級所需的累積熟練度 */
export const STEPS = [5, 15, 35, 70, 120];
export const POWER_UP = 0.1, COOL_UP = 0.06;
const none: Mastery = { n: 0, p: 0, c: 0 };
export const masteryOf = (s: SaveData, id: PowerId): Mastery => s.mastery?.[id] ?? none;
export const rankOf = (m: Mastery) => STEPS.filter((x) => m.n >= x).length;
/** 特化增加的量：召喚數量、範圍、秒數等 */
export const extraOf = (s: SaveData, id: PowerId) => Math.round((masteryOf(s, id).x ?? 0) * XTRA[id].unit * 100) / 100;
/** 威力倍率：傷害、治療量，或沒有傷害的技能的持續時間 */
export const powerMul = (s: SaveData, id: PowerId) => 1 + masteryOf(s, id).p * POWER_UP;
/** 計入熟練度後的冷卻秒數 */
export const coolOf = (s: SaveData, id: PowerId) => Math.round(POWERS[id].cd * (1 - masteryOf(s, id).c * COOL_UP) * (1 - titleBonus(s, 'cool')) * (s.branch === 'chrono' ? 1 - MAGE.cool : 1) * 10) / 10;
/** 施放一次；升級時回傳新等級，否則為 0 */
export function practice(s: SaveData, id: PowerId): number {
  const all = (s.mastery ??= {}), m = (all[id] ??= { ...none }), old = rankOf(m);
  m.n = Math.min(STEPS.at(-1)!, m.n + 1);
  return rankOf(m) > old ? rankOf(m) : 0;
}
/** 只檢查格式；點數夠不夠由 jobtree.ts 的 validTree 判斷 */
export function validMastery(x: unknown): boolean {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return false;
  const int = (n: unknown) => Number.isInteger(n) && (n as number) >= 0;
  return Object.entries(x).every(([id, m]) => Object.hasOwn(POWERS, id) && typeof m === 'object' && m !== null && int(m.n) && int(m.p) && int(m.c) && (m.x === undefined || (int(m.x) && m.x <= XTRA[id as PowerId].max)) && (m.f === undefined || m.f === 1 || m.f === 2) && m.p <= 5 && m.c <= 5 && m.n <= STEPS.at(-1)!);
}

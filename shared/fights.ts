import { isItem } from './items.ts';
import type { SaveData } from './save.ts';
import { ENEMIES } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 首領戰的戰鬥統計：傷害來源、受傷次數與時間 */
export type Share = [name: string, dmg: number, hits: number];
export interface FightNote { t: EnemyType; win: boolean; /** 秒數 */ sec: number; dmg: number; /** 受傷次數與總量 */ hurts: number; taken: number; lv: number; /** 主要武器 */ wp: string; src: Share[]; /** 遊戲內第幾天 */ day: number; /** 從滿血打到倒下 */ full: boolean; /** 打壞的部位數與寶箱品質；較早的紀錄沒有 */ parts?: number; q?: 0 | 1 | 2 | 3; /** 套用 30 級以上首領規則的戰鬥；最快紀錄與較早的分開 */ g?: 1 }
/** 保留幾場；每場列出幾種來源 */
export const NOTES = { keep: 12, src: 6 };
export const dpsOf = (n: FightNote) => Math.round(n.dmg / Math.max(1, n.sec));
export const bestOf = (s: SaveData, t: EnemyType, g?: 1) => (g ? s.codex.best2 : s.codex.best)?.[t];
/** 依傷害排序，超出列數的併成其他 */
export function shares(src: Map<string, { n: number; hits: number }>): Share[] {
  const all = [...src].map(([k, v]): Share => [k, Math.round(v.n), v.hits]).sort((a, b) => b[1] - a[1]);
  if (all.length <= NOTES.src) return all;
  const top = all.slice(0, NOTES.src - 1), rest = all.slice(NOTES.src - 1);
  return [...top, ['其他', rest.reduce((a, x) => a + x[1], 0), rest.reduce((a, x) => a + x[2], 0)]];
}
/** 記下一場；刷新最快紀錄時回傳 true */
export function noteFight(s: SaveData, n: FightNote): boolean {
  s.fights = [n, ...(s.fights ?? [])].slice(0, NOTES.keep);
  if (!n.win || !n.full) return false;
  const was = bestOf(s, n.t, n.g); if (was !== undefined && was <= n.sec) return false;
  ((n.g ? s.codex.best2 ??= {} : s.codex.best ??= {}))[n.t] = n.sec; return true;
}
/** 同一隻首領的上一場，用來比較 */
export const lastFight = (s: SaveData, n: FightNote) => (s.fights ?? []).find((x) => x !== n && x.t === n.t && x.g === n.g && x.win && x.full);
const int = (x: unknown, hi = 1e12) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= hi;
const name = (x: unknown) => typeof x === 'string' && x.length > 0 && x.length <= 16 && !/[<>&"]/.test(x);
export const validFights = (x: unknown) => x === undefined || Array.isArray(x) && x.length <= NOTES.keep && x.every((v) => {
  const n = v as FightNote;
  return typeof n === 'object' && n !== null && Object.hasOwn(ENEMIES, n.t) && typeof n.win === 'boolean' && typeof n.full === 'boolean' && int(n.sec) && int(n.dmg) && int(n.hurts) && int(n.taken) && int(n.lv) && int(n.day) && (n.parts === undefined || int(n.parts, 3)) && (n.q === undefined || int(n.q, 3)) && (n.g === undefined || n.g === 1) && (n.wp === '' || isItem(n.wp))
    && Array.isArray(n.src) && n.src.length <= NOTES.src && n.src.every((r) => Array.isArray(r) && r.length === 3 && name(r[0]) && int(r[1]) && int(r[2]));
});

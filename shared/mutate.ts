import type { ItemId } from './items.ts';
import { BLOCK, weatherAt } from './weather.ts';

/** 作物突變：生長期間遇到雨、雷雨或下雪，收成時多得一顆變種果實。只看天氣與完成時間，離線補算的結果也相同 */
export type MutId = 'dew' | 'frost' | 'bolt';
export interface Mut { name: string; icon: string; out: ItemId; color: string; /** 當配菜時，目前料理效果增加的比例 */ plus: number; /** 雜貨店收購價（金幣） */ price: number; text: string }
export const MUTS: Record<MutId, Mut> = {
  dew: { name: '水靈', icon: '💧', out: 'dew_fruit', color: '#5fc8ff', plus: 0.2, price: 3, text: '生長時下雨' },
  frost: { name: '霜凍', icon: '❄️', out: 'frost_fruit', color: '#d8f4ff', plus: 0.35, price: 5, text: '生長時下雪或遇到寒流' },
  bolt: { name: '雷擊', icon: '⚡', out: 'bolt_fruit', color: '#ffe04a', plus: 0.6, price: 18, text: '下雨時被閃電打中，很少見' },
};
export const MUT_IDS = Object.keys(MUTS) as MutId[];
/** 整段生長都在該天氣時的機率 */
export const MUT_ODDS: Record<MutId, number> = { dew: 0.2, frost: 0.25, bolt: 0.04 };
export type MutCount = Partial<Record<MutId, number>>;
/** 天氣要持續這麼久（遊戲分鐘）機率才會到頂 */
const FULL = 180;
const hash = (a: number, b: number) => { let h = Math.imul(a + 131, 2654435761) ^ Math.imul(b + 17, 1597334677); h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };
/** 這一份從 start 長到 end 有沒有突變；id 為菜圃編號 */
export function mutateOf(start: number, end: number, id: number): MutId | null {
  let wet = 0, cold = 0;
  for (let t = start; t < end;) {
    const next = Math.min(end, (Math.floor(t / BLOCK) + 1) * BLOCK), w = weatherAt(t);
    if (w === 'rain') wet += next - t; else if (w === 'snow' || w === 'freeze') cold += next - t;
    t = next;
  }
  let r = hash(Math.round(end * 10), id);
  for (const [k, min] of [['bolt', wet], ['dew', wet], ['frost', cold]] as const) if ((r -= MUT_ODDS[k] * Math.min(1, min / FULL)) < 0) return k;
  return null;
}
export const validMuts = (x: unknown) => x === undefined || (typeof x === 'object' && x !== null && Object.entries(x).every(([k, n]) => Object.hasOwn(MUTS, k) && Number.isInteger(n) && (n as number) > 0 && (n as number) <= 99));
export const mutByItem = (id: string) => MUT_IDS.map((k) => MUTS[k]).find((m) => m.out === id);

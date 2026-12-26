import { count } from './inventory.ts';
import type { ItemId } from './items.ts';
import { isItem } from './items.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { pay, stock, stores } from './stock.ts';

/** 分次放入：大筆材料可以分批交，放進去的會留著。key 為 plot:主線+章、shop:店鋪、box:建築 id、boat:漁船部位、car:車種-部位、hamlet:小村設施 */
export type Deposits = Record<string, Record<string, number>>;
export const putOf = (s: SaveData, key: string): Record<string, number> => s.dep?.[key] ?? {};
/** 還缺的材料；全部放滿時為空物件 */
export function restOf(s: SaveData, key: string, cost: Cost): Cost {
  const put = putOf(s, key);
  return Object.fromEntries(Object.entries(cost).map(([id, n]) => [id, n! - (put[id] ?? 0)]).filter(([, n]) => (n as number) > 0)) as Cost;
}
export const isFull = (s: SaveData, key: string, cost: Cost) => !Object.keys(restOf(s, key, cost)).length;
/** 有多少放多少；不指定就全部都放。回傳放入的數量，0 表示手邊沒有還缺的材料 */
export function putIn(s: SaveData, key: string, cost: Cost, only?: string): number {
  let sum = 0;
  for (const [id, need] of Object.entries(restOf(s, key, cost))) {
    if (only && id !== only) continue;
    const n = Math.min(need!, stock(s, id));
    if (n <= 0 || !pay(s, { [id]: n })) continue;
    const all = (s.dep ??= {}), one = (all[key] ??= {});
    one[id] = (one[id] ?? 0) + n; sum += n;
  }
  return sum;
}
/** 完成或取消後清掉紀錄；回傳放過的材料 */
export function clearPut(s: SaveData, key: string): Record<string, number> {
  const old = putOf(s, key);
  if (s.dep?.[key]) { delete s.dep[key]; if (!Object.keys(s.dep).length) delete s.dep; }
  return old;
}
/** 先用放過的，再補付剩下的；材料不足時什麼都不扣 */
export function payRest(s: SaveData, key: string, cost: Cost): boolean {
  if (!pay(s, restOf(s, key, cost))) return false;
  clearPut(s, key);
  return true;
}
/** 家裡箱子裡的數量，供說明「回家拿」 */
export const atHome = (s: SaveData, id: string) => stores(s).reduce((a, x) => a + count(x.slots, id), 0);
export const validDep = (x: unknown): boolean => {
  if (typeof x !== 'object' || x === null || Array.isArray(x) || Object.keys(x).length > 400) return false;
  return Object.entries(x).every(([k, v]) => /^(plot|shop|box|boat|car|hamlet):[\w-]{1,24}$/.test(k) && typeof v === 'object' && v !== null && Object.entries(v as Record<string, number>).every(([id, n]) => isItem(id as ItemId) && Number.isInteger(n) && n > 0 && n <= 9999));
};

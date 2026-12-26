import { addStack } from './inventory.ts';
import type { Slot, Stack } from './inventory.ts';
import { item } from './items.ts';
import { CHARMS, isCharm } from './charms.ts';
import { quick, RECIPES } from './recipes.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { snapshot, stores } from './stock.ts';

/** 分解最多退回製作材料的一半；耐久越低退得越少，最少 RATE × WORN */
export const RATE = 0.5, WORN = 0.4;
/** 只有製作出來的東西能分解；烹飪、冶煉與種植的成品不行 */
const made = (id: string) => RECIPES.find((r) => r.out === id && quick(r));

/** 一件物品的原料；做成它的裝備（例如傳說武器用到的開山刀）會再拆成材料 */
function base(id: string): Cost | null {
  const r = made(id), d = item(id);
  if (!r) { // 只能撿到或兌換的裝備沒有配方，給固定材料
    if (d.cat === '武器') return { iron_bar: 8, parts: 4 };
    return d.cat === '防具' ? { cloth: 6, leather: 4 } : null;
  }
  const out: Cost = {}, add = (k: string, n: number) => { out[k as keyof Cost] = (out[k as keyof Cost] ?? 0) + n; };
  for (const [k, n] of Object.entries(r.cost)) {
    const sub = item(k).stack === 1 ? base(k) : null;
    if (sub) for (const [a, b] of Object.entries(sub)) add(a, b * n / r.n); else add(k, n / r.n);
  }
  return out;
}
/** 分解一格物品可得的材料；null 代表不能分解，空陣列代表數量太少 */
export function yields(st: Stack): [string, number][] | null {
  if (isCharm(st.id)) return [['rift_shard', CHARMS[st.id].scrap]];
  const cost = base(st.id), d = item(st.id);
  if (!cost) return null;
  const keep = d.dur ? WORN + (1 - WORN) * Math.max(0, Math.min(1, (st.d ?? d.dur) / d.dur)) : 1;
  const out = Object.entries(cost).map(([id, n]): [string, number] => [id, Math.floor(n * st.n * RATE * keep + 1e-9)]).filter(([, n]) => n > 0);
  // 單件裝備至少退 1 個主要材料；可堆疊的不保底，避免拆成小堆刷材料
  if (!out.length && d.stack === 1) out.push([Object.keys(cost)[0], 1]);
  for (const m of [...(st.m ?? []), ...(st.g ?? [])]) out.push([m, 1]); // 武器配件與寶石原樣退回
  return out;
}
export function preview(box: Slot[]): [string, number][] {
  const sum = new Map<string, number>();
  for (const st of box) for (const [id, n] of (st && yields(st)) ?? []) sum.set(id, (sum.get(id) ?? 0) + n);
  return [...sum];
}
/** 強化過、附魔過、有詞綴或傳說武器，分解前要再確認一次 */
export const precious = (st: Slot) => !!st && !!(isCharm(st.id) || st.u || st.h || st.e || st.a?.length || item(st.id).weapon?.legend);
/** 分解機器內所有能分解的物品；材料放進背包，放不下的放儲物箱，仍放不下就完全不動 */
export function recycle(s: SaveData, box: Slot[]): [string, number][] | string {
  const out = preview(box);
  if (!out.length) return box.some(Boolean) ? '裡面的東西不能分解，或數量太少' : '請先放入要分解的物品';
  const undo = snapshot(s);
  for (const [id, n] of out) {
    let left = addStack(s.inv, { id, n });
    for (const x of stores(s)) { if (!left) break; left = addStack(x.slots, { id, n: left }, x.mul); }
    if (left) { undo(); return '背包與儲物箱放不下分解後的材料'; }
  }
  box.forEach((st, i) => { if (st && yields(st)?.length) box[i] = null; });
  return out;
}

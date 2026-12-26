import { HAMLET } from './boon.ts';
import { addItem, count, removeItem } from './inventory.ts';
import { item } from './items.ts';
import { BUILDS } from './recipes.ts';
import type { Slot } from './inventory.ts';
import type { Cost } from './recipes.ts';
import type { Building, SaveData } from './save.ts';

/** 儲物箱單格堆疊倍率 */
export const storageMul = (b?: Building) => (b && BUILDS[b.t].endless ? Infinity : b?.lv ? BUILDS[b.t].storage![b.lv - 1].mul : 1);
/** 避難所的儲物箱與大櫃子；不論玩家在哪裡都能取得 */
export const stores = (s: SaveData): { slots: Slot[]; mul: number }[] =>
  s.builds.filter((b) => BUILDS[b.t].storage && b.box).map((b) => ({ slots: b.box!, mul: storageMul(b) }));
/** 放進儲物箱，回傳放不下的數量；有指定要收這種物品的箱子優先，指定收別種的排最後 */
export function putStores(s: SaveData, id: string, n: number): number {
  const cat = item(id).cat, rank = (b: Building) => (!b.tag?.take?.length ? 1 : b.tag.take.includes(cat) ? 0 : 2);
  const list = s.builds.filter((b) => BUILDS[b.t].storage && b.box).sort((a, b) => rank(a) - rank(b)).map((b) => ({ slots: b.box!, mul: storageMul(b) }));
  for (const x of list) { if (!n) break; n = addItem(x.slots, id, n, x.mul); }
  return n;
}
/** 只用儲物箱的材料付款 */
export const payStores = (s: SaveData, cost: Cost) => payFrom(stores(s).map((x) => x.slots), cost);

/** 有 1 格儲存空間的設施 */
export const isNook = (t?: string) => t === 'workbench' || t === 'furnace' || t === 'assembler';
const boxes = (s: SaveData, ok: (b: Building) => boolean): Slot[][] => s.builds.filter((b) => b.box && ok(b)).map((b) => b.box!);
/** 工作台自己的儲存格；背包放不下的成品會放在這裡 */
export const benches = (s: SaveData) => boxes(s, (b) => b.t === 'workbench');
/** 村莊倉庫租用中 */
export const rented = (s: SaveData) => (s.village.depot ?? 0) > s.time;
/** 目前的位置用得到避難所的箱櫃：在家，或在已租倉庫的河谷村 */
export const pooled = (s: SaveData) => s.player.zone === 'home' || (s.player.zone === 'village' && rented(s));
/** 可用材料來源：背包優先；在避難所（或已租倉庫的村莊）時加上所有儲物箱、大櫃子、工作台與熔爐（機器人的種子不動用） */
export const sources = (s: SaveData): Slot[][] => [
  s.inv, ...(s.player.zone === 'maze' && s.maze.d === HAMLET && s.maze.town?.box ? [s.maze.town.box] : []), ...(pooled(s) ? [...stores(s).map((x) => x.slots), ...boxes(s, (b) => isNook(b.t))] : []),
];
export const stock = (s: SaveData, id: string) => sources(s).reduce((a, x) => a + count(x, id), 0);
export const canPay = (s: SaveData, cost: Cost, times = 1) => Object.entries(cost).every(([id, n]) => stock(s, id) >= n * times);
/** 材料足夠才扣除，不會只扣一部分 */
export const pay = (s: SaveData, cost: Cost, times = 1) => payFrom(sources(s), cost, times);
function payFrom(from: Slot[][], cost: Cost, times = 1): boolean {
  if (!Object.entries(cost).every(([id, n]) => from.reduce((a, x) => a + count(x, id), 0) >= n * times)) return false;
  for (const [id, n] of Object.entries(cost)) {
    let left = n * times;
    for (const slots of from) {
      const k = Math.min(left, count(slots, id));
      if (k) { removeItem(slots, id, k); left -= k; }
    }
  }
  return true;
}
/** 記下所有來源的內容；呼叫回傳的函式即可原地還原 */
export function snapshot(s: SaveData): () => void {
  const saved = sources(s).map((slots) => ({ slots, copy: structuredClone(slots) }));
  return () => { for (const { slots, copy } of saved) slots.splice(0, slots.length, ...copy); };
}

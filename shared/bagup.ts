import { BAG_STEP, isBag } from './forge.ts';
import { capacity } from './inventory.ts';
import type { Slot, Stack } from './inventory.ts';
import { EQUIP_ORDER, item } from './items.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { pay, sources } from './stock.ts';

/** 背包強化：在工作台進行，每級多 5 格，必定成功；等級記在背包的 u 欄位 */
export const BAG_UP: { lv: number; cost: Cost }[] = [
  { lv: 5, cost: { token: 20, cloth: 8, rope: 4 } },
  { lv: 8, cost: { token: 40, leather: 6, rope: 6 } },
  { lv: 11, cost: { token: 80, leather: 10, iron_bar: 8, parts: 3 } },
  { lv: 14, cost: { token: 140, leather: 14, iron_bar: 12, parts: 6 } },
  { lv: 17, cost: { token: 240, leather: 20, titan_bar: 4, parts: 10 } },
];
const BAG = EQUIP_ORDER.indexOf('bag');
/** 強化後的背包總共增加的格數 */
export const bagSlots = (st: Pick<Stack, 'id' | 'u'>) => (item(st.id).slots ?? 0) + (st.u ?? 0) * BAG_STEP;
export function bagUpLock(s: SaveData, st: Slot | undefined): string | null {
  if (!st || !isBag(st.id)) return '這不是背包';
  const next = BAG_UP[st.u ?? 0];
  return !next ? '已達最高強化' : s.player.level < next.lv ? `需要等級 ${next.lv}` : null;
}
export function upgradeBag(s: SaveData, st: Slot | undefined): string | null {
  const err = bagUpLock(s, st);
  if (err) return err;
  if (!pay(s, BAG_UP[st!.u ?? 0].cost)) return '材料不足';
  st!.u = (st!.u ?? 0) + 1;
  if (s.equip[BAG] === st) while (s.inv.length < capacity(s)) s.inv.push(null);
  return null;
}
/** 身上穿的背包也能當材料：身上是這種背包時為 1 */
export const wornBag = (s: SaveData, id: string) => (isBag(id) && s.equip[BAG]?.id === id ? 1 : 0);
/** 用舊背包做新背包時，把強化等級帶過去：先記下材料，扣除後呼叫回傳的函式取得少掉的等級 */
export function carryBag(s: SaveData, cost: Cost): () => number {
  const id = Object.keys(cost).find(isBag), tally = () => sources(s).reduce((a, x) => a + x.reduce((n, st) => n + (st?.id === id ? st!.u ?? 0 : 0), 0), 0), had = id ? tally() : 0;
  return () => (id ? had - tally() : 0);
}

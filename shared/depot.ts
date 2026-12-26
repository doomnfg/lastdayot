import type { Building, SaveData } from './save.ts';
import { BUILDS } from './recipes.ts';
import { pay, rented } from './stock.ts';
import { priceOf } from './village.ts';

/** 村莊倉庫：租用期間在河谷村可以存取避難所的箱櫃，交易與製作也會用到箱內的東西 */
export const DEPOT = { price: 12, days: 7, max: 28 };
const DAY = 1440;
export const depotPrice = (s: SaveData) => priceOf(s, DEPOT.price);
/** 剩餘天數；沒有租用為 0 */
export const depotLeft = (s: SaveData) => (rented(s) ? (s.village.depot! - s.time) / DAY : 0);
export const depotLock = (s: SaveData) => (depotLeft(s) + DEPOT.days > DEPOT.max ? `最多預付 ${DEPOT.max} 天` : null);
/** 租用或續租；續租從到期日往後算 */
export function rentDepot(s: SaveData): string | null {
  const err = depotLock(s);
  if (err) return err;
  if (!pay(s, { token: depotPrice(s) })) return '金幣不足';
  s.village.depot = Math.round(Math.max(s.time, s.village.depot ?? 0)) + DEPOT.days * DAY;
  return null;
}
/** 避難所裡可以遠端存取的箱櫃 */
export const depotBoxes = (s: SaveData): Building[] => s.builds.filter((b) => BUILDS[b.t].storage && b.box);

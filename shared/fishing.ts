import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';

type Haul = [ItemId, number, number, number];
/** 水塘的漁獲：[物品, 權重, 最少, 最多] */
export const CATCH: Haul[] = [
  ['raw_fish', 62, 1, 1], ['raw_fish', 16, 2, 2], ['empty_bottle', 7, 1, 1], ['rope', 5, 1, 2], ['scrap', 5, 1, 2], ['token', 4, 2, 4], ['parts', 1, 1, 1],
];
/** 海釣的魚，由常見到稀有 */
export const SEA_FISH = ['mackerel', 'squid', 'grouper', 'tuna', 'lanternfish', 'coelacanth'] as const satisfies readonly ItemId[];
export const RARE_FISH: ItemId[] = ['tuna', 'lanternfish', 'coelacanth'];
/** 漁港外海的漁獲 */
export const SEA_CATCH: Haul[] = [
  ['mackerel', 36, 1, 2], ['squid', 17, 1, 2], ['grouper', 14, 1, 1], ['tuna', 4, 1, 1], ['lanternfish', 2, 1, 1], ['coelacanth', 0.6, 1, 1],
  ['rope', 6, 1, 3], ['scrap', 6, 1, 3], ['empty_bottle', 5, 1, 2], ['token', 6, 3, 6], ['parts', 2, 1, 2],
];
export const isFish = (id: string) => id === 'raw_fish' || (SEA_FISH as readonly string[]).includes(id);
/** 魚咬鉤後可收竿的秒數 */
export const BITE_WINDOW = 1.2;
/** 魚餌讓等待時間縮短的比例 */
export const BAIT_HASTE = 0.4;
export const biteDelay = (roll = Math.random(), bait = false) => (2.5 + roll * 4.5) * (bait ? 1 - BAIT_HASTE : 1);
export interface Cast { /** 在海邊 */ sea?: boolean; night?: boolean; bait?: boolean; /** 深海釣竿 */ deep?: boolean }
/** 稀有魚的權重倍率：魚餌 ×2、深海釣竿 ×2，燈籠魚在夜裡 ×4 */
export const rareMul = (id: ItemId, c: Cast) => (RARE_FISH.includes(id) ? (c.bait ? 2 : 1) * (c.deep ? 2 : 1) * (id === 'lanternfish' && c.night ? 4 : 1) : 1);
export const haulOf = (c: Cast): Haul[] => (c.sea ? SEA_CATCH.map(([id, w, lo, hi]): Haul => [id, w * rareMul(id, c), lo, hi]) : CATCH);
export function catchFish(roll = Math.random(), size = Math.random(), c: Cast = {}): { id: ItemId; n: number } {
  const list = haulOf(c);
  let r = roll * list.reduce((a, x) => a + x[1], 0);
  for (const [id, w, lo, hi] of list) if ((r -= w) < 0) return { id, n: lo + Math.floor(size * (hi - lo + 1)) };
  return { id: list[0][0], n: 1 };
}
/** 記錄釣到的魚；海魚也算進「釣到的魚」總數。第一次釣到這種海魚時回傳 true */
export function logFish(s: SaveData, id: ItemId, n: number): boolean {
  const c = s.stats.crafted;
  if (!isFish(id)) return false;
  c.raw_fish = (c.raw_fish ?? 0) + n;
  if (id === 'raw_fish') return false;
  const first = !c[id];
  c[id] = (c[id] ?? 0) + n;
  return first;
}
export const seaKinds = (s: SaveData) => SEA_FISH.filter((id) => s.stats.crafted[id]).length;

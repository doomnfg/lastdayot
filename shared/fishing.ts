import type { ItemId } from './items.ts';
import type { RealmId } from './realm.ts';
import type { SaveData } from './save.ts';

type Haul = [ItemId, number, number, number];
/** 水塘的漁獲：[物品, 權重, 最少, 最多] */
export const CATCH: Haul[] = [
  ['raw_fish', 34, 1, 1], ['raw_fish', 8, 2, 2], ['crucian', 13, 1, 2], ['carp', 8, 1, 1], ['river_shrimp', 8, 2, 4], ['catfish', 4, 1, 1], ['trout', 3, 1, 1], ['eel', 1, 1, 1], ['empty_bottle', 7, 1, 1], ['rope', 5, 1, 2], ['scrap', 5, 1, 2], ['token', 4, 2, 4], ['parts', 1, 1, 1],
];
/** 水塘的淡水魚種，不含雜魚 */
export const POND_FISH = ['crucian', 'carp', 'river_shrimp', 'catfish', 'trout', 'eel'] as const satisfies readonly ItemId[];
/** 海釣的魚，由常見到稀有 */
export const SEA_FISH = ['mackerel', 'saury', 'squid', 'octopus', 'grouper', 'puffer', 'tuna', 'lobster', 'lanternfish', 'coelacanth'] as const satisfies readonly ItemId[];
/** 異世界魚池：每個世界一種，加上到處都有但很難釣的星辰錦鯉 */
export const REALM_CATCH: Record<RealmId, ItemId> = { xian: 'spirit_carp', war: 'iron_fish', dead: 'bone_fish', ember: 'flame_fish' };
export const REALM_FISH = ['spirit_carp', 'iron_fish', 'bone_fish', 'flame_fish', 'star_koi'] as const satisfies readonly ItemId[];
/** 每座異世界的魚池可以釣幾次 */
export const REALM_CASTS = 8;
export const RARE_FISH: ItemId[] = ['eel', 'tuna', 'lobster', 'lanternfish', 'coelacanth', 'star_koi'];
/** 漁港外海的漁獲 */
export const SEA_CATCH: Haul[] = [
  ['mackerel', 36, 1, 2], ['squid', 14, 1, 2], ['saury', 8, 1, 3], ['octopus', 7, 1, 1], ['puffer', 3, 1, 1], ['lobster', 2.5, 1, 1], ['grouper', 14, 1, 1], ['tuna', 4, 1, 1], ['lanternfish', 2, 1, 1], ['coelacanth', 0.6, 1, 1],
  ['rope', 6, 1, 3], ['scrap', 6, 1, 3], ['empty_bottle', 5, 1, 2], ['token', 6, 3, 6], ['parts', 2, 1, 2],
];
export const isFish = (id: string) => id === 'raw_fish' || (POND_FISH as readonly string[]).includes(id) || (SEA_FISH as readonly string[]).includes(id) || (REALM_FISH as readonly string[]).includes(id);
/** 魚咬鉤後可收竿的秒數 */
export const BITE_WINDOW = 1.2;
/** 魚餌讓等待時間縮短的比例 */
export const BAIT_HASTE = 0.4;
export const biteDelay = (roll = Math.random(), bait = false) => (2.5 + roll * 4.5) * (bait ? 1 - BAIT_HASTE : 1);
export interface Cast { /** 在海邊 */ sea?: boolean; /** 在異世界的魚池 */ realm?: RealmId; night?: boolean; bait?: boolean; /** 深海釣竿 */ deep?: boolean; /** 0 春、1 夏、2 秋、3 冬 */ season?: number }
/** 只在特定時候多起來的魚：夜裡或當季的權重倍率 */
export const HABIT: Partial<Record<ItemId, { night?: number; season?: number[]; mul?: number; text: string }>> = {
  catfish: { night: 3, text: '夜裡較多' }, eel: { night: 4, text: '夜裡較多' }, lanternfish: { night: 4, text: '夜裡較多' },
  trout: { season: [3, 0], mul: 3, text: '冬春較多' }, saury: { season: [2], mul: 4, text: '秋天較多' }, octopus: { season: [1], mul: 2, text: '夏天較多' },
};
/** 權重倍率：稀有魚用魚餌 ×2、深海釣竿 ×2，再乘上夜晚與季節的習性 */
export function rareMul(id: ItemId, c: Cast): number {
  const h = HABIT[id];
  return (RARE_FISH.includes(id) ? (c.bait ? 2 : 1) * (c.deep ? 2 : 1) : 1) * (h?.night && c.night ? h.night : 1) * (h?.season && c.season !== undefined && h.season.includes(c.season) ? h.mul! : 1);
}
const realmHaul = (w: RealmId): Haul[] => [[REALM_CATCH[w], 56, 1, 2], ['token', 16, 5, 10], ['raw_fish', 12, 2, 3], ['parts', 6, 1, 3], ['rift_shard', 4, 1, 1], ['star_koi', 3, 1, 1]];
export const haulOf = (c: Cast): Haul[] => (c.realm ? realmHaul(c.realm) : c.sea ? SEA_CATCH : CATCH).map(([id, w, lo, hi]): Haul => [id, w * rareMul(id, c), lo, hi]);
export function catchFish(roll = Math.random(), size = Math.random(), c: Cast = {}): { id: ItemId; n: number } {
  const list = haulOf(c);
  let r = roll * list.reduce((a, x) => a + x[1], 0);
  for (const [id, w, lo, hi] of list) if ((r -= w) < 0) return { id, n: lo + Math.floor(size * (hi - lo + 1)) };
  return { id: list[0][0], n: 1 };
}
/** 記錄釣到的魚；都算進「釣到的魚」總數。第一次釣到這個魚種時回傳 true */
export function logFish(s: SaveData, id: ItemId, n: number): boolean {
  const c = s.stats.crafted;
  if (!isFish(id)) return false;
  c.raw_fish = (c.raw_fish ?? 0) + n;
  if (id === 'raw_fish') return false;
  const first = !c[id];
  c[id] = (c[id] ?? 0) + n;
  return first;
}
export const pondKinds = (s: SaveData) => POND_FISH.filter((id) => s.stats.crafted[id]).length;
export const realmKinds = (s: SaveData) => REALM_FISH.filter((id) => s.stats.crafted[id]).length;
export const seaKinds = (s: SaveData) => SEA_FISH.filter((id) => s.stats.crafted[id]).length;

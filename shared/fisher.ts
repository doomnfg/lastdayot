import { RARE_FISH, REALM_FISH } from './fishing.ts';
import { giveItem } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot } from './stock.ts';
import { priceOf, RANKS, repRank, usedToday, useToday, villageDay } from './village.ts';
import { rng } from './worldgen.ts';

/** 漁販：在河谷村與漁港收購漁獲、賣釣具；兩處共用每天的數量 */
export interface FishBuy { id: ItemId; /** 一次賣出的數量 */ n: number; token: number; /** 每天收購次數 */ limit: number }
export const FISH_BUYS: FishBuy[] = [
  { id: 'raw_fish', n: 5, token: 2, limit: 4 }, { id: 'mackerel', n: 3, token: 2, limit: 5 }, { id: 'squid', n: 2, token: 2, limit: 5 }, { id: 'grouper', n: 1, token: 3, limit: 5 },
  { id: 'tuna', n: 1, token: 9, limit: 3 }, { id: 'lanternfish', n: 1, token: 14, limit: 3 }, { id: 'coelacanth', n: 1, token: 45, limit: 1 },
  { id: 'crucian', n: 3, token: 2, limit: 4 }, { id: 'carp', n: 2, token: 3, limit: 4 }, { id: 'river_shrimp', n: 6, token: 3, limit: 4 }, { id: 'catfish', n: 1, token: 2, limit: 4 }, { id: 'trout', n: 1, token: 2, limit: 4 }, { id: 'eel', n: 1, token: 9, limit: 3 },
  { id: 'saury', n: 3, token: 3, limit: 4 }, { id: 'octopus', n: 1, token: 2, limit: 4 }, { id: 'puffer', n: 1, token: 7, limit: 3 }, { id: 'lobster', n: 1, token: 12, limit: 3 },
  { id: 'spirit_carp', n: 1, token: 6, limit: 4 }, { id: 'iron_fish', n: 1, token: 6, limit: 4 }, { id: 'bone_fish', n: 1, token: 6, limit: 4 }, { id: 'flame_fish', n: 1, token: 6, limit: 4 }, { id: 'star_koi', n: 1, token: 50, limit: 1 },
];
export interface FishSale { id: ItemId; n: number; price: number; stock: number; rank: number }
export const FISH_SALES: FishSale[] = [
  { id: 'bait', n: 5, price: 4, stock: 6, rank: 0 }, { id: 'fishing_rod', n: 1, price: 6, stock: 1, rank: 0 }, { id: 'iron_rod', n: 1, price: 20, stock: 1, rank: 0 }, { id: 'deep_rod', n: 1, price: 85, stock: 1, rank: 2 },
];
/** 今日高價收購的魚；只從一般漁獲中挑選 */
export const FISH_BONUS = 1.5;
export const hotFish = (day: number): ItemId => { const list = FISH_BUYS.filter((b) => !RARE_FISH.includes(b.id) && !(REALM_FISH as readonly string[]).includes(b.id)); return list[Math.floor(rng(day * 8123 + 41)() * list.length)].id; };
export const fishPrice = (s: SaveData, b: FishBuy) => Math.ceil(b.token * (hotFish(villageDay(s)) === b.id ? FISH_BONUS : 1));
const left = (s: SaveData, key: string, max: number) => Math.max(0, max - usedToday(s, key));
export const buysLeft = (s: SaveData, b: FishBuy) => left(s, `fish:${b.id}`, b.limit);
export const salesLeft = (s: SaveData, o: FishSale) => left(s, `tackle:${o.id}`, o.stock);

export function sellFish(s: SaveData, i: number): string | null {
  const b = FISH_BUYS[i];
  if (!b) return '沒有收購這種魚';
  if (!buysLeft(s, b)) return '今天收夠了，明天再來';
  const undo = snapshot(s);
  if (!pay(s, { [b.id]: b.n })) return `${item(b.id).name}不足`;
  if (giveItem(s, 'token', fishPrice(s, b))) { undo(); return '背包已滿'; }
  useToday(s, `fish:${b.id}`);
  return null;
}
/** 把所有還收的漁獲一次賣掉；回傳得到的代幣 */
export function sellAllFish(s: SaveData): { token: number; err?: string } {
  let token = 0;
  for (let i = 0; i < FISH_BUYS.length; i++) for (;;) {
    const err = sellFish(s, i);
    if (err === '背包已滿') return { token, err };
    if (err) break;
    token += fishPrice(s, FISH_BUYS[i]);
  }
  return token ? { token } : { token, err: '沒有能賣的漁獲' };
}
export function buyTackle(s: SaveData, i: number): string | null {
  const o = FISH_SALES[i];
  if (!o) return '沒有這項商品';
  if (repRank(s) < o.rank) return `聲望達到「${RANKS[o.rank].name}」才賣`;
  if (!salesLeft(s, o)) return '今天賣完了';
  const undo = snapshot(s);
  if (!pay(s, { token: priceOf(s, o.price) })) return '代幣不足';
  if (giveItem(s, o.id, o.n)) { undo(); return '背包已滿'; }
  useToday(s, `tackle:${o.id}`);
  return null;
}

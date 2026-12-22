import type { ItemId } from './items.ts';

/** 漁獲：[物品, 權重, 最少, 最多] */
export const CATCH: [ItemId, number, number, number][] = [
  ['raw_fish', 62, 1, 1], ['raw_fish', 16, 2, 2], ['empty_bottle', 7, 1, 1], ['rope', 5, 1, 2], ['scrap', 5, 1, 2], ['token', 4, 2, 4], ['parts', 1, 1, 1],
];
/** 魚咬鉤後可收竿的秒數 */
export const BITE_WINDOW = 1.2;
export const biteDelay = (roll = Math.random()) => 2.5 + roll * 4.5;
export function catchFish(roll = Math.random(), size = Math.random()): { id: ItemId; n: number } {
  let r = roll * CATCH.reduce((a, c) => a + c[1], 0);
  for (const [id, w, lo, hi] of CATCH) if ((r -= w) < 0) return { id, n: lo + Math.floor(size * (hi - lo + 1)) };
  return { id: 'raw_fish', n: 1 };
}

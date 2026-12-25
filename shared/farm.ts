import type { SaveData } from './save.ts';
import { effect, FARM_TWIN, rank } from './skills.ts';

/** 每收成 1 份，留下 1 顆種子的基本機率；自己動手與農作機器人相同 */
export const SEED_BACK = 0.5;
export const seedOdds = (s: SaveData) => SEED_BACK + effect('farmer', rank(s, 'farmer'));
/** 農業專家：每收成 1 份，多得同樣一份作物的機率 */
export const twinOdds = (s: SaveData) => effect('farmer', rank(s, 'farmer')) * FARM_TWIN;
/** 收成 k 份時，額外得到的種子數與多收的份數 */
export function reap(s: SaveData, k: number, roll = Math.random): { seeds: number; twin: number } {
  const a = seedOdds(s), b = twinOdds(s);
  let seeds = 0, twin = 0;
  for (let i = 0; i < k; i++) { if (roll() < a) seeds++; if (b > 0 && roll() < b) twin++; }
  return { seeds, twin };
}

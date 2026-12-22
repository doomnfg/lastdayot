import { removeItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';

/** 遊戲內代幣拉霸機；代幣只能在遊戲中取得與使用 */
export type Prize = [ItemId, number, number];
/** [物品, 數量, 權重] */
export const JACKPOT: Prize[] = [['skill_book', 1, 4], ['smg', 1, 2], ['rifle', 1, 2], ['plate_vest', 1, 2], ['shotgun', 1, 2], ['farm_robot', 1, 1]];
export const RARE: Prize[] = [['medkit', 1, 3], ['parts', 3, 3], ['ammo_9mm', 20, 3], ['ammo_rifle', 8, 2], ['shell', 10, 2], ['adrenaline', 1, 2], ['iron_bar', 5, 3]];
export interface Machine { name: string; bet: number; jackpot: number; rare: number; back: number; tokens: number }
/** 三台機器：jackpot / rare / back 為機率，tokens 為小獎退回的代幣 */
export const MACHINES: Machine[] = [
  { name: '幸運機', bet: 1, jackpot: 0.02, rare: 0.12, back: 0.2, tokens: 3 },
  { name: '黃金機', bet: 3, jackpot: 0.06, rare: 0.24, back: 0.2, tokens: 7 },
  { name: '末日機', bet: 10, jackpot: 0.2, rare: 0.4, back: 0.2, tokens: 20 },
];
export interface Spin { kind: 'jackpot' | 'rare' | 'back' | 'none'; id?: ItemId; n: number }

export function pickPrize(pool: Prize[], roll: number): { id: ItemId; n: number } {
  let k = roll * pool.reduce((a, p) => a + p[2], 0);
  const p = pool.find((x) => (k -= x[2]) < 0) ?? pool[0];
  return { id: p[0], n: p[1] };
}
/** 扣代幣並決定結果；獎品由呼叫端發放 */
export function spin(s: SaveData, i: number, roll = Math.random(), pick = Math.random()): Spin | string {
  const m = MACHINES[i];
  if (!m) return '沒有這台機器';
  if (!removeItem(s.inv, 'token', m.bet)) return `需要 ${m.bet} 枚代幣`;
  if (roll < m.jackpot) return { kind: 'jackpot', ...pickPrize(JACKPOT, pick) };
  if (roll < m.jackpot + m.rare) return { kind: 'rare', ...pickPrize(RARE, pick) };
  if (roll < m.jackpot + m.rare + m.back) return { kind: 'back', id: 'token', n: m.tokens };
  return { kind: 'none', n: 0 };
}

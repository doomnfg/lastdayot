import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { pay } from './stock.ts';

/** 遊戲內金幣拉霸機；金幣只能在遊戲中取得與使用 */
export type Prize = [ItemId, number, number];
/** [物品, 數量, 權重] */
export type Tier = 'legend' | 'jackpot' | 'rare';
export const TIERS: Record<Tier, { icon: string; name: string }> = { legend: { icon: '👑', name: '傳說大獎' }, jackpot: { icon: '💎', name: '大獎' }, rare: { icon: '⭐', name: '中獎' } };
/** odds 為各級機率；back 為小獎機率，tokens 為小獎退回的金幣 */
export interface Machine { name: string; theme: string; bet: number; odds: Record<Tier, number>; back: number; tokens: number; pool: Record<Tier, Prize[]> }
/** 三台機器各有主題。獎品轉賣給迷宮商人的平均所得必須低於投入（有測試把關） */
export const MACHINES: Machine[] = [
  { name: '幸運機', theme: '外出補給', bet: 1, odds: { legend: 0.003, jackpot: 0.025, rare: 0.14 }, back: 0.18, tokens: 3, pool: {
    legend: [['gene1', 1, 3], ['rift_shard', 1, 3], ['treasure_map', 1, 2]],
    jackpot: [['home_scroll', 2, 4], ['blueprint', 1, 3], ['adrenaline', 1, 3], ['whetstone', 1, 2], ['pet_vest', 1, 2], ['ruby1', 1, 1], ['emerald1', 1, 1], ['sapphire1', 1, 1]],
    rare: [['bandage', 3, 3], ['repair_kit', 1, 2], ['hotpot', 1, 2], ['ammo_9mm', 8, 3], ['nails', 20, 2], ['grenade', 1, 2], ['antidote', 1, 2]],
  } },
  { name: '黃金機', theme: '強化與寶石', bet: 3, odds: { legend: 0.006, jackpot: 0.045, rare: 0.24 }, back: 0.18, tokens: 6, pool: {
    legend: [['ruby3', 1, 1], ['emerald3', 1, 1], ['sapphire3', 1, 1], ['topaz3', 1, 1], ['amethyst3', 1, 1], ['skill_book', 3, 2]],
    jackpot: [['skill_book', 1, 4], ['gene1', 1, 3], ['rift_shard', 1, 3], ['ruby2', 1, 1], ['emerald2', 1, 1], ['sapphire2', 1, 1], ['topaz2', 1, 1], ['amethyst2', 1, 1], ['pet_plate', 1, 2], ['collar_swift', 1, 1], ['collar_claw', 1, 1]],
    rare: [['blueprint', 1, 3], ['medkit', 1, 3], ['home_scroll', 1, 3], ['parts', 2, 3], ['silver_bar', 2, 2], ['ammo_rifle', 5, 2], ['ruby1', 1, 1], ['topaz1', 1, 1], ['amethyst1', 1, 1]],
  } },
  { name: '末日機', theme: '傳說武器與丹藥', bet: 10, odds: { legend: 0.015, jackpot: 0.13, rare: 0.38 }, back: 0.17, tokens: 20, pool: {
    legend: [['blood_blade', 1, 3], ['storm_bow', 1, 3], ['quake_hammer', 1, 3], ['frost_smg', 1, 2], ['dragon_shotgun', 1, 2], ['judge_rifle', 1, 1], ['gene2', 1, 3]],
    jackpot: [['gene1', 2, 4], ['rift_shard', 2, 4], ['skill_book', 1, 3], ['hunter_badge', 6, 3], ['meteor_bar', 2, 3], ['mark_gene', 1, 1], ['mark_might', 1, 1], ['mark_iron', 1, 1]],
    rare: [['pill_spirit', 1, 2], ['pill_power', 1, 2], ['pill_soul', 1, 2], ['pill_guard', 1, 2], ['titan_bar', 1, 3], ['medkit', 2, 3], ['adrenaline', 1, 3], ['home_scroll', 2, 2], ['dynamite', 3, 2], ['blueprint', 1, 2]],
  } },
];
export interface Spin { kind: Tier | 'back' | 'none'; id?: ItemId; n: number }

export function pickPrize(pool: Prize[], roll: number): { id: ItemId; n: number } {
  let k = roll * pool.reduce((a, p) => a + p[2], 0);
  const p = pool.find((x) => (k -= x[2]) < 0) ?? pool[0];
  return { id: p[0], n: p[1] };
}
/** 扣金幣並決定結果；獎品由呼叫端發放 */
export function spin(s: SaveData, i: number, roll = Math.random(), pick = Math.random()): Spin | string {
  const m = MACHINES[i];
  if (!m) return '沒有這台機器';
  if (!pay(s, { token: m.bet })) return `需要 ${m.bet} 枚金幣`;
  let k = roll;
  for (const x of Object.keys(TIERS) as Tier[]) if ((k -= m.odds[x]) < 0) return { kind: x, ...pickPrize(m.pool[x], pick) };
  return k < m.back ? { kind: 'back', id: 'token', n: m.tokens } : { kind: 'none', n: 0 };
}

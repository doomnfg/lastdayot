import type { ItemId } from './items.ts';
import { arenaWorld } from './raid.ts';
import { maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { rushRule, trialSave } from './weekly.ts';
import type { World } from './worldgen.ts';
import type { EnemyType } from './zones.ts';

/** 首領連戰：在競技場依序挑戰各地首領，比打倒的數量，同數量比時間；裝備固定，規則每週更換 */
export const RUSH_BOSSES: EnemyType[] = ['boss', 'clown', 'butcher', 'kraken', 'captain', 'warden', 'titan', 'ringmaster', 'chimera'];
/** 首領之間的休息秒數與恢復的生命比例 */
export const RUSH_REST = 5, RUSH_HEAL = 0.4;
/** 維修包數量：九隻首領的總生命很高，要留給揮空與小怪的餘裕 */
export const RUSH_KITS = 8;
/** 愈後面的首領愈強 */
export const rushPower = (i: number) => ({ hp: 0.75 + 0.07 * i, dmg: 0.8 + 0.05 * i });
export function rushSave(week: number): SaveData {
  const s = trialSave(week, rushRule(week));
  s.rush = true; s.arena = true; s.player.level = 25;
  for (const st of s.inv) if (st && ['ammo_9mm', 'shell', 'arrow'].includes(st.id)) st.n = 99;
  // 比迷宮挑戰多帶兩份彈藥
  for (const id of ['ammo_9mm', 'shell', 'arrow'] as const) if (s.inv.some((x) => x?.id === id)) for (let k = 0; k < 2; k++) { const i = s.inv.indexOf(null); if (i >= 0) s.inv[i] = { id, n: 99 }; }
  for (const st of s.inv) if (st?.id === 'repair_kit') st.n = RUSH_KITS;
  Object.assign(s.player, { x: 0, z: 12 }); s.player.hp = maxHp(s);
  return s;
}
export const rushWorld = (week: number): World => ({ ...arenaWorld(week * 3 + 1), enemies: [] });
type Loot = [ItemId, number][];
export const RUSH_TIERS: { d: number; items: Loot }[] = [
  { d: 1, items: [['token', 15], ['medkit', 1]] }, { d: 3, items: [['token', 30], ['parts', 4]] }, { d: 6, items: [['token', 50], ['skill_book', 1], ['blueprint', 2]] },
  { d: 9, items: [['token', 80], ['skill_book', 2], ['topaz2', 1]] },
];
export const rushGot = (s: Pick<SaveData, 'rushed'>, week: number) => (s.rushed?.week === week ? s.rushed.tier : 0);
/** 依打倒的數量領取還沒領過的獎勵；每週每階一次 */
export function claimRush(s: Pick<SaveData, 'rushed'>, week: number, kills: number): Loot {
  const from = rushGot(s, week), to = RUSH_TIERS.filter((t) => kills >= t.d).length, sum = new Map<ItemId, number>();
  if (to <= from) return [];
  s.rushed = { week, tier: to };
  for (const t of RUSH_TIERS.slice(from, to)) for (const [id, n] of t.items) sum.set(id, (sum.get(id) ?? 0) + n);
  return [...sum];
}
export const validRush = (x: unknown) => { const r = x as { week: number; tier: number }; return typeof r === 'object' && r !== null && Number.isInteger(r.week) && r.week >= 0 && Number.isInteger(r.tier) && r.tier >= 0 && r.tier <= RUSH_TIERS.length; };

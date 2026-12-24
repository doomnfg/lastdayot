import { newStack } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { arenaWorld } from './raid.ts';
import { maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { rushRule, trialSave } from './weekly.ts';
import type { World } from './worldgen.ts';
import { ENEMIES } from './zones.ts';
import type { EnemyType } from './zones.ts';

const AMMO = ['ammo_9mm', 'shell', 'arrow'];

/** 首領連戰：在競技場依序挑戰各地首領，比打倒的數量，同數量比時間；裝備固定，規則每週更換 */
export const RUSH_BOSSES: EnemyType[] = ['boss', 'clown', 'butcher', 'kraken', 'captain', 'warden', 'titan', 'ringmaster', 'chimera'];
/** 首領之間的休息秒數與恢復的生命比例 */
export const RUSH_REST = 5, RUSH_HEAL = 0.4;
/** 維修包數量：九隻首領的總生命很高，要留給揮空與小怪的餘裕 */
export const RUSH_KITS = 8;
/** 打倒全部九隻後可選擇的無限挑戰：生命與傷害以同一基準逐隻成長，不受首領種類影響，保證一隻比一隻強；速度與攻擊頻率有上限 */
export const ENDLESS = { hp: 2400, dmg: 44, hpUp: 1.08, dmgUp: 1.07, fast: 0.02, fastMax: 1.4, cd: 0.03, cdMin: 0.55, medkit: 2 };
/** 第 i 隻（從 0 起算）是哪一種首領；九隻一輪 */
export const rushBoss = (i: number): EnemyType => RUSH_BOSSES[i % RUSH_BOSSES.length];
/** 進入無限挑戰後的第幾隻；前九隻為 0 */
export const endlessOf = (i: number) => Math.max(0, i - RUSH_BOSSES.length + 1);
/** 愈後面的首領愈強；數值為該首領基礎能力的倍率 */
export function rushPower(i: number): { hp: number; dmg: number; fast: number; cd: number } {
  const n = endlessOf(i), b = ENEMIES[rushBoss(i)];
  if (!n) return { hp: 0.75 + 0.07 * i, dmg: 0.8 + 0.05 * i, fast: 1, cd: 1 };
  return { hp: ENDLESS.hp * ENDLESS.hpUp ** (n - 1) / b.hp, dmg: ENDLESS.dmg * ENDLESS.dmgUp ** (n - 1) / b.dmg, fast: Math.min(ENDLESS.fastMax, 1 + ENDLESS.fast * n), cd: Math.max(ENDLESS.cdMin, 1 - ENDLESS.cd * n) };
}
/** 無限挑戰每一隻之前的整備：裝備修好、損壞的武器補回、彈藥補滿、急救包補到 2 個；勝負只看打得過多強的首領 */
export function rushSupply(s: SaveData, week: number) {
  const all = () => [...s.inv, ...s.equip], put = (x: Slot) => { const i = s.inv.indexOf(null); if (i >= 0) s.inv[i] = x; };
  for (const x of all()) if (x && item(x.id).dur) x.d = Math.max(x.d ?? 0, item(x.id).dur!);
  const kit = rushSave(week), want = new Map<string, number>();
  for (const x of [...kit.inv, ...kit.equip]) if (x) want.set(x.id, (want.get(x.id) ?? 0) + x.n);
  for (const [id, n] of want) {
    const d = item(id as ItemId), goal = d.dur ? n : AMMO.includes(id) ? n : id === 'medkit' ? ENDLESS.medkit : 0; let left = goal - all().reduce((a, x) => a + (x?.id === id ? x.n : 0), 0);
    for (const x of s.inv) if (left > 0 && x?.id === id && !d.dur) { const k = Math.min(left, 99 - x.n); x.n += k; left -= k; }
    while (left > 0) { const k = d.dur ? 1 : Math.min(99, left); put({ ...newStack(id as ItemId), n: k }); left -= k; }
  }
  s.player.food = s.player.water = 100;
}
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
  { d: 12, items: [['token', 100], ['skill_book', 1], ['ruby2', 1]] }, { d: 15, items: [['token', 150], ['blueprint', 5], ['emerald2', 1]] }, { d: 18, items: [['token', 250], ['skill_book', 3], ['amethyst2', 1]] },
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

import type { ItemId } from './items.ts';
import { REALM_IDS, REALMS } from './realm.ts';
import type { RealmGrade, RealmId } from './realm.ts';
import type { SaveData } from './save.ts';
import { SETS } from './sets.ts';
import { foeName } from './world.ts';
import { ZONE_IDS, ZONES } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 特定武器與防具要先學會設計圖才能製作；設計圖由指定首領掉落，學會後永久有效（存在 save.learned） */
export const BOSS_PLANS: Partial<Record<EnemyType, ItemId[]>> = {
  boss: ['quake_hammer'],
  butcher: ['blood_blade'],
  ringmaster: ['storm_bow'],
  conductor: ['titan_shield'],
  kraken: ['meteor_bow'],
  titan: ['titan_sword'],
  snowbeast: ['polar_hood', 'polar_coat', 'polar_gloves', 'polar_boots', 'polar_belt', 'polar_cloak', 'polar_pants'],
  foreman: ['titan_helmet', 'titan_vest', 'titan_gloves', 'titan_boots', 'titan_belt', 'titan_pants'],
  // 槍械的設計圖只放在監獄，其他首領給近戰、弓與防具
  warden: ['dragon_shotgun', 'frost_smg', 'judge_rifle'],
  chimera: ['meteor_helmet', 'meteor_vest', 'meteor_gloves', 'meteor_boots', 'meteor_belt', 'meteor_pants', 'meteor_cloak', 'pet_meteor'],
  captain: ['meteor_sword'],
  bloodlord: ['crimson_blade', 'crimson_shield'],
};
export const PLAN_BOSSES = Object.keys(BOSS_PLANS) as EnemyType[];
/** 套裝以外，各世界首領另外會掉的設計圖 */
const MORE: Partial<Record<RealmId, ItemId[]>> = { ember: ['pet_dragon'] };
/** 異世界套裝：SETS 的鍵名與世界相同 */
export const plansOf = (w: RealmId) => [...(SETS[w].parts as ItemId[]), ...(MORE[w] ?? [])];
export const PLAN_IDS: ItemId[] = [...PLAN_BOSSES.flatMap((t) => BOSS_PLANS[t]!), ...REALM_IDS.flatMap(plansOf)];
const NEED = new Set<string>(PLAN_IDS);
export const needPlan = (id: string) => NEED.has(id);
/** 改版前就做過的裝備視為已經學會 */
export const planKnown = (s: SaveData, id: string) => !needPlan(id) || !!s.learned?.includes(id as ItemId) || !!s.stats.crafted[id];
const spots = (t: EnemyType) => ZONE_IDS.filter((z) => ZONES[z].enemies[t]).map((z) => ZONES[z].name).join('／');
export const bossHint = (t: EnemyType) => `${t === 'bloodlord' ? '血月之夜野外' : spots(t)}的${foeName(t)}`;
export const realmHint = (w: RealmId) => `異世界「${REALMS[w].name}」的${REALMS[w].boss}`;
/** 設計圖從哪裡取得；不需要設計圖時為空字串 */
export function planHint(id: string): string {
  const t = PLAN_BOSSES.find((b) => (BOSS_PLANS[b] as string[]).includes(id)), w = REALM_IDS.find((r) => (plansOf(r) as string[]).includes(id));
  return t ? bossHint(t) : w ? realmHint(w) : '';
}
/** 異世界每次通關取得的張數 */
export const PLAN_DROP: Record<RealmGrade, number> = { D: 1, C: 1, B: 1, A: 2, S: 2 };
/** 從還沒學會的裡面隨機學會幾張，不會重複 */
function learn(s: SaveData, pool: ItemId[], n: number, r: () => number): ItemId[] {
  const lack = pool.filter((id) => !planKnown(s, id)), got: ItemId[] = [];
  while (got.length < n && lack.length) got.push(...lack.splice(Math.min(lack.length - 1, Math.floor(r() * lack.length)), 1));
  if (got.length) s.learned = [...(s.learned ?? []), ...got];
  return got;
}
export const dropPlans = (s: SaveData, w: RealmId, g: RealmGrade, r: () => number) => learn(s, plansOf(w), PLAN_DROP[g], r);
/** 野外首領倒下：學會一張；挑戰模式、首領連戰與競技場不算 */
export const bossPlan = (s: SaveData, t: EnemyType, r: () => number): ItemId | undefined => (s.mode || s.rush || s.arena ? undefined : learn(s, BOSS_PLANS[t] ?? [], 1, r)[0]);
export const validLearned = (x: unknown) => x === undefined || (Array.isArray(x) && new Set(x).size === x.length && x.every((id) => NEED.has(id as string)));

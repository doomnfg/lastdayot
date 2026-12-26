import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import type { EnemyType } from './zones.ts';

/** 傷勢：被敵人打中時有機率發生，用對應的醫療品治療，放著不管也會慢慢痊癒 */
export type WoundId = 'bleed' | 'frac' | 'poison';
export interface WoundDef { name: string; icon: string; /** 自然痊癒的遊戲分鐘 */ min: number; cure: ItemId; text: string }
export const WOUNDS: Record<WoundId, WoundDef> = {
  bleed: { name: '流血', icon: '🩸', min: 120, cure: 'bandage', text: '生命持續流失，也不會自然恢復' },
  frac: { name: '骨折', icon: '🦴', min: 600, cure: 'splint', text: '移動變慢 30%，不能奔跑與翻滾' },
  poison: { name: '中毒', icon: '☠️', min: 240, cure: 'antidote', text: '生命緩慢流失，體力恢復減半' },
};
export const WOUND_IDS = Object.keys(WOUNDS) as WoundId[];
/** 可以治好的傷勢；急救包處理外傷，血清全部治好 */
export const CURES: Partial<Record<string, WoundId[]>> = { bandage: ['bleed'], splint: ['frac'], antidote: ['poison'], medkit: ['bleed', 'frac'], serum: ['bleed', 'frac', 'poison'] };
/** 每分鐘流失的生命；傷勢本身不會致死，最低剩 FLOOR */
export const LOSS = { bleed: 0.4, poison: 0.22 }, FLOOR = 5;
export const FRAC_SPEED = 0.7;

export const has = (s: SaveData, k: WoundId) => (s.wounds?.[k] ?? 0) > s.time;
export const woundsOf = (s: SaveData) => WOUND_IDS.filter((k) => has(s, k));
export function cure(s: SaveData, list: readonly WoundId[]): WoundId[] {
  const done = list.filter((k) => has(s, k));
  for (const k of done) delete s.wounds![k];
  if (s.wounds && !Object.keys(s.wounds).length) delete s.wounds;
  return done;
}
/** 這個物品能治好目前的哪些傷勢 */
export const curable = (s: SaveData, id: string) => (CURES[id] ?? []).filter((k) => has(s, k));
/** 治療某種傷勢要用背包哪一格：先用專用的，再用急救包與血清；沒有則回傳 -1 */
export function cureSlot(s: SaveData, k: WoundId): number {
  for (const id of [WOUNDS[k].cure, 'medkit', 'serum']) if (CURES[id]!.includes(k)) { const i = s.inv.findIndex((x) => x?.id === id); if (i >= 0) return i; }
  return -1;
}
/** 流血或中毒時不會自然恢復 */
export const noRegen = (s: SaveData) => has(s, 'bleed') || has(s, 'poison');
/** 推進傷勢 */
export function tickWounds(s: SaveData, min: number) {
  if (!s.wounds) return;
  const loss = ((has(s, 'bleed') ? LOSS.bleed : 0) + (has(s, 'poison') ? LOSS.poison : 0)) * min, p = s.player;
  if (loss && p.hp > FLOOR) p.hp = Math.max(FLOOR, p.hp - loss);
  for (const k of WOUND_IDS) if (s.wounds[k] !== undefined && !has(s, k)) delete s.wounds[k];
  if (!Object.keys(s.wounds).length) delete s.wounds;
}

/** 各種敵人造成的傷勢與機率；沒列出的用 COMMON */
const COMMON: [WoundId, number] = ['bleed', 0.07];
const ODDS: Partial<Record<EnemyType, [WoundId, number]>> = {
  wolf: ['bleed', 0.12], leopard: ['bleed', 0.2], miner: ['bleed', 0.1], icefang: ['bleed', 0.12], snowbeast: ['frac', 0.16], foreman: ['frac', 0.18], overlord: ['bleed', 0.2], bloodlord: ['bleed', 0.22], butcher: ['bleed', 0.25], wendigo: ['bleed', 0.2], raider: ['bleed', 0.12], raven: ['bleed', 0.16], swordling: ['bleed', 0.13], ghoul: ['bleed', 0.1], finner: ['bleed', 0.1], runner: ['bleed', 0.09], crawler: ['bleed', 0.09], pirate: ['bleed', 0.14], captain: ['bleed', 0.22], jester: ['bleed', 0.1], mirror: ['bleed', 0.14], ringmaster: ['bleed', 0.2],
  brute: ['frac', 0.2], breaker: ['frac', 0.18], boss: ['frac', 0.16], titan: ['frac', 0.16], warden: ['frac', 0.16], golem: ['frac', 0.18], cavalry: ['frac', 0.14], raidlord: ['frac', 0.12], crab: ['frac', 0.13], wargod: ['frac', 0.15], boar: ['frac', 0.08], hippo: ['frac', 0.18], krampus: ['frac', 0.14], nian: ['frac', 0.14], eden: ['frac', 0.14],
  nurse: ['poison', 0.12], bloater: ['poison', 0.2], jelly: ['poison', 0.2], rat: ['poison', 0.05], talisman: ['poison', 0.1], wraith: ['poison', 0.08], lich: ['poison', 0.14], kraken: ['poison', 0.14], mutant: ['poison', 0.14], chimera: ['poison', 0.2], drowned: ['poison', 0.12], mora: ['poison', 0.12],
};
/** 新手期不會骨折或中毒，流血機率減半 */
export const GREEN_LV = 3;
export const oddsOf = (t: EnemyType): readonly [WoundId, number] => ODDS[t] ?? COMMON;
/** 被打中後是否受傷；防護愈高機率愈低。回傳新增加的傷勢 */
export function inflict(s: SaveData, [k, p]: readonly [WoundId, number], guard: number, roll = Math.random()): WoundId | null {
  const green = s.player.level < GREEN_LV;
  if (k === 'poison' && s.equip[1]?.id === 'hazmat') return null;
  if (has(s, k) || (green && k !== 'bleed') || roll >= p * (1 - guard * 0.6) * (green ? 0.5 : 1)) return null;
  (s.wounds ??= {})[k] = Math.round(s.time) + WOUNDS[k].min;
  return k;
}
export const validWounds = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x) && Object.entries(x).every(([k, n]) => Object.hasOwn(WOUNDS, k) && Number.isFinite(n) && (n as number) >= 0);

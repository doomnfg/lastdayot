import { bountyOf } from './bounty.ts';
import type { SaveData } from './save.ts';
import { KEEPER } from './peddler.ts';
import { LORD } from './blood.ts';
import { inRealm } from './realm.ts';
import { TIERS, tierOf } from './tier.ts';
import { isBoss } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 30 級以上的首領：生命繼續成長，並限制每秒能扣的生命。30 級以下完全不變 */
export const BOSS_GROW = {
  from: 30, /** 90 級時生命多幾倍；之後不再增加 */ add: 4, top: 90,
  /** 各關卡難度分到多少生命成長；愈難的關卡原本的倍率愈高，分到的就愈少 */ share: [1, 1, 0.8, 0.6],
  /** 60 級起傷害多多少，以及各關卡難度分到多少；地獄不加 */ dmg: 0.4, dmgTop: 60, dmgShare: [1, 1, 0.5, 0],
  /** 每秒最多扣掉生命上限的比例，依關卡難度；只加生命擋不住爆發型職業，地獄要靠更低的上限拉長戰鬥 */ cap: [0.08, 0.08, 0.05, 0.03],
  /** S 級異世界 */ s: { share: 0.4, cap: 0.05 },
};
/** 生命成長：30 級 1 倍、60 級 4 倍、90 級 5 倍 */
export function bossHp(lv: number, share = 1): number {
  const G = BOSS_GROW, t = Math.max(0, Math.min(1, (lv - G.from) / (G.top - G.from)));
  return 1 + G.add * t * (2 - t) * share;
}
export function bossDmg(lv: number, tier = 1): number {
  const G = BOSS_GROW; return 1 + G.dmg * Math.max(0, Math.min(1, (lv - G.from) / (G.dmgTop - G.from))) * G.dmgShare[tier];
}
export interface Grown { hp: number; dmg: number; /** 每秒最多扣掉的比例；0 為不限制 */ cap: number }
export const NOT_GROWN: Grown = { hp: 1, dmg: 1, cap: 0 };
/**
 * 這隻首領要不要成長。已有自己難度規則的不疊加：
 * 首領連戰、每週挑戰、塔防等模式、迷宮、世界首領、屍潮與村莊防衛、繼承試煉、競技場、翻臉的店主、四五星懸賞。
 * 緋紅領主與異界召喚的生命本來就會隨等級或階段提高，只套用每秒上限。
 */
export function grown(s: SaveData, z: ZoneId, id: string, t: EnemyType, lv = s.player.level): Grown {
  if (lv <= BOSS_GROW.from || !isBoss(t)) return NOT_GROWN;
  if (s.mode || s.rush || s.week !== undefined || s.arena || z === 'maze' || z === 'home' || z === 'village') return NOT_GROWN;
  if (/^(siege|horde|night|heir|pit$|arena$|rush)/.test(id) || id === KEEPER) return NOT_GROWN;
  const b = /^bountyk?(\d+)/.exec(id), q = b && s.bounty?.list[Number(b[1])];
  if (q !== null && q !== undefined && bountyOf(q).stars > 3) return NOT_GROWN;
  const cap = BOSS_GROW.cap[1];
  if (z === 'abyss') return { hp: 1, dmg: 1, cap };
  if (id === LORD.id) return { hp: 1, dmg: 1, cap: BOSS_GROW.cap[tierOf(s, z)] ?? cap };
  // 異世界：D～A 級比照普通但不加傷害；S 級原本就有 15 倍生命，只分到一部分，連傷害一起提高
  if (inRealm(s)) return s.realm?.now?.g === 'S' ? { hp: bossHp(lv, BOSS_GROW.s.share), dmg: bossDmg(lv), cap: BOSS_GROW.s.cap } : { hp: bossHp(lv), dmg: 1, cap };
  const tier = id === 'plotboss' || id === 'festboss' ? 1 : Math.max(0, Math.min(TIERS.length - 1, tierOf(s, z)));
  return { hp: bossHp(lv, BOSS_GROW.share[tier]), dmg: bossDmg(lv, tier), cap: BOSS_GROW.cap[tier] };
}

/** 每秒上限：額度最多存一秒，隨時間補回。回傳真正扣掉的與被抵擋的傷害 */
export interface Room { max: number; cap: number; room: number }
export function soak(e: Room, dmg: number): { real: number; blocked: number } {
  if (!e.cap) return { real: dmg, blocked: 0 };
  const real = Math.min(dmg, Math.floor(e.room)); e.room -= real;
  return { real, blocked: dmg - real };
}
export const refill = (e: Room, dt: number) => { if (e.cap) e.room = Math.min(e.max * e.cap, e.room + e.max * e.cap * dt); };

import type { ItemDef } from './items.ts';

/** 近戰武器的招式：矛突刺貫穿、斧橫掃、鎚擊暈、刀劍連斬 */
export type Stance = 'thrust' | 'cleave' | 'crush' | 'slash' | 'fist';
const KIND: Record<string, Stance> = {
  spear: 'thrust', iron_spear: 'thrust', harpoon: 'thrust', dragon_lance: 'thrust', army_halberd: 'thrust',
  battle_axe: 'cleave', soul_scythe: 'cleave', meteor_sword: 'cleave', hatchet: 'cleave', iron_hatchet: 'cleave', steel_hatchet: 'cleave', titan_hatchet: 'cleave',
  nail_bat: 'crush', quake_hammer: 'crush', iron_hammer: 'crush', mallet: 'crush', pickaxe: 'crush', iron_pickaxe: 'crush', steel_pickaxe: 'crush', titan_pickaxe: 'crush',
};
export const THRUST = { n: 2, dmg: 0.7, half: 0.75 }, CLEAVE = { n: 3, dmg: 0.5 }, CRUSH_STUN = { p: 0.2, sec: 0.8 }, COMBO = { n: 3, gap: 1.6, dmg: 0.5 };
/** 蓄力重擊：蓄滿秒數、體力、傷害倍率與蓄力時的移動速度 */
export const HEAVY = { sec: 0.7, cost: 25, mul: 2.2, walk: 0.5, cd: 0.9, reach: 1.4, sweep: 0.7, wave: 2.6, stun: 1.4 };
/** 重擊往前衝的距離；刀劍會穿過一般敵人，其他武器停在敵人面前 */
export const LUNGE: Record<Stance, number> = { slash: 5.5, thrust: 2.5, cleave: 2.5, crush: 2.5, fist: 1.5 };
/** 重擊自動對準敵人的額外距離 */
export const lungeAim = (k: Stance) => (k === 'slash' ? 3 : 1.5);
export const stanceOf = (id: string | undefined, w?: ItemDef['weapon']): Stance => (!id ? 'fist' : KIND[id] ?? (w && !w.ammo ? 'slash' : 'fist'));
export const STANCES: Record<Stance, { name: string; icon: string; text: string; heavy: string }> = {
  thrust: { name: '突刺', icon: '🔱', text: `貫穿身後 ${THRUST.n} 隻敵人（${THRUST.dmg * 100}% 傷害）`, heavy: '往前跨步，長距離貫穿一直線的敵人' },
  cleave: { name: '橫掃', icon: '🪓', text: `同時掃到面前另外 ${CLEAVE.n} 隻敵人（${CLEAVE.dmg * 100}% 傷害）`, heavy: '往前跨步旋轉一圈，打中周圍所有敵人' },
  crush: { name: '重鎚', icon: '🔨', text: `${CRUSH_STUN.p * 100}% 機率把敵人打暈 ${CRUSH_STUN.sec} 秒`, heavy: '往前躍進震地，周圍的敵人都會暈眩' },
  slash: { name: '連斬', icon: '⚔️', text: `連續命中的每第 ${COMBO.n} 刀傷害 +${COMBO.dmg * 100}%`, heavy: '往前衝刺一大段，斬過路上的敵人' },
  fist: { name: '徒手', icon: '✊', text: '沒有特別的招式', heavy: '往前跨步，用力一拳' },
};
/** 起點往 (dx,dz) 方向的直線上，橫向距離在 half 之內的目標，由近到遠 */
export function lined<T extends { x: number; z: number }>(list: T[], x: number, z: number, dx: number, dz: number, len: number, half: number): T[] {
  return list.map((e) => ({ e, t: (e.x - x) * dx + (e.z - z) * dz, off: Math.abs((e.x - x) * dz - (e.z - z) * dx) })).filter((h) => h.t > -0.3 && h.t <= len && h.off <= half).sort((a, b) => a.t - b.t).map((h) => h.e);
}

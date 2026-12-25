import type { Slot } from './inventory.ts';

/** 套裝加成；全部為比例 */
export interface Bonus { speed: number; needs: number; stealth: number; ranged: number; melee: number; heal: number; regen: number; guard: number }
export const NO_BONUS: Bonus = { speed: 0, needs: 0, stealth: 0, ranged: 0, melee: 0, heal: 0, regen: 0, guard: 0 };
export interface SetDef { name: string; /** 頭、身體、手、腳 */ parts: [string, string, string, string]; two: Partial<Bonus>; four: Partial<Bonus>; text: [string, string] }
/** 穿 2 件與 4 件各有一段效果，4 件時兩段都生效 */
export const SETS: Record<string, SetDef> = {
  scav: { name: '拾荒套裝', parts: ['cloth_cap', 'cloth_shirt', 'cloth_gloves', 'sandals'], two: { speed: 0.05 }, four: { needs: 0.2 }, text: ['移動速度 +5%', '食物與水分消耗 −20%'] },
  hunter: { name: '獵人套裝', parts: ['leather_cap', 'leather_vest', 'leather_gloves', 'boots'], two: { stealth: 0.2 }, four: { ranged: 0.15 }, text: ['潛行時被發現的距離 −20%', '弓與槍械傷害 +15%'] },
  medic: { name: '醫護套裝', parts: ['medic_cap', 'medic_coat', 'medic_gloves', 'medic_shoes'], two: { heal: 0.5 }, four: { heal: 0.5, regen: 1 }, text: ['醫療品效果 +50%', '醫療品效果加倍，自然恢復加倍'] },
  titan: { name: '鈦合金套裝', parts: ['titan_helmet', 'titan_vest', 'titan_gloves', 'titan_boots'], two: { speed: 0.05, guard: 0.05 }, four: { melee: 0.15, ranged: 0.15, guard: 0.07 }, text: ['移動速度 +5%，受到的傷害再 −5%', '近戰與遠程傷害 +15%，受到的傷害再 −12%'] },
  meteor: { name: '隕鐵套裝', parts: ['meteor_helmet', 'meteor_vest', 'meteor_gloves', 'meteor_boots'], two: { guard: 0.1 }, four: { melee: 0.3, guard: 0.08, regen: 0.5 }, text: ['受到的傷害再 −10%', '近戰傷害 +30%，受到的傷害再 −18%，自然恢復 +50%'] },
  polar: { name: '極地套裝', parts: ['polar_hood', 'polar_coat', 'polar_gloves', 'polar_boots'], two: { needs: 0.1, speed: 0.04 }, four: { regen: 0.6, guard: 0.1, speed: 0.04 }, text: ['食物與水分消耗 −10%，移動速度 +4%', '自然恢復 +60%，受到的傷害再 −10%，移動速度 +8%'] },
  // 異世界套裝：鍵名與 realm.ts 的世界相同，設計圖由首領掉落
  xian: { name: '飛仙套裝', parts: ['jade_crown', 'jade_robe', 'jade_wraps', 'jade_boots'], two: { speed: 0.08 }, four: { melee: 0.2, speed: 0.07, needs: 0.2 }, text: ['移動速度 +8%', '近戰傷害 +20%，移動速度 +15%，食物與水分消耗 −20%'] },
  war: { name: '戰神套裝', parts: ['war_plume', 'war_armor', 'war_gauntlets', 'war_boots'], two: { guard: 0.08 }, four: { melee: 0.25, guard: 0.08 }, text: ['受到的傷害再 −8%', '近戰傷害 +25%，受到的傷害再 −16%'] },
  dead: { name: '亡者套裝', parts: ['bone_crown', 'bone_armor', 'bone_claws', 'bone_boots'], two: { regen: 0.5 }, four: { regen: 0.7, stealth: 0.3, ranged: 0.12, melee: 0.12 }, text: ['自然恢復 +50%', '自然恢復 +120%，被發現的距離 −30%，近戰與遠程傷害 +12%'] },
  ember: { name: '雙龍套裝', parts: ['dragon_horns', 'dragon_mail', 'dragon_claws', 'dragon_boots'], two: { ranged: 0.1 }, four: { ranged: 0.15, melee: 0.15, guard: 0.08 }, text: ['弓與槍械傷害 +10%', '弓與槍械傷害 +25%，近戰傷害 +15%，受到的傷害再 −8%'] },
  riot: { name: '鎮暴套裝', parts: ['helmet', 'plate_vest', 'combat_gloves', 'steel_boots'], two: { guard: 0.08 }, four: { melee: 0.2, guard: 0.07 }, text: ['受到的傷害再 −8%', '近戰傷害 +20%，受到的傷害再 −15%'] },
};
export const setOf = (id: string) => Object.values(SETS).find((x) => x.parts.includes(id));
export const setCount = (equip: Slot[], d: SetDef) => d.parts.filter((id) => equip.some((e) => e?.id === id)).length;
export const activeSets = (equip: Slot[]) => Object.values(SETS).map((d) => ({ d, n: setCount(equip, d) })).filter((x) => x.n >= 2);
export function setBonus(equip: Slot[]): Bonus {
  const out = { ...NO_BONUS };
  for (const { d, n } of activeSets(equip)) for (const b of n >= 4 ? [d.two, d.four] : [d.two]) for (const [k, v] of Object.entries(b)) out[k as keyof Bonus] += v;
  return out;
}

import { mealBonus } from './meal.ts';
import { dreamBonus } from './dream.ts';
import { worldBonus } from './world.ts';
import type { SaveData } from './save.ts';
import { afterBonus } from './after.ts';
import { bondBonus } from './bond.ts';
import { boonBonus } from './boon.ts';
import { branchBonus } from './branch.ts';
import { festBonus } from './festival.ts';
import { loopBonus } from './loop.ts';
import { realmBonus } from './realm.ts';
import { titleBonus } from './title.ts';
import { talentBonus } from './talent.ts';

export interface SkillDef { name: string; icon: string; group: '戰鬥' | '採集' | '生存' | '製作'; max: number; desc: (rank: number) => string }
const pct = (n: number) => `${Math.round(n * 100)}%`;
/** 每級效果；數值集中在此，說明文字與實際計算共用 */
const PER = { melee: 0.1, ranged: 0.08, stealth: 0.12, harvest: 0.12, care: 0.15, scavenge: 0.3, vitality: 12, stomach: 0.08, swift: 0.04, hands: 0.15, thrift: 0.08, beast: 0.15 };
export type SkillId = keyof typeof PER;
export const SKILLS: Record<SkillId, SkillDef> = {
  melee: { name: '近戰專精', icon: '⚔️', group: '戰鬥', max: 5, desc: (r) => `近戰傷害 +${pct(PER.melee * r)}` },
  ranged: { name: '神射手', icon: '🎯', group: '戰鬥', max: 5, desc: (r) => `弓與槍械傷害 +${pct(PER.ranged * r)}` },
  stealth: { name: '暗影步', icon: '👣', group: '戰鬥', max: 3, desc: (r) => `潛行時被發現的距離 -${pct(PER.stealth * r)}` },
  harvest: { name: '豐收', icon: '🌲', group: '採集', max: 5, desc: (r) => `砍樹、挖礦、採草與撿拾時，${pct(PER.harvest * r)} 機率獲得雙倍資源` },
  care: { name: '愛惜裝備', icon: '🔧', group: '採集', max: 3, desc: (r) => `${pct(PER.care * r)} 機率不損耗工具與武器` },
  scavenge: { name: '拾荒者', icon: '🔍', group: '採集', max: 3, desc: (r) => `開新箱子時 ${pct(PER.scavenge * r)} 機率多一份物資` },
  vitality: { name: '強健體魄', icon: '❤️', group: '生存', max: 5, desc: (r) => `生命上限 +${PER.vitality * r}` },
  stomach: { name: '省吃儉用', icon: '🍖', group: '生存', max: 5, desc: (r) => `食物與水分消耗 -${pct(PER.stomach * r)}` },
  swift: { name: '疾行', icon: '👟', group: '生存', max: 3, desc: (r) => `移動速度 +${pct(PER.swift * r)}` },
  hands: { name: '巧手', icon: '✋', group: '製作', max: 3, desc: (r) => `製作時間 -${pct(PER.hands * r)}` },
  thrift: { name: '精打細算', icon: '♻️', group: '製作', max: 5, desc: (r) => `製作時 ${pct(PER.thrift * r)} 機率不耗材料` },
  beast: { name: '馴獸師', icon: '🐾', group: '製作', max: 3, desc: (r) => `寵物傷害 +${pct(PER.beast * r)}` },
};
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
export const isSkill = (id: string): id is SkillId => Object.hasOwn(SKILLS, id);
export const rank = (s: SaveData, id: SkillId) => s.skills[id] ?? 0;
/** 天賦、祝福、職業進階與稱號的加成 */
export const extra = (s: SaveData, stat: string) => talentBonus(s, stat) + boonBonus(s, stat) + branchBonus(s, stat) + bondBonus(s, stat) + afterBonus(s, stat) + loopBonus(s, stat) + festBonus(s, stat) + worldBonus(s, stat) + titleBonus(s, stat) + realmBonus(s, stat) + dreamBonus(s, stat) + mealBonus(s, stat);
/** 技能、天賦與祝福的總加成；都沒有為 0 */
export const bonus = (s: SaveData, id: SkillId) => PER[id] * rank(s, id) + extra(s, id);
export const skillPoints = (s: SaveData) => s.player.level - 1 + s.books - Object.values(s.skills).reduce((a, b) => a + b, 0);
export function learn(s: SaveData, id: SkillId): string | null {
  if (rank(s, id) >= SKILLS[id].max) return '已達最高級';
  if (skillPoints(s) < 1) return '技能點不足，升級或閱讀技能書可獲得';
  s.skills[id] = rank(s, id) + 1;
  if (id === 'vitality') s.player.hp += PER.vitality;
  return null;
}

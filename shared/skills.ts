import { elderBonus } from './elders.ts';
import { roomBonus } from './rooms.ts';
import { blessBonus } from './bless.ts';
import { beaconBonus } from './beacon.ts';
import { mealBonus, PILL_LONG } from './meal.ts';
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
import { geneBonus } from './gene.ts';
import { talentBonus } from './talent.ts';
import { trailBonus } from './trail.ts';
import { treeBonus } from './jobtree.ts';
import { ultBonus, ultCost } from './perks.ts';

export interface SkillDef { name: string; icon: string; group: '戰鬥' | '採集' | '生存' | '製作'; max: number; desc: (rank: number) => string; /** 進階技能的前置技能與等級，全部滿足才能學 */ need?: Partial<Record<string, number>> }
const pct = (n: number) => `${Math.round(n * 100)}%`;
/** 每級效果；數值集中在此，說明文字與實際計算共用 */
const PER = { melee: 0.1, ranged: 0.08, stealth: 0.12, harvest: 0.12, care: 0.15, scavenge: 0.3, farmer: 0.08, vitality: 12, stomach: 0.08, swift: 0.04, hands: 0.15, thrift: 0.08, beast: 0.15,
  appetite: 10, heavy: 0.03, execute: 0.1, salvo: 0.06, assassin: 0.12, deft: 0.05, fortune: 0.02, mend: 0.15, runner: 0.07, vigor: 10, medic: 0.08, artisan: 2, alchemy: PILL_LONG };
/** 上限提高後，超過原本上限的等級每級加得較少：[原本上限, 之後每級] */
const LATE: Partial<Record<keyof typeof PER, [number, number]>> = {
  melee: [5, 0.06], ranged: [5, 0.05], harvest: [5, 0.04], vitality: [5, 8], stomach: [5, 0.02], thrift: [5, 0.02], vigor: [5, 6], appetite: [5, 6],
  stealth: [3, 0.07], care: [3, 0.025], scavenge: [3, 0.05], swift: [3, 0.03], hands: [3, 0.025], beast: [3, 0.1],
};
/** 某技能學到 r 級的總效果 */
export const effect = (id: keyof typeof PER, r: number) => { const [cap, more] = LATE[id] ?? [Infinity, 0]; return PER[id] * Math.min(r, cap) + more * Math.max(0, r - cap); };
export type SkillId = keyof typeof PER;
/** 農業專家多收一份的機率，是留種加成的幾倍 */
export const FARM_TWIN = 1.25;
/** 處決技能的生命門檻 */
export const EXECUTE_AT = 0.3;
export const SKILLS: Record<SkillId, SkillDef> = {
  melee: { name: '近戰專精', icon: '⚔️', group: '戰鬥', max: 10, desc: (r) => `近戰傷害 +${pct(effect('melee', r))}` },
  ranged: { name: '神射手', icon: '🎯', group: '戰鬥', max: 10, desc: (r) => `弓與槍械傷害 +${pct(effect('ranged', r))}` },
  stealth: { name: '暗影步', icon: '👣', group: '戰鬥', max: 5, desc: (r) => `潛行時被發現的距離 -${pct(effect('stealth', r))}` },
  harvest: { name: '豐收', icon: '🌲', group: '採集', max: 10, desc: (r) => `砍樹、挖礦、採草與撿拾時，${pct(effect('harvest', r))} 機率獲得雙倍資源` },
  care: { name: '愛惜裝備', icon: '🔧', group: '採集', max: 5, desc: (r) => `${pct(effect('care', r))} 機率不損耗工具與武器` },
  scavenge: { name: '拾荒者', icon: '🔍', group: '採集', max: 5, desc: (r) => `開新箱子時 ${pct(effect('scavenge', r))} 機率多一份物資` },
  farmer: { name: '農業專家', icon: '🌾', group: '採集', max: 5, desc: (r) => `菜圃收成時留下種子的機率 +${pct(effect('farmer', r))}，並有 ${pct(effect('farmer', r) * FARM_TWIN)} 機率多收一份作物，農作機器人也適用` },
  vitality: { name: '強健體魄', icon: '❤️', group: '生存', max: 10, desc: (r) => `生命上限 +${effect('vitality', r)}` },
  stomach: { name: '省吃儉用', icon: '🍖', group: '生存', max: 10, desc: (r) => `食物與水分消耗 -${pct(effect('stomach', r))}` },
  swift: { name: '疾行', icon: '👟', group: '生存', max: 5, desc: (r) => `移動速度 +${pct(effect('swift', r))}` },
  hands: { name: '巧手', icon: '✋', group: '製作', max: 5, desc: (r) => `製作時間 -${pct(effect('hands', r))}` },
  thrift: { name: '精打細算', icon: '♻️', group: '製作', max: 10, desc: (r) => `製作時 ${pct(effect('thrift', r))} 機率不耗材料` },
  beast: { name: '馴獸師', icon: '🐾', group: '製作', max: 5, desc: (r) => `寵物傷害 +${pct(effect('beast', r))}` },
  vigor: { name: '體能鍛鍊', icon: '🫁', group: '生存', max: 10, desc: (r) => `體力上限 +${effect('vigor', r)}，奔跑更久、能連續翻滾更多次` },
  appetite: { name: '飲食鍛鍊', icon: '🍱', group: '生存', max: 10, desc: (r) => `食物與水分上限 +${effect('appetite', r)}，出門能撐更久` },
  // 進階技能
  heavy: { name: '重擊', icon: '🔨', group: '戰鬥', max: 5, need: { melee: 5 }, desc: (r) => `近戰攻擊 ${pct(effect('heavy', r))} 機率造成雙倍傷害` },
  execute: { name: '處決', icon: '🗡️', group: '戰鬥', max: 3, need: { melee: 8, heavy: 3 }, desc: (r) => `對生命低於 ${pct(EXECUTE_AT)} 的敵人傷害 +${pct(effect('execute', r))}` },
  salvo: { name: '省彈射擊', icon: '🏹', group: '戰鬥', max: 5, need: { ranged: 5 }, desc: (r) => `${pct(effect('salvo', r))} 機率不消耗箭矢與彈藥` },
  assassin: { name: '無聲獵手', icon: '🌑', group: '戰鬥', max: 5, need: { stealth: 3 }, desc: (r) => `背刺傷害 +${pct(effect('assassin', r))}` },
  deft: { name: '熟練採集', icon: '⛏️', group: '採集', max: 5, need: { harvest: 5 }, desc: (r) => `採集速度 +${pct(effect('deft', r))}` },
  fortune: { name: '搜身', icon: '🪙', group: '採集', max: 5, need: { scavenge: 3 }, desc: (r) => `擊倒感染者時 ${pct(effect('fortune', r))} 機率多得 1 枚金幣` },
  mend: { name: '再生', icon: '💗', group: '生存', max: 5, need: { vitality: 5 }, desc: (r) => `吃飽喝足時的生命恢復速度 +${pct(effect('mend', r))}` },
  runner: { name: '長跑者', icon: '🏃', group: '生存', max: 5, need: { swift: 3 }, desc: (r) => `奔跑與翻滾消耗的體力 -${pct(effect('runner', r))}` },
  medic: { name: '戰地醫術', icon: '⚕️', group: '製作', max: 5, need: { hands: 3 }, desc: (r) => `醫療用品的恢復量 +${pct(effect('medic', r))}` },
  alchemy: { name: '丹道', icon: '⚗️', group: '製作', max: 5, need: { medic: 2 }, desc: (r) => `丹藥的持續時間 +${pct(effect('alchemy', r))}，服用時計算；料理不受影響` },
  artisan: { name: '工匠之道', icon: '🛠️', group: '製作', max: 5, need: { thrift: 5 }, desc: (r) => `每完成一份手作或工作台製作，獲得 ${effect('artisan', r)} 經驗` },
};
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
export const isSkill = (id: string): id is SkillId => Object.hasOwn(SKILLS, id);
export const rank = (s: SaveData, id: SkillId) => s.skills[id] ?? 0;
/** 天賦、祝福、職業進階與稱號的加成 */
export const extra = (s: SaveData, stat: string) => talentBonus(s, stat) + boonBonus(s, stat) + branchBonus(s, stat) + bondBonus(s, stat) + afterBonus(s, stat) + loopBonus(s, stat) + festBonus(s, stat) + worldBonus(s, stat) + titleBonus(s, stat) + realmBonus(s, stat) + dreamBonus(s, stat) + mealBonus(s, stat) + beaconBonus(s, stat) + geneBonus(s, stat) + trailBonus(s, stat) + blessBonus(s, stat) + treeBonus(s, stat) + ultBonus(s, stat) + roomBonus(s, stat) + elderBonus(s, stat);
/** 技能、天賦與祝福的總加成；都沒有為 0 */
export const bonus = (s: SaveData, id: SkillId) => effect(id, rank(s, id)) + extra(s, id);
export const skillPoints = (s: SaveData) => s.player.level - 1 + s.books - Object.values(s.skills).reduce((a, b) => a + b, 0) - ultCost(s.ults, s.ults2);
/** 還沒滿足的前置技能 */
export const missing = (s: SaveData, id: SkillId) => (Object.entries(SKILLS[id].need ?? {}) as [SkillId, number][]).filter(([k, n]) => rank(s, k) < n);
export function learn(s: SaveData, id: SkillId): string | null {
  if (rank(s, id) >= SKILLS[id].max) return '已達最高級';
  const miss = missing(s, id);
  if (miss.length) return `需要先學會${miss.map(([k, n]) => `${SKILLS[k].name} ${n} 級`).join('、')}`;
  if (skillPoints(s) < 1) return '技能點不足，升級或閱讀技能書可獲得';
  s.skills[id] = rank(s, id) + 1;
  if (id === 'vitality') s.player.hp += effect(id, rank(s, id)) - effect(id, rank(s, id) - 1);
  return null;
}

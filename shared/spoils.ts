import type { Part, Wounds } from './fight.ts';
import type { ItemId } from './items.ts';
import type { EnemyType } from './zones.ts';

/** 首領身上能打壞的部位：頭、手、腿各有自己的名稱與材料。打壞後少一招，材料放進首領寶箱 */
export type Limb3 = 'head' | 'arm' | 'leg';
export type SpoilId = 'boss_horn' | 'boss_wing' | 'boss_blade';
type Row = [name: string, mat: SpoilId];
const H = 'boss_horn', W = 'boss_wing', B = 'boss_blade';
const p = (head: string, h: SpoilId, arm: string, a: SpoilId, leg: string, l: SpoilId): Record<Limb3, Row> => ({ head: [head, h], arm: [arm, a], leg: [leg, l] });
export const SPOILS: Partial<Record<EnemyType, Record<Limb3, Row>>> = {
  boss: p('額角', H, '巨拳', B, '膝甲', H), titan: p('藥劑頭罩', H, '變異右臂', B, '腿筋', W), butcher: p('鐵面罩', H, '剁骨刀', B, '圍裙護腿', W), clown: p('紅鼻面具', H, '炸彈手套', B, '彈簧鞋', W), overlord: p('王冠', H, '審判之刃', B, '披甲戰裙', W),
  foreman: p('礦工頭盔', H, '鑽頭', B, '液壓腿', W), warden: p('警盔', H, '電擊警棍', B, '鐵靴', H), zero: p('顱骨裝甲', H, '血清針臂', B, '強化腿', W), siren: p('喉部聲囊', W, '長爪', B, '裙襬薄膜', W), raven: p('鴉羽頭飾', H, '羽刃', B, '黑羽披風', W),
  eden: p('主鏡頭', H, '雷射砲臂', B, '懸浮器', W), mora: p('星角頭冠', H, '咒術法杖', B, '符文長袍', W), krampus: p('彎羊角', H, '禮物袋鉤', B, '蹄子', H), wendigo: p('鹿角', H, '骨爪', B, '腿骨', H), chrono: p('鐘面', H, '時針長劍', B, '發條腿', W),
  nian: p('獨角', H, '前爪', B, '尾鰭', W), drowned: p('水草頭冠', W, '船錨', B, '腳鐐', B), moonhare: p('長耳', W, '月杵', B, '後腿筋', W), jack: p('南瓜頭', H, '鐮刀', B, '藤蔓腿', W), snowbeast: p('冰角', H, '前掌', B, '後腿', W),
  fallen: p('道冠', H, '仙劍', B, '雲袖', W), wargod: p('獸面盔', H, '戰戟', B, '戰靴', H), lich: p('骨冠', H, '死靈法杖', B, '幽影長袍', W), pyro: p('炎角', H, '右翼', W, '尾刺', H), cryo: p('霜角', H, '左翼', W, '尾刺', H),
  captain: p('船長帽骷髏', H, '彎刀', B, '木腿', B), kraken: p('喙', H, '主觸手', W, '吸盤腕足', W), ringmaster: p('面具', H, '長鞭', B, '高禮靴', W), chimera: p('獸角', H, '巨爪', B, '薄翼', W), conductor: p('車長帽徽', H, '提燈', B, '鐵軌腿甲', B),
  bloodlord: p('血冠', H, '緋紅利爪', B, '蝠翼', W), roc: p('鷹喙', H, '右翼', W, '利爪', B), wyrm: p('熔岩角', H, '前爪', B, '背甲', H),
};
export const spoilOf = (t: EnemyType, part: Part): Row | null => (part === 'body' ? null : SPOILS[t]?.[part] ?? null);
/** 已打壞的部位數 */
export const brokenN = (w: Wounds) => Number(w.noArm) + Number(w.noLeg) + Number(!!w.noHead);
/** 打壞一個部位得到的材料數量 */
export const spoilN = (level: number) => (level >= 20 ? 2 : 1);
export const spoilItems = (t: EnemyType, w: Wounds, level: number): [ItemId, number][] => (['head', 'arm', 'leg'] as const).filter((k) => (k === 'head' ? w.noHead : k === 'arm' ? w.noArm : w.noLeg)).flatMap((k) => { const r = spoilOf(t, k); return r ? [[r[1], spoilN(level)] as [ItemId, number]] : []; });

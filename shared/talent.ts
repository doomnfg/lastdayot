import { count, removeItem } from './inventory.ts';
import type { SaveData } from './save.ts';

export const GRADES = ['C', 'B', 'A', 'S', 'SS', 'SSS'] as const;
export type Grade = (typeof GRADES)[number];
/** 抽到各等級的機率（%），合計 100 */
export const ODDS: Record<Grade, number> = { SSS: 1, SS: 4, S: 10, A: 20, B: 30, C: 35 };
/** 各等級的效果倍率，以 C 級為 1；S 以上刻意大幅拉開 */
const POWER: Record<Grade, number> = { C: 1, B: 1.5, A: 2.2, S: 4, SS: 7, SSS: 12 };

export type TalentStat = 'melee' | 'ranged' | 'harvest' | 'scavenge' | 'vitality' | 'swift' | 'guard' | 'heal' | 'regen' | 'xp';
export interface TalentDef { name: string; icon: string; stat: TalentStat; /** C 級的數值 */ unit: number; text: (v: string) => string }
export const TALENTS: Record<string, TalentDef> = {
  warlord: { name: '戰神', icon: '⚔️', stat: 'melee', unit: 0.05, text: (v) => `近戰傷害 +${v}` },
  hawkeye: { name: '鷹眼', icon: '🎯', stat: 'ranged', unit: 0.04, text: (v) => `弓與槍械傷害 +${v}` },
  bulwark: { name: '鐵壁', icon: '🛡️', stat: 'guard', unit: 0.03, text: (v) => `受到的傷害 −${v}` },
  giant: { name: '巨人體魄', icon: '❤️', stat: 'vitality', unit: 10, text: (v) => `生命上限 +${v}` },
  wind: { name: '風行者', icon: '👟', stat: 'swift', unit: 0.02, text: (v) => `移動速度 +${v}` },
  earth: { name: '大地之子', icon: '🌲', stat: 'harvest', unit: 0.05, text: (v) => `採集時 ${v} 機率獲得雙倍資源` },
  lucky: { name: '福星', icon: '🍀', stat: 'scavenge', unit: 0.07, text: (v) => `開新箱子時 ${v} 機率多一份物資` },
  healer: { name: '聖手', icon: '💊', stat: 'heal', unit: 0.1, text: (v) => `醫療品效果 +${v}` },
  undying: { name: '不死身', icon: '♾️', stat: 'regen', unit: 0.4, text: (v) => `自然恢復速度 +${v}` },
  prodigy: { name: '奇才', icon: '📖', stat: 'xp', unit: 0.05, text: (v) => `獲得的經驗 +${v}` },
};
export interface Talent { id: string; g: Grade }
/** has：目前的天賦；next：剛抽到、尚未決定是否更換；miss：連續沒抽到 S 以上的次數；total：總抽取次數 */
export interface TalentState { has?: Talent; next?: Talent; miss: number; total: number }
export const newTalent = (): TalentState => ({ miss: 0, total: 0 });
export const ROLL_COST = 30;
/** 第幾次保底 S 以上 */
export const PITY = 20;
const isHigh = (g: Grade) => GRADES.indexOf(g) >= GRADES.indexOf('S');

export const talentValue = (t: Talent) => TALENTS[t.id].unit * POWER[t.g];
export function talentText(t: Talent): string {
  const d = TALENTS[t.id], v = talentValue(t);
  return d.text(d.stat === 'vitality' ? `${Math.round(v)}` : `${Math.round(v * 1000) / 10}%`);
}
/** 目前天賦對某項能力的加成；沒有則為 0 */
export function talentBonus(s: SaveData, stat: string): number {
  const t = s.talent?.has;
  return t && TALENTS[t.id].stat === stat ? talentValue(t) : 0;
}
export function rollGrade(r: number, sure = false): Grade {
  const pool = (Object.keys(ODDS) as Grade[]).filter((g) => !sure || isHigh(g));
  let k = r * pool.reduce((a, g) => a + ODDS[g], 0);
  return pool.find((g) => (k -= ODDS[g]) < 0) ?? pool.at(-1)!;
}
export const rollCost = (s: SaveData) => (s.talent.total ? ROLL_COST : 0);
/** 抽天賦；第一次免費並直接獲得，之後要再決定是否更換 */
export function rollTalent(s: SaveData, r: () => number = Math.random): Talent | string {
  const t = s.talent, cost = rollCost(s);
  if (t.next) return '請先決定要不要更換天賦';
  if (cost && count(s.inv, 'token') < cost) return `代幣不足，需要 ${cost} 枚`;
  if (cost) removeItem(s.inv, 'token', cost);
  const g = rollGrade(r(), t.miss >= PITY - 1), ids = Object.keys(TALENTS), got = { id: ids[Math.floor(r() * ids.length)], g };
  t.total++; t.miss = isHigh(g) ? 0 : t.miss + 1;
  if (t.has) t.next = got; else t.has = got;
  return got;
}
/** 決定是否換成剛抽到的天賦 */
export function settleTalent(s: SaveData, take: boolean) {
  if (s.talent.next && take) s.talent.has = s.talent.next;
  delete s.talent.next;
}
export function validTalent(x: unknown): boolean {
  const t = x as TalentState, one = (v: unknown) => v === undefined || (typeof v === 'object' && v !== null && Object.hasOwn(TALENTS, (v as Talent).id) && GRADES.includes((v as Talent).g));
  return typeof t === 'object' && t !== null && one(t.has) && one(t.next) && (!t.next || !!t.has) && [t.miss, t.total].every((n) => Number.isInteger(n) && n >= 0 && n <= 1e7);
}

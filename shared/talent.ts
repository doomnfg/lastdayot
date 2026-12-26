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
export interface TalentState { has?: Talent; next?: Talent; /** 備用天賦，隨時可與目前的對調 */ alt?: Talent; /** 天賦庫：沒在用的天賦，供合成 */ bag?: Talent[]; miss: number; total: number }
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
  if (t.has && bankOf(s).length >= BANK_MAX) return '天賦庫已滿，請先合成或丟棄';
  if (cost && count(s.inv, 'token') < cost) return `金幣不足，需要 ${cost} 枚`;
  if (cost) removeItem(s.inv, 'token', cost);
  const g = rollGrade(r(), t.miss >= PITY - 1), ids = Object.keys(TALENTS), got = { id: ids[Math.floor(r() * ids.length)], g };
  t.total++; t.miss = isHigh(g) ? 0 : t.miss + 1;
  if (t.has) t.next = got; else t.has = got;
  return got;
}
/** 決定是否換成剛抽到的天賦；沒選的收進天賦庫 */
export function settleTalent(s: SaveData, take: boolean) {
  const t = s.talent;
  if (!t.next) return;
  store(s, take ? t.has! : t.next);
  if (take) t.has = t.next;
  delete t.next;
}
// ---------- 備用天賦、天賦庫與合成 ----------
export const BANK_MAX = 12, FUSE = 3;
export const bankOf = (s: SaveData) => s.talent.bag ?? [];
function store(s: SaveData, t: Talent) { (s.talent.bag ??= []).push(t); s.talent.bag.sort((a, b) => GRADES.indexOf(b.g) - GRADES.indexOf(a.g) || a.id.localeCompare(b.id)); }
/** 目前與備用的天賦對調；沒有備用時不動作 */
export function swapTalent(s: SaveData): string | null {
  const t = s.talent;
  if (!t.alt || !t.has) return '還沒有備用天賦';
  [t.has, t.alt] = [t.alt, t.has];
  return null;
}
/** 從天賦庫取出放到目前或備用欄；原本的收回庫中 */
export function useTalent(s: SaveData, i: number, to: 'has' | 'alt'): string | null {
  const t = s.talent, got = bankOf(s)[i];
  if (!got || t.next) return '無法更換';
  t.bag!.splice(i, 1);
  const old = t[to]; t[to] = got;
  if (old) store(s, old);
  return null;
}
export function fuseLock(s: SaveData, pick: number[]): string | null {
  const l = pick.map((i) => bankOf(s)[i]);
  if (new Set(pick).size !== FUSE || l.length !== FUSE || l.some((x) => !x)) return `選 ${FUSE} 個同級天賦才能合成`;
  if (l.some((x) => x.g !== l[0].g)) return '必須是相同等級';
  return l[0].g === 'SSS' ? '已是最高等級' : null;
}
/** 三個同級合成一個高一級的隨機天賦 */
export function fuseTalent(s: SaveData, pick: number[], r: () => number = Math.random): Talent | string {
  const err = fuseLock(s, pick);
  if (err) return err;
  const g = GRADES[GRADES.indexOf(bankOf(s)[pick[0]].g) + 1], ids = Object.keys(TALENTS), got = { id: ids[Math.floor(r() * ids.length)], g };
  s.talent.bag = bankOf(s).filter((_, i) => !pick.includes(i));
  store(s, got);
  return got;
}
export function dropTalent(s: SaveData, i: number) { s.talent.bag?.splice(i, 1); }
export function validTalent(x: unknown): boolean {
  const t = x as TalentState, one = (v: unknown) => v === undefined || (typeof v === 'object' && v !== null && Object.hasOwn(TALENTS, (v as Talent).id) && GRADES.includes((v as Talent).g));
  return typeof t === 'object' && t !== null && one(t.has) && one(t.next) && one(t.alt) && (!t.next && !t.alt || !!t.has) && (t.bag === undefined || (Array.isArray(t.bag) && t.bag.length <= BANK_MAX && t.bag.every((x) => x && one(x)))) && [t.miss, t.total].every((n) => Number.isInteger(n) && n >= 0 && n <= 1e7);
}

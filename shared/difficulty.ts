import { LOOP } from './loop.ts';
import type { SaveData } from './save.ts';

export type Difficulty = 'easy' | 'normal' | 'hard';
/** hp、dmg：敵人生命與傷害；needs：食物與水分消耗；xp、rare：經驗與稀有武器機率；grow：後期成長幅度；keep：倒下時保留裝備；lose：倒下時失去的當級經驗比例 */
export interface DifficultyDef { name: string; icon: string; hp: number; dmg: number; needs: number; xp: number; rare: number; grow: number; keep?: true; lose: number; text: string }
export const DIFFICULTY: Record<Difficulty, DifficultyDef> = {
  easy: { name: '輕鬆', icon: '🌤️', hp: 0.8, dmg: 0.7, needs: 0.75, xp: 1, rare: 1, grow: 0, keep: true, lose: 0, text: '敵人生命 −20%、傷害 −30%，食物與水分消耗 −25%。倒下時保留身上的裝備，只掉落背包物品。' },
  normal: { name: '普通', icon: '⚖️', hp: 1, dmg: 1, needs: 1, xp: 1, rare: 1, grow: 1, lose: 0, text: '標準體驗。等級超過 10 之後，敵人會隨你一起變強。' },
  hard: { name: '硬核', icon: '💀', hp: 1.3, dmg: 1.3, needs: 1.2, xp: 1.2, rare: 1.5, grow: 1.5, lose: 0.3, text: '敵人生命與傷害 +30%，消耗 +20%，後期成長更快；倒下會失去當級 30% 經驗。經驗 +20%、稀有武器機率 +50%。' },
};
export const DIFFICULTY_IDS = Object.keys(DIFFICULTY) as Difficulty[];
export const isDifficulty = (x: unknown): x is Difficulty => typeof x === 'string' && Object.hasOwn(DIFFICULTY, x);
/** 舊存檔沒有這個欄位，視為普通 */
export function difficultyOf(s: SaveData): DifficultyDef {
  const d = DIFFICULTY[s.diff ?? 'normal'], n = s.loop ?? 0;
  return n ? { ...d, hp: d.hp * (1 + LOOP.hp * n), dmg: d.dmg * (1 + LOOP.dmg * n), xp: d.xp * (1 + LOOP.xp * n), rare: d.rare * (1 + LOOP.rare * n) } : d;
}

/** 後期平衡：等級超過 10 之後，每級敵人生命 +3%（最多 +60%）、傷害 +2%（最多 +40%） */
export const GROW_FROM = 10;
/** 敵人的強度倍率；fixed：已有自己難度設計的場合（迷宮、村莊防衛戰），不再隨等級成長 */
export function foePower(s: SaveData, fixed = false): { hp: number; dmg: number } {
  const d = difficultyOf(s), n = fixed ? 0 : Math.max(0, s.player.level - GROW_FROM) * d.grow;
  return { hp: d.hp * (1 + Math.min(0.6 * d.grow, n * 0.03)), dmg: d.dmg * (1 + Math.min(0.4 * d.grow, n * 0.02)) };
}

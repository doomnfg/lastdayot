import type { SaveData } from './save.ts';
import { GRADES } from './talent.ts';
import type { Talent } from './talent.ts';

/** 基因優化液：喝下後選一項能力永久提升；三階各有使用上限；輪迴後加成保留，瓶數重新計算 */
export type GeneTier = 1 | 2 | 3;
export type GeneStat = 'vitality' | 'vigor' | 'power' | 'swift';
export const GENE_TIERS: Record<GeneTier, { id: 'gene1' | 'gene2' | 'gene3'; name: string; max: number }> = {
  1: { id: 'gene1', name: '初級', max: 8 }, 2: { id: 'gene2', name: '中級', max: 6 }, 3: { id: 'gene3', name: '高級', max: 4 },
};
const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
/** gain：初、中、高級各提升多少 */
export const GENES: Record<GeneStat, { name: string; icon: string; gain: [number, number, number]; /** 累加的上限；沒寫就不限 */ max?: number; text: (v: number) => string }> = {
  vitality: { name: '強韌', icon: '❤️', gain: [4, 8, 15], text: (v) => `生命上限 +${v}` },
  vigor: { name: '耐力', icon: '🫁', gain: [3, 6, 10], text: (v) => `體力上限 +${v}` },
  power: { name: '力量', icon: '💪', gain: [0.01, 0.02, 0.04], text: (v) => `近戰與遠程傷害 +${pct(v)}` },
  swift: { name: '敏捷', icon: '👟', gain: [0.005, 0.01, 0.02], max: 1, text: (v) => `移動速度 +${pct(v)}` },
};
export const GENE_STATS = Object.keys(GENES) as GeneStat[];
/** 各能力用過的初、中、高級瓶數 */
export type GeneState = Partial<Record<GeneStat, [number, number, number]>>;
/** 喝高級時天賦提升一級的機率 */
export const MUTATE_UP = 0.25;

/** 該階累計喝過幾瓶，包含前幾次輪迴 */
const geneTotal = (s: SaveData, t: GeneTier) => GENE_STATS.reduce((a, k) => a + (s.gene?.[k]?.[t - 1] ?? 0), 0);
/** 該階在這次輪迴喝過幾瓶 */
export const geneUsed = (s: SaveData, t: GeneTier) => geneTotal(s, t) - (s.genePast?.[t - 1] ?? 0);
/** 輪迴時帶到新存檔：加成保留，瓶數重新計算 */
export function carryGene(old: SaveData, d: SaveData) {
  if (!old.gene) return;
  d.gene = old.gene; d.genePast = [geneTotal(old, 1), geneTotal(old, 2), geneTotal(old, 3)];
}
/** 某項能力目前的永久加成 */
export const geneValue = (s: SaveData, k: GeneStat) => Math.min(GENES[k].max ?? Infinity, GENES[k].gain.reduce((a, g, i) => a + g * (s.gene?.[k]?.[i] ?? 0), 0));
/** 這項能力已經到頂，不能再選 */
export const geneFull = (s: SaveData, k: GeneStat) => geneValue(s, k) >= (GENES[k].max ?? Infinity) - 1e-9;
export const geneBonus = (s: SaveData, stat: string): number => {
  if (!s.gene) return 0;
  const k = stat === 'melee' || stat === 'ranged' ? 'power' : stat;
  return Object.hasOwn(GENES, k) ? geneValue(s, k as GeneStat) : 0;
};
export function geneLock(s: SaveData, t: GeneTier): string | null {
  const d = GENE_TIERS[t];
  if (s.week !== undefined) return '挑戰中不能使用';
  return geneUsed(s, t) >= d.max ? `身體已經適應${d.name}基因優化液，每次輪迴最多 ${d.max} 瓶` : null;
}
/** 喝下一瓶並提升選定的能力；高級有機率讓目前的天賦升一級，只會變好。回傳字串代表不能使用 */
export function useGene(s: SaveData, t: GeneTier, k: GeneStat, r: () => number = Math.random): { up?: Talent } | string {
  const err = geneLock(s, t), i = s.inv.findIndex((x) => x?.id === GENE_TIERS[t].id);
  if (err) return err;
  if (i < 0) return '背包裡沒有這種基因優化液';
  if (geneFull(s, k)) return `${GENES[k].name}已達上限`;
  if (--s.inv[i]!.n <= 0) s.inv[i] = null;
  ((s.gene ??= {})[k] ??= [0, 0, 0])[t - 1]++;
  if (k === 'vitality') s.player.hp += GENES.vitality.gain[t - 1];
  const has = s.talent.has;
  if (t !== 3 || !has || has.g === 'SSS' || r() >= MUTATE_UP) return {};
  s.talent.has = { id: has.id, g: GRADES[GRADES.indexOf(has.g) + 1] };
  return { up: s.talent.has };
}
export function validGene(x: unknown, past: unknown, loop: number): boolean {
  const cap = (t: GeneTier) => GENE_TIERS[t].max, tiers = [1, 2, 3] as const;
  if (past !== undefined && (!Array.isArray(past) || past.length !== 3 || !tiers.every((t) => Number.isInteger(past[t - 1]) && past[t - 1] >= 0 && past[t - 1] <= cap(t) * loop))) return false;
  if (x === undefined) return past === undefined;
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return false;
  const all = Object.entries(x);
  if (!all.every(([k, v]) => Object.hasOwn(GENES, k) && Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= 0))) return false;
  return tiers.every((t) => { const n = all.reduce((a, [, v]) => a + (v as number[])[t - 1], 0) - ((past as number[] | undefined)?.[t - 1] ?? 0); return n >= 0 && n <= cap(t); });
}

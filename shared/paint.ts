import { COLORS } from './look.ts';
import { BUILDS } from './recipes.ts';
import type { BuildType } from './recipes.ts';
import type { Building } from './save.ts';

/** 家具與房屋的配色；只影響樣子。模型裡列出的原色換成選的顏色，數值是明暗比例，沒列到的零件維持原樣 */
export const PAINT: Partial<Record<BuildType, Record<string, number>>> = {
  floor: { '#966f42': 0.88, '#a67d4c': 1, '#85858a': 0.86, '#9a9a9c': 1 },
  wall: { '#a27847': 1, '#93693c': 0.9, '#7d5a33': 0.72, '#8e8e8a': 0.92, '#75757a': 0.72, '#a2a29d': 1.06 },
  door: { '#b58a55': 1, '#6b7780': 1, '#7d5a33': 0.7, '#75757a': 0.7 },
  workbench: { '#a87b48': 1, '#6d4b28': 0.65 },
  kitchen: { '#8f8a80': 1, '#a27847': 0.85, '#7d5a33': 0.65 },
  chest: { '#8a5f33': 0.84, '#a3743f': 1 },
  cabinet: { '#8a5f33': 0.8, '#a87b48': 1, '#6d4b28': 0.65 },
  bed: { '#567087': 1, '#7d5a33': 0.65 },
  table: { '#a87b48': 1, '#6d4b28': 0.65 },
  chair: { '#a87b48': 1, '#93693c': 0.88, '#6d4b28': 0.65 },
  lamp: { '#ffd98a': 1 },
  rug: { '#8c3b32': 0.85, '#9c463a': 1 },
};
export const canPaint = (t: BuildType) => !!PAINT[t];
/** 換色；null 為恢復原色。免費，成功回傳 null */
export function paint(b: Building, c: number | null): string | null {
  if (!canPaint(b.t)) return `${BUILDS[b.t].name}不能換顏色`;
  if (c === null) { delete b.c; return null; }
  if (!COLORS[c]) return '沒有這個顏色';
  b.c = c;
  return null;
}
export const validPaint = (t: BuildType, c: unknown) => c === undefined || (canPaint(t) && Number.isInteger(c) && !!COLORS[c as number]);

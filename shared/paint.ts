import { COLORS } from './look.ts';
import { BUILDS } from './recipes.ts';
import type { BuildType } from './recipes.ts';
import type { Building } from './save.ts';

/** 家具與房屋的配色；只影響樣子。模型裡列出的原色換成選的顏色，數值是明暗比例，沒列到的零件維持原樣 */
export const PAINT: Partial<Record<BuildType, Record<string, number>>> = {
  floor: { '#966f42': 0.88, '#a67d4c': 1, '#85858a': 0.86, '#9a9a9c': 1 },
  wall: { '#a27847': 1, '#93693c': 0.9, '#7d5a33': 0.72, '#8e8e8a': 0.92, '#75757a': 0.72, '#a2a29d': 1.06, '#2e3d49': 0.8, '#50667a': 1.1 },
  door: { '#b58a55': 1, '#8e8e8a': 1, '#2e3d49': 0.8, '#50667a': 1.1, '#7d5a33': 0.7, '#75757a': 0.7 },
  gun_bench: { '#5b4a3a': 1 },
  gem_bench: { '#4a3f63': 1 },
  workbench: { '#a87b48': 1, '#6d4b28': 0.65 },
  kitchen: { '#8f8a80': 1, '#a27847': 0.85, '#7d5a33': 0.65 },
  chest: { '#8a5f33': 0.84, '#a3743f': 1 },
  cabinet: { '#8a5f33': 0.8, '#a87b48': 1, '#6d4b28': 0.65 },
  rift: { '#3b3560': 1, '#2a2644': 0.7 },
  bed: { '#567087': 1, '#7d5a33': 0.65 },
  table: { '#a87b48': 1, '#6d4b28': 0.65 },
  chair: { '#a87b48': 1, '#93693c': 0.88, '#6d4b28': 0.65 },
  lamp: { '#ffd98a': 1 },
  sword_shrine: { '#8a94a0': 1, '#6c7682': 0.8 },
  war_drum: { '#a8382c': 1, '#7a2a22': 0.75 },
  guild_banner: { '#2f5f8a': 1 },
  guild_crest: { '#2f5f8a': 1 },
  soul_lamp: { '#4a4458': 1, '#383346': 0.75 },
  dragon_egg: { '#5a5058': 1, '#463e46': 0.78 },
  stand: { '#7d5a33': 0.7, '#a87b48': 1, '#8c3b32': 0.8 },
  trophy: { '#7d5a33': 0.7, '#a87b48': 1 },
  boss_shelf: { '#5b2430': 1, '#6d675e': 0.8 },
  bookcase: { '#7a5233': 1 },
  desk: { '#a87b48': 1 },
  ward_bed: { '#7fa8b8': 1 },
  medshelf: { '#dfe6e4': 1 },
  weaponrack: { '#6d4b28': 1 },
  sandbag: { '#8c3b32': 1 },
  winerack: { '#6a3f2a': 1 },
  toolwall: { '#8a6a44': 1 },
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
/** 上色範圍：單個、整排（同一直線的牆與門；地板與家具為相連的同類）、全部同類 */
export type Reach = 'one' | 'row' | 'all';
export const REACHES: Record<Reach, string> = { one: '單個', row: '整排相連', all: '全部同類' };
const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function reachOf(all: Building[], b: Building, reach: Reach): Building[] {
  if (reach === 'one') return [b];
  if (reach === 'all') return all.filter((x) => x.t === b.t);
  const edge = BUILDS[b.t].kind === 'edge', steps = !edge ? NEAR : b.dir === 0 ? NEAR.slice(0, 2) : NEAR.slice(2);
  const seen = new Set([b]), list = [b];
  // 牆與門接在一起算同一排，但只替點選的那一種上色
  for (const x of list) for (const [dx, dz] of steps) for (const y of all) {
    if (seen.has(y) || y.x !== x.x + dx || y.z !== x.z + dz) continue;
    if (edge ? BUILDS[y.t].kind !== 'edge' || y.dir !== b.dir : y.t !== b.t) continue;
    seen.add(y); list.push(y);
  }
  return list.filter((x) => x.t === b.t);
}

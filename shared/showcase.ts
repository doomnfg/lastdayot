import { ITEMS } from './items.ts';
import type { BuildType } from './recipes.ts';
import type { Building } from './save.ts';

/** 展示架與戰利品牆：放上去的東西會直接出現在模型上，朋友來參觀也看得到 */
export const isShow = (t?: BuildType): t is 'stand' | 'trophy' => t === 'stand' || t === 'trophy';
export type Shown = [build: number, slots: (string | 0)[]];
/** 只公開物品種類，不公開詞綴與數量 */
export const shownOf = (all: Building[]): Shown[] => all.flatMap((b, i): Shown[] => (isShow(b.t) && b.box?.some(Boolean) ? [[i, b.box.map((x) => x?.id ?? 0)]] : []));
export function putShown(all: Building[], list: Shown[] | undefined) {
  for (const [i, ids] of list ?? []) if (isShow(all[i]?.t)) all[i].box = ids.map((id) => (id && Object.hasOwn(ITEMS, id) ? { id, n: 1 } : null));
}

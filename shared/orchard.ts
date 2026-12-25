import type { ItemId } from './items.ts';
import type { FruitTree, NodeDef, NodeType, ZoneId } from './zones.ts';

/** 果樹：徒手摘果，摘完留下沒有果子的樹，可以再砍成木材；地圖重生時重新結果 */
const T = (name: string, fruit: ItemId, lo: number, hi: number): NodeDef => ({ name, hp: 1, r: 0.45, solid: true, xp: 3, drops: [[fruit, lo, hi], ['seeds', 1, 1, 0.25], ['sapling', 1, 1, 0.12]] });
export const TREES: Record<FruitTree, NodeDef> = {
  apple_tree: T('蘋果樹', 'apple', 3, 5), orange_tree: T('橘子樹', 'orange', 3, 5), peach_tree: T('桃子樹', 'peach', 3, 4), pear_tree: T('梨子樹', 'pear', 3, 4),
  cherry_tree: T('櫻桃樹', 'cherry', 5, 8), mango_tree: T('芒果樹', 'mango', 2, 4), banana_tree: T('香蕉樹', 'banana', 4, 6), coconut_tree: T('椰子樹', 'coconut', 2, 3),
};
export const isFruitTree = (t: NodeType): t is FruitTree => Object.hasOwn(TREES, t);
/** 各地圖的果樹與棵數 */
export const ORCHARD: Partial<Record<ZoneId, [FruitTree, number][]>> = {
  home: [['apple_tree', 2], ['peach_tree', 1]],
  forest: [['apple_tree', 4], ['pear_tree', 3], ['cherry_tree', 3]],
  savanna: [['mango_tree', 6], ['orange_tree', 2]],
  quarry: [['pear_tree', 2]], gas: [['orange_tree', 3]], hospital: [['peach_tree', 3]], base: [['orange_tree', 2]], mall: [['peach_tree', 2]],
  harbor: [['coconut_tree', 3]], funpark: [['cherry_tree', 3], ['apple_tree', 2]],
  island: [['coconut_tree', 6], ['banana_tree', 5]],
};
/** 摘完果子的樹，代號是原本的樹加上這個字尾 */
const PICKED = '_w';
export const pickedId = (id: string) => id + PICKED;
/** 摘過的果樹原本是哪一種 */
export const treeOf = (id: string) => id.replace(/\d+_w$/, '') as FruitTree;
/** 套用已採過的紀錄：果樹摘完還在，再砍掉才消失 */
export function afterPick<N extends { id: string; t: NodeType }>(nodes: N[], gone: Set<string>): N[] {
  return nodes.map((n) => (isFruitTree(n.t) && gone.has(n.id) ? { ...n, id: pickedId(n.id), t: 'bare' as const } : n)).filter((n) => !gone.has(n.id));
}
/** 哪些地圖有這種果樹 */
export const zonesWith = (t: FruitTree) => (Object.keys(ORCHARD) as ZoneId[]).filter((z) => ORCHARD[z]!.some(([k]) => k === t));

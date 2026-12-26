import { addItem, bagMul, count, removeItem } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { isItem, item } from './items.ts';
import type { ItemId } from './items.ts';
import { RECIPES, BUILDS } from './recipes.ts';
import type { Cost, Station } from './recipes.ts';
import type { SaveData } from './save.ts';
import { putStores, stores } from './stock.ts';

import { ENEMIES, LOOT, NODES, ZONES } from './zones.ts';
import type { BoxType, EnemyType, NodeType, ZoneId } from './zones.ts';

/** 缺料追蹤：把配方的材料釘在畫面上 */
export interface Follow { name: string; cost: Cost }
export const FOLLOWS = 2;
export const following = (s: SaveData, name: string) => !!s.follow?.some((f) => f.name === name);
/** 追蹤或取消；滿了就換掉最舊的 */
export function toggleFollow(s: SaveData, name: string, cost: Cost): boolean {
  const list = (s.follow ?? []).filter((f) => f.name !== name), on = list.length === (s.follow?.length ?? 0);
  if (on) list.push({ name, cost: { ...cost } });
  if (list.length) s.follow = list.slice(-FOLLOWS); else delete s.follow;
  return on;
}
/** 手上與家裡箱子合計 */
export const owned = (s: SaveData, id: string) => count(s.inv, id) + stores(s).reduce((a, x) => a + count(x.slots, id), 0);

const AT: Partial<Record<Station, string>> = { hand: '隨身製作', workbench: '工作台', gun_bench: '槍械工作台', gem_bench: '寶石加工台', furnace: '熔爐', campfire: '營火', garden: '菜圃', kitchen: '廚房' };
const seen = new Map<string, string>();
const plain = (z: ZoneId) => ZONES[z].name.replace(/ (1F|B1)$/, '');
/** 適合去找的地圖：不列樓層、村莊與異世界，危險低的在前 */
const open = (Object.keys(ZONES) as ZoneId[]).filter((z) => !ZONES[z].up && !ZONES[z].fest && ZONES[z].danger > 0 && !['realm', 'abyss', 'maze'].includes(z)).sort((a, b) => ZONES[a].danger - ZONES[b].danger);
/** 去哪裡拿；依採集、製作、搜刮、狩獵的順序找第一種 */
export function whereFrom(id: string): string {
  const old = seen.get(id);
  if (old !== undefined) return old;
  const node = (Object.keys(NODES) as NodeType[]).filter((t) => NODES[t].drops.some(([x, , , p]) => x === id && (p ?? 1) >= 0.4));
  const zones = (ok: (z: ZoneId) => number) => open.map((z) => [z, ok(z)] as const).filter(([, n]) => n > 0).sort((a, b) => ZONES[a[0]].danger - ZONES[b[0]].danger || b[1] - a[1]).slice(0, 2).map(([z]) => plain(z)).join('、');
  const dug = node.length ? zones((z) => node.reduce((a, t) => a + (ZONES[z].nodes[t] ?? 0), 0)) : '';
  const make = RECIPES.find((r) => r.out === id && !r.world && AT[r.at]);
  const boxes = (Object.keys(LOOT) as BoxType[]).filter((t) => LOOT[t].always === id || LOOT[t].table.some(([x]) => x === id));
  const loot = boxes.length ? zones((z) => boxes.reduce((a, t) => a + (ZONES[z].boxes[t] ?? 0) * (LOOT[t].table.find(([x]) => x === id)?.[1] ?? 9), 0)) : '';
  const prey = (Object.keys(ENEMIES) as EnemyType[]).filter((t) => ENEMIES[t].drops.some(([x, , , p]) => x === id && p >= 0.3));
  const hunt = prey.length ? zones((z) => prey.reduce((a, t) => a + (ZONES[z].enemies[t] ?? 0), 0)) : '';
  const out = dug ? `${plainNode(node[0])}・${dug}` : make ? `${AT[make.at]}製作` : loot ? `搜刮・${loot}` : hunt ? `${ENEMIES[prey[0]].name}・${hunt}` : '';
  seen.set(id, out);
  return out;
}
const plainNode = (t: NodeType) => NODES[t].name;
export const validFollow = (x: unknown): boolean => Array.isArray(x) && x.length <= FOLLOWS && x.every((f) => typeof f === 'object' && f !== null && typeof f.name === 'string' && f.name.length > 0 && f.name.length <= 24 && typeof f.cost === 'object' && f.cost !== null
  && Object.keys(f.cost).length <= 12 && Object.entries(f.cost).every(([id, n]) => isItem(id as ItemId) && Number.isInteger(n) && (n as number) > 0 && (n as number) <= 9999));
export const knownName = (name: string) => RECIPES.some((r) => item(r.out).name === name) || Object.values(BUILDS).some((b) => b.name === name);

/** 出門清單：回家按一次就補到這些數量，多的收回箱子 */
export type Kit = [ItemId, number][];
export const KIT_MAX = 24;
const loose = (x: Slot) => !!x && !x.k && x.d === undefined && item(x.id).stack > 1;
/** 把背包裡可堆疊、沒鎖定的物品記成清單 */
export function saveKit(s: SaveData): number {
  const sum = new Map<ItemId, number>();
  for (const x of s.inv) if (loose(x)) { const id = x!.id as ItemId; sum.set(id, (sum.get(id) ?? 0) + x!.n); };
  const kit = [...sum].slice(0, KIT_MAX).map(([id, n]) => [id, Math.min(n, 9999)] as [ItemId, number]);
  if (kit.length) s.kit = kit; else delete s.kit;
  return kit.length;
}
export interface Packed { /** 補進背包的數量 */ got: number; /** 收回箱子的數量 */ back: number; /** 箱子裡不夠的 */ lack: [ItemId, number][]; /** 箱子放不下 */ full: boolean }
/** 依清單整理背包；others 為 true 時，清單外的物品也收進箱子。鎖定與有耐久的物品不動 */
export function packKit(s: SaveData, others: boolean): Packed | null {
  if (!s.kit || s.player.zone !== 'home') return null;
  const out: Packed = { got: 0, back: 0, lack: [], full: false }, want = new Map<ItemId, number>(s.kit), mul = bagMul(s);
  const has = (id: ItemId) => s.inv.reduce((a, x) => a + (x?.id === id && loose(x) ? x.n : 0), 0);
  // 先收回多的，騰出格子再補
  for (const id of new Set(s.inv.filter(loose).map((x) => x!.id as ItemId))) {
    if (!want.has(id) && !others) continue;
    let extra = has(id) - (want.get(id) ?? 0);
    for (let i = s.inv.length - 1; i >= 0 && extra > 0; i--) {
      const x = s.inv[i];
      if (!x || x.id !== id || !loose(x)) continue;
      const n = Math.min(extra, x.n), left = putStores(s, id, n), sent = n - left;
      out.back += sent; extra -= n; x.n -= sent;
      if (!x.n) s.inv[i] = null;
      if (left) out.full = true;
    }
  }
  for (const [id, n] of s.kit) {
    let need = n - count(s.inv, id);
    for (const { slots } of stores(s)) {
      if (need <= 0) break;
      const k = Math.min(need, count(slots, id)); if (!k) continue;
      const left = addItem(s.inv, id, k, mul), sent = k - left;
      if (sent) removeItem(slots, id, sent);
      out.got += sent; need -= sent;
      if (left) break;
    }
    if (need > 0) out.lack.push([id, need]);
  }
  return out;
}
export const validKit = (x: unknown): boolean => Array.isArray(x) && x.length <= KIT_MAX && x.every((k) => Array.isArray(k) && k.length === 2 && isItem(k[0]) && Number.isInteger(k[1]) && k[1] > 0 && k[1] <= 9999);

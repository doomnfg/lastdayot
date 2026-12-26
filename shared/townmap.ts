import type { ShopId } from './village.ts';

/** 河谷村的地圖配置。所有建築的門都朝南（+z），門口有 2.4 寬的缺口可以走進去 */
export type LotId = 'bakery' | 'library' | 'bank' | 'temple' | 'auction';
export type HallId = ShopId | 'guild' | 'inn' | 'casino' | LotId;
export interface Hall { id: HallId; x: number; z: number; w: number; d: number }
/** 0 村、1 鎮、2 城 */
export type Tier = 0 | 1 | 2;
export const HALLS: Hall[] = [
  { id: 'chief', x: 0, z: -26, w: 13, d: 9 }, { id: 'inn', x: -20, z: -26, w: 12, d: 9 }, { id: 'casino', x: 20, z: -26, w: 12, d: 9 },
  { id: 'guild', x: -17, z: -9.5, w: 16, d: 11 }, { id: 'clinic', x: 15.5, z: -9, w: 10, d: 8 }, { id: 'library', x: 29.5, z: -9, w: 9, d: 8 }, { id: 'bakery', x: -31, z: -9, w: 7.6, d: 8 },
  { id: 'smith', x: -16, z: 10, w: 10, d: 8 }, { id: 'tavern', x: 16, z: 10, w: 11, d: 8 }, { id: 'bank', x: -29.5, z: 10, w: 9, d: 8 }, { id: 'temple', x: 29.5, z: 10, w: 9, d: 8 },
  { id: 'store', x: -16, z: 25, w: 10, d: 8 }, { id: 'auction', x: -28.5, z: 25, w: 11, d: 9 },
];
export const LOT_TIER: Record<LotId, Tier> = { bakery: 1, library: 1, bank: 2, temple: 2, auction: 2 };
export const isLot = (id: string): id is LotId => Object.hasOwn(LOT_TIER, id);
export const hallOpen = (id: HallId, tier: Tier) => !isLot(id) || tier >= LOT_TIER[id];
export const hallAt = (id: HallId) => HALLS.find((h) => h.id === id)!;
/** 圍牆：左右 ±36，北 −33，南 36（大門） */
export const BOUND = { x: 36, n: -33, s: 36, gate: 6.5 };
export const PLAZA = { x: 0, z: 0.5, r: 7.5 };
/** 街道：中心與寬深 */
export const STREETS: [number, number, number, number][] = [[0, 21, 5.4, 32], [0, -11.5, 4.4, 20], [0, -18.6, 68, 3.4], [0, -1.6, 68, 3.6], [0, 17.2, 68, 3.6], [-9.5, 32, 14, 3], [-23.5, 32, 14, 3], [16.5, 25.5, 17, 9.5]];
export const DOOR = 2.4, THICK = 0.36;
/** 牆：後、左、右、門的兩側 */
export function hallWalls(h: Hall) {
  const side = (h.w - DOOR) / 2, z1 = h.z + h.d / 2 - THICK / 2;
  return [{ x: h.x, z: h.z - h.d / 2 + THICK / 2, w: h.w, d: THICK }, ...[-1, 1].map((k) => ({ x: h.x + k * (h.w / 2 - THICK / 2), z: h.z, w: THICK, d: h.d })), ...[-1, 1].map((k) => ({ x: h.x + k * (DOOR / 2 + side / 2), z: z1, w: side, d: THICK }))];
}
export const inHall = (h: Hall, x: number, z: number, pad = 0) => Math.abs(x - h.x) < h.w / 2 + pad && Math.abs(z - h.z) < h.d / 2 + pad;
/** 室內陳設；x、z 相對建築中心，w、d 為佔地 */
export type FurnKind = 'counter' | 'desk' | 'shelf' | 'table' | 'bed' | 'forge' | 'anvil' | 'oven' | 'books' | 'safe' | 'altar' | 'pew' | 'board' | 'rack' | 'barrels' | 'cards' | 'cabinet';
export interface Furn { k: FurnKind; x: number; z: number; w: number; d: number }
const f = (k: FurnKind, x: number, z: number, w: number, d: number): Furn => ({ k, x, z, w, d });
/** 櫃台中心到後牆的距離；店主站在櫃台後面 */
const BACK = 2.3;
const top = (id: HallId) => -hallAt(id).d / 2;
export const FURN: Record<HallId, Furn[]> = {
  guild: [f('counter', 0, top('guild') + BACK, 5, 0.8), f('desk', 5.4, top('guild') + BACK, 2.8, 0.8), f('desk', -5.4, top('guild') + BACK, 2.8, 0.8), f('shelf', 0, top('guild') + 0.6, 5, 0.45), f('board', -7.4, 0.6, 0.3, 3), f('table', -4.4, 1.6, 2, 1.2), f('table', 4.4, 1.6, 2, 1.2), f('rack', 7.4, 0.6, 0.4, 2.4), f('barrels', 6.9, 4.4, 0.9, 0.9)],
  chief: [f('desk', 0, top('chief') + BACK, 3.4, 0.9), f('books', -4.2, top('chief') + 0.6, 2.6, 0.45), f('books', 4.2, top('chief') + 0.6, 2.6, 0.45), f('table', -4, 1, 2, 1.2), f('table', 4, 1, 2, 1.2)],
  inn: [f('counter', -3, top('inn') + BACK, 3.4, 0.8), f('shelf', -3, top('inn') + 0.6, 3.2, 0.45), f('bed', 2.4, -2.8, 1.2, 2.2), f('bed', 4.6, -2.8, 1.2, 2.2), f('table', -3.6, 1.8, 1.8, 1.2), f('bed', 4.6, 0.6, 1.2, 2.2)],
  casino: [f('counter', 0, top('casino') + BACK, 3.6, 0.8), f('shelf', 0, top('casino') + 0.6, 3.6, 0.45), f('cards', -3.6, 0.6, 2.2, 1.5), f('cards', 3.6, 0.6, 2.2, 1.5)],
  store: [f('counter', 0, top('store') + BACK, 3.6, 0.8), f('shelf', 0, top('store') + 0.6, 6, 0.45), f('shelf', -4.4, 0.6, 0.45, 2.8), f('barrels', 4, 1.6, 0.9, 0.9), f('barrels', 4, -0.4, 0.9, 0.9)],
  clinic: [f('counter', -1.6, top('clinic') + BACK, 3, 0.8), f('cabinet', -1.6, top('clinic') + 0.6, 3.6, 0.45), f('bed', 3.8, -2, 1.2, 2.2), f('bed', 3.8, 1.2, 1.2, 2.2)],
  smith: [f('counter', 1.2, top('smith') + BACK, 3.2, 0.8), f('forge', -3.4, top('smith') + 1.2, 1.9, 1.5), f('anvil', -3, 0.4, 1, 0.6), f('rack', 4.4, 0.8, 0.4, 2.4)],
  tavern: [f('counter', 0, top('tavern') + BACK, 5, 0.8), f('shelf', 0, top('tavern') + 0.6, 5, 0.45), f('table', -3.4, 1.2, 1.8, 1.2), f('table', 3.4, 1.2, 1.8, 1.2), f('barrels', 4.6, -2.8, 0.9, 0.9)],
  bakery: [f('counter', 0.6, top('bakery') + BACK, 3, 0.8), f('oven', -2.5, top('bakery') + 1.1, 1.5, 1.4), f('shelf', 1, top('bakery') + 0.6, 3, 0.45), f('table', 2, 1.4, 1.6, 1.1)],
  library: [f('desk', 0, top('library') + BACK, 2.8, 0.8), f('books', -2.6, top('library') + 0.6, 2.4, 0.45), f('books', 2.6, top('library') + 0.6, 2.4, 0.45), f('books', -4, 0.8, 0.45, 2.8), f('books', 4, 0.8, 0.45, 2.8), f('table', 1.9, 1.2, 1.6, 1.1), f('table', -1.9, 1.2, 1.6, 1.1)],
  auction: [f('desk', 0, top('auction') + BACK, 2.4, 0.8), f('safe', -4, top('auction') + 0.8, 1.4, 1), f('safe', 4, top('auction') + 0.8, 1.4, 1), f('pew', -3, 0.6, 2.8, 0.6), f('pew', 3, 0.6, 2.8, 0.6), f('pew', -3, 2.2, 2.8, 0.6), f('pew', 3, 2.2, 2.8, 0.6)],
  bank: [f('counter', 0, top('bank') + BACK, 4.4, 0.8), f('safe', -2.6, top('bank') + 0.8, 1.4, 1), f('safe', 2.6, top('bank') + 0.8, 1.4, 1)],
  temple: [f('altar', 0, top('temple') + BACK, 2.4, 0.9), f('pew', -2.2, 0.8, 2, 0.6), f('pew', 2.2, 0.8, 2, 0.6), f('pew', -2.2, 2.2, 2, 0.6), f('pew', 2.2, 2.2, 2, 0.6)],
};
/** 店主的位置：第 i 張櫃台後方 */
export function keeperAt(id: HallId, i = 0) { const h = hallAt(id), c = FURN[id].filter((q) => q.k === 'counter' || q.k === 'desk' || q.k === 'altar')[i]; return { x: h.x + c.x, z: h.z + c.z - 0.95 }; }
/** 市集、公共設施與路邊擺設 */
export const SPOTS = { booth: { x: 11.4, z: 22.6 }, fisher: { x: 17, z: 22.6 }, depot: { x: 22.8, z: 22.8 }, cross: { x: 14.2, z: 28.2 }, pit: { x: 24, z: 29 }, bench: { x: -8.2, z: 11 }, vera: { x: -9.8, z: 14.8 } };
export const hallColliders = (tier: Tier) => HALLS.filter((h) => hallOpen(h.id, tier)).flatMap((h) => [...hallWalls(h).map((r) => ({ ...r, tall: true })), ...FURN[h.id].filter((q) => q.k !== 'board').map((q) => ({ x: h.x + q.x, z: h.z + q.z, w: q.w, d: q.d, tall: false }))]);

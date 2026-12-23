import type { Decor, World } from './worldgen.ts';
import type { BoxType } from './zones.ts';

export type SiteId = 'subway' | 'mall' | 'prison' | 'harbor';
const quarter = Math.PI / 2;
interface Kit {
  wall: (x: number, z: number, w: number, d: number) => void;
  deco: (t: Decor['t'], x: number, z: number, rot?: number) => void;
  /** q：0 朝南、1 朝東、2 朝北、3 朝西 */ boxes: (list: [BoxType, number, number, number][]) => void;
  /** 海面 [左, 上, 右, 下]：不能走，可以釣魚 */ sea: (list: [number, number, number, number][]) => void;
}
/** 地鐵站：南邊大廳 → 閘門 → 月台與軌道 → 北邊機房，正中央是首領的巢穴 */
function subway({ wall, deco, boxes }: Kit) {
  wall(0, -31.2, 62.8, 0.4); wall(0, 31.2, 62.8, 0.4); wall(-31.2, 0, 0.4, 62.8); wall(31.2, 0, 0.4, 62.8);
  for (const s of [-1, 1]) {
    wall(s * 24.25, 12, 13.5, 0.4); wall(s * 8.25, 12, 12.5, 0.4); // 閘門
    wall(s * 14, 21.75, 0.4, 3.5); wall(s * 14, 29, 0.4, 4.2); wall(s * 22.5, 20, 17, 0.4); // 大廳兩側的房間
    wall(s * 26.25, -12, 9.5, 0.4); wall(s * 10.25, -12, 16.5, 0.4); wall(s * 12, -27.5, 0.4, 7); wall(s * 12, -16.75, 0.4, 9.5); // 機房
    wall(s * 6, -20, 1.6, 1.6); for (const z of [-8, 8]) { wall(s * 9, z, 1, 1); wall(s * 22, z, 1, 1); }
    for (const x of [3.4, 5.4]) deco('turnstile', s * x, 14.5);
    deco('light', s * 10, 7); deco('light', s * 10, -7); deco('light', s * 23, 7); deco('light', s * 23, -7); deco('light', s * 11, 18); deco('light', s * 15.2, 29.8); deco('light', s * 13.2, -29.8); deco('light', s * 4.6, -13);
  }
  deco('train', -17, 0); deco('train', 14, 0); deco('desk', -21, 24.5); deco('desk', 21, 24.5); deco('barrel', 13.2, -13.2); deco('barrel', -29.8, -13.2); deco('console', 20, -22);
  boxes([['vending', 9, 30.5, 2], ['vending', -9, 30.5, 2], ['vending', -25, 11.4, 2], ['vending', 25, 11.4, 2], ['vending', 5.5, -11.4, 0],
    ['luggage', 20, 30.4, 2], ['luggage', 26, 30.4, 2], ['luggage', 30.4, 22.5, 3], ['luggage', -5.5, -11.3, 0], ['cabinet', -30.6, 23, 1], ['cabinet', -30.6, 27, 1], ['cabinet', -20, 30.6, 2],
    ['crate', -22, -30.4, 0], ['crate', -26, -30.4, 0], ['crate', -30.4, -20, 1], ['crate', 28, -30.4, 0],
    ['military', 24, -30.5, 0], ['military', 30.5, -20, 3], ['military', -5, -30.5, 0], ['military', 5, -30.5, 0], ['medcab', 30.7, -15, 3], ['skillchest', 0, -30.4, 0]]);
}
/** 購物中心：中庭噴水池，兩側各三間店面，北端是舞台 */
function mall({ wall, deco, boxes }: Kit) {
  wall(0, -32, 56.4, 0.4); wall(-28, -12, 0.4, 40); wall(28, -23, 0.4, 18); wall(28, -1.5, 0.4, 19);
  for (const s of [-1, 1]) {
    wall(s * 15.75, 8, 24.5, 0.4); wall(s * 19.5, -19, 17, 0.4); wall(s * 19.5, -6, 17, 0.4);
    for (const [z, d] of [[-29.5, 5], [-19, 10], [-5.75, 10.5], [5.25, 5.5]]) wall(s * 11, z, 0.4, d);
    wall(s * 6, -17, 1.4, 1.4);
    deco('light', s * 10, -20); deco('light', s * 10, -7); deco('light', s * 10, 7); deco('light', s * 26.8, -20.2); deco('light', s * 26.8, -7.2); deco('light', s * 26.8, 6.8); deco('light', s * 4.6, 9);
  }
  deco('fountain', 0, -4); deco('desk', -16, 3); deco('desk', 16, 1); deco('desk', 20, -23.5); deco('desk', 20, -13);
  for (const [x, z, r] of [[-24, -13, 1.2], [-22, -8.6, 2.4], [-17, -14, 0.4], [-14, -9, 4], [4.5, 4, 0.8], [-7, -20, 1], [7.5, -10, 5], [-4, 11, 0.2]]) deco('mannequin', x, z, r);
  boxes([['jewel', 16, -28, 0], ['jewel', 20, -28, 0], ['jewel', 24, -28, 0], ['jewel', 27.3, -24, 3], ['rack', -27.3, -10, 1], ['rack', -27.3, -15, 1], ['rack', -20, -18.3, 0], ['rack', -15, -18.3, 0],
    ['vending', -10.4, -8.5, 1], ['vending', 10.4, -8.5, 3], ['vending', -10.4, 5, 1], ['vending', 10.4, 5, 3], ['crate', -27.2, -30, 1], ['crate', -27.2, -26, 1], ['crate', -22, -31.2, 0], ['crate', -17, -31.2, 0],
    ['cabinet', 27.5, -1, 3], ['cabinet', 27.5, 3, 3], ['cabinet', 20, -5.5, 0], ['medcab', -27.5, -1, 1], ['medcab', -27.5, 3, 1], ['medcab', -20, -5.6, 0], ['military', -5, -31.4, 0], ['military', 5, -31.4, 0], ['skillchest', 0, -31.3, 0]]);
}
/** 監獄：南邊操場，中間兩排牢房，北邊是軍械室、典獄長辦公室與證物室 */
function prison({ wall, deco, boxes }: Kit) {
  wall(0, -33, 62.4, 0.4); wall(-31, -4.5, 0.4, 57); wall(31, -4.5, 0.4, 57);
  for (const s of [-1, 1]) {
    wall(s * 17, 24, 28, 0.4); wall(s * 16.75, 4, 28.5, 0.4); wall(s * 16.5, -14, 29, 0.4);
    wall(s * 5, -10.5, 0.4, 7); wall(s * 5, 0.5, 0.4, 7);
    for (const z of [-7, -3]) for (const [x, w] of [[6.025, 2.05], [11.5, 4.1], [18, 4.1], [24.5, 4.1], [29.975, 2.05]]) wall(s * x, z, w, 0.4);
    for (const x of [11.5, 18, 24.5]) { wall(s * x, -10.5, 0.4, 7); wall(s * x, 0.5, 0.4, 7); }
    for (let i = 0; i < 4; i++) { deco('bunk', s * (5.95 + i * 6.5), -12.6); deco('bunk', s * (5.95 + i * 6.5), 2.6); }
    wall(s * 12, -27.5, 0.4, 11); wall(s * 12, -16.75, 0.4, 5.5); wall(s * 6.5, -20, 1.5, 1.5);
    deco('tower', s * 27.5, 20.5); deco('light', s * 4.2, 5); deco('light', s * 4.2, -2.2); deco('light', s * 18, -6.5); deco('light', s * 30, -6.5); deco('light', s * 13.2, -31.8); deco('light', s * 10.8, -31.8); deco('light', s * 13.2, -15); deco('light', s * 4, 23);
    deco('sandbag', s * 7, 18); deco('barrel', s * 29.6, 5.4);
  }
  deco('desk', 0, -28.6); deco('desk', 20, -22); deco('console', -20, -20);
  boxes([['evidence', 30.4, -30, 3], ['evidence', 30.4, -26, 3], ['evidence', 30.4, -18, 3], ['evidence', 20, -32.4, 0], ['evidence', 25, -32.4, 0], ['armory', -30.5, -28, 1], ['armory', -30.5, -24, 1], ['armory', -20, -32.5, 0],
    ['military', -25, -32.4, 0], ['military', -15, -32.4, 0], ['cabinet', -10.4, -13.5, 0], ['cabinet', 10.4, -13.5, 0], ['cabinet', -23.3, -13.5, 0], ['cabinet', 23.3, -13.5, 0], ['crate', 10.3, 3.3, 2], ['crate', -16.8, 3.3, 2], ['crate', 23.3, 3.3, 2],
    ['medcab', 16.8, -13.5, 0], ['medcab', -16.8, -13.5, 0], ['car', -15, 13, 1], ['car', 18, 14, 0], ['skillchest', 0, -32.4, 0]]);
}
/** 漁港：西邊是海，貨輪停在碼頭旁，兩道舷梯上船；東邊是加工廠與冷凍倉庫，南岸有兩座棧橋 */
function harbor({ wall, deco, boxes, sea }: Kit) {
  sea([[-90, -90, -22, 8], [-90, 8, -33, 24], [-30, 8, -19, 24], [-22, 4, -6, 8], [-19, 8, -6, 12], [-16, 12, -6, 24], [-22, -90, -6, -34], [-10, -34, -6, -21], [-10, -18, -6, -3], [-10, 0, -6, 4]]);
  // 船舷
  wall(-21.8, -15, 0.4, 38); wall(-16, -33.8, 12, 0.4); wall(-16, 3.8, 12, 0.4); wall(-10.2, -27.5, 0.4, 13); wall(-10.2, -10.5, 0.4, 15); wall(-10.2, 2, 0.4, 4);
  // 加工廠
  wall(24, -35, 24.4, 0.4); wall(36, -24, 0.4, 22); wall(12, -30, 0.4, 10); wall(12, -17.5, 0.4, 9); wall(19.9, -13, 16.2, 0.4); wall(33.6, -13, 5.2, 0.4); wall(24, -30, 0.4, 10); wall(24, -16.5, 0.4, 7);
  // 冷凍倉庫
  wall(24, 13, 24.4, 0.4); wall(36, 3, 0.4, 20); wall(12, -3, 0.4, 8); wall(12, 8.5, 0.4, 9); wall(14.4, -7, 5.2, 0.4); wall(28.1, -7, 16.2, 0.4); wall(26, -1.5, 0.4, 11);
  deco('bridge', -17, 1.6); deco('cargo', -17.5, -7); deco('cargo', -14.6, -12.5); deco('crane', -2.5, -10); deco('crane', -2.5, -29);
  deco('cargoz', 6, -17); deco('cargoz', 6, 5); deco('cargo', 3, -35); deco('cargo', 28, 19); deco('cargo', 15, 22);
  for (const [x, z] of [[18, -28], [18, -19], [30, -20], [20, 7.5]]) deco('desk', x, z);
  for (const z of [-24, -15, -6, 3, 9, 15]) deco('bollard', -5.2, z);
  for (const [x, z] of [[-34, 10.5], [-29, 10.5], [-20.2, 14]]) deco('boat', x, z, x * 0.7);
  deco('skiff', -14.4, 19);
  for (const [x, z, r] of [[1, -20, 0.4], [2, 9, 2], [-24, 26.5, 1], [21, -9.6, 0.2]]) deco('nets', x, z, r);
  for (const [x, z] of [[-11.2, -31.5], [13, -14], [35, -14], [13, 12], [10, 15], [9, -34]]) deco('barrel', x, z);
  for (const [x, z] of [[-11, -16.5], [-20.9, -22.5], [-11, -1.8], [0, -23], [0, -4], [0, 12], [11.2, -20.5], [11.2, 5.4], [23.2, -21.5], [25, -14], [25.2, 5], [35, -6], [-31.5, 9], [-17.5, 13]]) deco('light', x, z);
  boxes([['icebox', 15, -34.3, 0], ['icebox', 18.5, -34.3, 0], ['icebox', -21, -14, 1], ['icebox', 35.3, -2, 3], ['icebox', 35.3, 2, 3], ['icebox', 35.3, 6, 3],
    ['seachest', -19, -33.1, 0], ['seachest', -13, -33.1, 0], ['skillchest', -16, -33.1, 0], ['military', 21, -13.7, 2], ['military', -21, -28, 1],
    ['crate', 35.3, -30, 3], ['crate', 35.3, -26, 3], ['crate', 9.5, -30, 3], ['crate', 15.5, 12.3, 2], ['cabinet', 28, -34.4, 0], ['cabinet', 31, -34.4, 0], ['cabinet', 12.6, 10, 1],
    ['medcab', 30, 12.5, 2], ['vending', 20, 13.9, 0], ['car', 6, 20, 0], ['car', 21, 18.5, 1]]);
}
export const LAIR: Record<SiteId, { x: number; z: number }> = { subway: { x: 0, z: -24 }, mall: { x: 0, z: -24.5 }, prison: { x: 0, z: -24 }, harbor: { x: -16, z: -26 } };
/** 建築範圍 [左, 上, 右, 下]；野外的資源與車輛不會長在裡面 */
const AREA: Record<SiteId, [number, number, number, number]> = { subway: [-32, -32, 32, 32], mall: [-28, -32, 28, 8], prison: [-31, -33, 31, 24], harbor: [-38, -38, 38, 26] };
export function buildSite(w: World, used: { x: number; z: number; r: number }[], id: SiteId) {
  w.lair = { ...LAIR[id] };
  ({ subway, mall, prison, harbor })[id]({
    sea: (list) => { w.sea = list.map(([x0, z0, x1, z1]) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 })); },
    wall: (x, z, ww, d) => w.walls.push({ x, z, w: ww, d }), deco: (t, x, z, rot = 0) => w.decor.push({ t, x, z, rot }),
    boxes: (list) => list.forEach(([t, x, z, q], i) => w.boxes.push({ id: `s${i}`, t, x, z, rot: q * quarter })),
  });
  const [x0, z0, x1, z1] = AREA[id];
  for (let x = x0 + 2; x <= x1; x += 5) for (let z = z0 + 2; z <= z1; z += 5) used.push({ x, z, r: 4 });
}
/** 場景配色：牆 [主體, 頂邊, 踢腳]，地板 [x, z, 寬, 深, 顏色, 高度]；alt 為範圍內改用另一種牆色 */
export const SITE_LOOK: Record<SiteId, { wall: [string, string, string]; slabs: [number, number, number, number, string, number][]; alt?: { area: [number, number, number, number]; wall: [string, string, string] } }> = {
  subway: { wall: ['#c9c8ba', '#3f6f8a', '#3f6f8a'], slabs: [[0, 0, 62, 62, '#77756c', 0.02], [0, 21.5, 62, 19, '#8d8a7e', 0.03], [0, 0, 62, 8, '#3a3836', 0.03], [0, 4.2, 62, 0.4, '#e0b84a', 0.05], [0, -4.2, 62, 0.4, '#e0b84a', 0.05],
    ...[-1.9, -0.7, 0.7, 1.9].map((z) => [0, z, 62, 0.14, '#9a9c9e', 0.06] as [number, number, number, number, string, number]), [0, -21.6, 24, 19, '#5a4a44', 0.03]] },
  mall: { wall: ['#e6ded0', '#c8527a', '#b9ad98'], slabs: [[0, 23, 60, 26, '#4b4b4c', 0.02], [0, 12, 12, 8, '#8f887c', 0.03], [0, -12, 56, 40, '#cfc6b4', 0.03], [0, -12, 22, 40, '#e0d8c8', 0.035], [0, -4, 8, 8, '#b98a9c', 0.04], [0, -25.5, 14, 11, '#8a3f5c', 0.04],
    [-19.5, -12.5, 16.6, 12.6, '#b8a0b0', 0.04], [19.5, -25.5, 16.6, 12.6, '#8f8a6a', 0.04], [-19.5, 1, 16.6, 13.6, '#a9c0b8', 0.04], [19.5, 1, 16.6, 13.6, '#9aa4b4', 0.04]] },
  prison: { wall: ['#9a9a92', '#5a5f63', '#7a6a4a'], slabs: [[0, 14, 62, 20, '#7a7262', 0.02], [0, 30, 7, 14, '#4b4b4c', 0.03], [0, 14, 5, 20, '#666055', 0.03], [0, -5, 62, 18, '#7d8084', 0.03], [0, -5, 62, 3.8, '#93969a', 0.04], [0, -23.5, 62, 19, '#6d7074', 0.035], [0, -23.5, 23.6, 18.6, '#5d4a42', 0.04]] },
  harbor: { wall: ['#7f95a0', '#c8553a', '#5d6f78'], alt: { area: [-22.5, -34.5, -9.5, 4.5], wall: ['#8a3a30', '#e8e2d4', '#5a2620'] }, slabs: [
    [-48, -33, 84, 114, '#2f6277', 0.015], [16, -7, 44, 62, '#6d6f6c', 0.02], [2, -7, 16, 62, '#7c7d78', 0.022],
    // 岸邊的水泥緣、棧橋、舷梯與甲板
    [-5.7, -7, 0.6, 62, '#b8b4a6', 0.03], [-22, 24.3, 33, 0.6, '#b8b4a6', 0.03], [-31.5, 16, 3, 16, '#8a6a44', 0.05], [-17.5, 18, 3, 12, '#8a6a44', 0.05],
    ...[-21, -18.2, -15.4, -12.6, -9.8].map((z) => [-31.5, 30.5 + z, 3, 0.12, '#5f472c', 0.055] as [number, number, number, number, string, number]), ...[13.4, 16.2, 19, 21.8].map((z) => [-17.5, z, 3, 0.12, '#5f472c', 0.055] as [number, number, number, number, string, number]),
    [-16, -15, 12, 38, '#7a5a48', 0.04], [-16, -25.5, 9, 15, '#8a4a3a', 0.05], [-16, -25.5, 8.2, 14.2, '#7a5a48', 0.055], [-8, -19.5, 4.6, 3, '#9aa0a0', 0.06], [-8, -1.5, 4.6, 3, '#9aa0a0', 0.06],
    [24, -24, 24, 22, '#a9b4b4', 0.03], [24, 3, 24, 20, '#b9cad0', 0.03]] },
};

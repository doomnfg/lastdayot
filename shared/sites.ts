import type { Lock, Note } from './lab.ts';
import { BELTS, HALL_BOSS, HALL_LOCKS, HALLS, partSpots } from './hall.ts';
import type { HallDef } from './hall.ts';
import { rng } from './worldgen.ts';
import type { Decor, World } from './worldgen.ts';
import type { BoxType } from './zones.ts';

export type SiteId = 'snowcamp' | 'subway' | 'mall' | 'prison' | 'harbor' | 'funpark' | 'institute' | 'festhall' | 'tunnel';
const quarter = Math.PI / 2;
interface Kit {
  wall: (x: number, z: number, w: number, d: number) => void;
  deco: (t: Decor['t'], x: number, z: number, rot?: number) => void;
  /** q：0 朝南、1 朝東、2 朝北、3 朝西 */ boxes: (list: [BoxType, number, number, number][]) => void;
  /** 海面 [左, 上, 右, 下]：不能走，可以釣魚 */ sea: (list: [number, number, number, number][]) => void;
  locks: (l: Lock[], n: Note[]) => void; /** 迷宮等會變動的部分使用的種子 */ seed: number;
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
/** 地鐵隧道：兩條軌道貫穿東西，中間是維修房間，北側廢棄月台是首領的地盤 */
function tunnel({ wall, deco, boxes }: Kit) {
  wall(0, -33.2, 66.8, 0.4); wall(0, 33.2, 66.8, 0.4); wall(-33.2, 0, 0.4, 66.8); wall(33.2, 0, 0.4, 66.8);
  /** 沿 x 或 z 方向的牆，在 gaps 各留一個門洞 */
  const row = (z: number, gaps: number[], half = 1.8) => { let x = -33; for (const g of [...gaps, 99]) { const e = Math.min(33, g - half); if (e > x) wall((x + e) / 2, z, e - x, 0.4); x = g + half; } };
  const col = (x: number, z0: number, z1: number, gaps: number[]) => { let z = z0; for (const g of [...gaps, 99]) { const e = Math.min(z1, g - 1.8); if (e > z) wall(x, (z + e) / 2, 0.4, e - z); z = g + 1.8; } };
  row(21.7, [-22, 0, 22]); row(14.3, [-26, -9, 9, 26]); row(-10.3, [-25, -8, 8, 25]); row(-17.7, [-22, 0, 22]);
  for (const s of [-1, 1]) { col(s * 11, 21.7, 33.2, []); col(s * 17, -10.3, 14.3, [2]); col(s * 12, -33.2, -17.7, [-25]); wall(s * 6, -22, 1.4, 1.4); }
  col(0, -10.3, 14.3, [2]);
  boxes([['crate', -30, 32.3, 2], ['crate', -24, 32.3, 2], ['luggage', -14, 32.4, 2], ['crate', 30, 32.3, 2], ['cabinet', 24, 32.5, 2], ['luggage', 14, 32.4, 2],
    ['cabinet', -32.5, 8, 1], ['luggage', -32.4, -4, 1], ['medcab', -14, -9.8, 0], ['crate', -3.6, 13.4, 2], ['military', 14, -9.6, 0], ['crate', 3.6, 13.4, 2], ['cabinet', 32.5, 8, 3], ['medcab', 32.6, -4, 3],
    ['military', -30, -32.4, 0], ['military', -16, -32.4, 0], ['military', 30, -32.4, 0], ['armory', 16, -32.5, 0], ['military', -7, -32.4, 0], ['skillchest', 0, -32.3, 0], ['luggage', 7, -32.4, 0]]);
  for (const [x, z] of [[-3.2, 30.8], [3.2, 30.8], [-15.4, 5], [15.4, -5], [-10.6, -31.6], [10.6, -31.6]]) deco('light', x, z);
  deco('barrel', -31, -9); deco('barrel', 31, -9); deco('barrel', -15.6, 13); deco('desk', -7, -4.5); deco('console', 7, -4.5); deco('bunk', 25, 3.5); deco('bunk', -25, 3.5);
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
/** 鏡子迷宮的範圍：6×6 格，入口在南側 */
export const MIRRORS = { x0: 8, z0: -31, size: 22, n: 6 };
/** 廢棄遊樂園：西北是鬼屋，東北是鏡子迷宮，中間最深處是團長的馬戲場 */
function funpark({ wall, deco, boxes, seed }: Kit) {
  // 鬼屋：從南側進入，繞兩個彎到最裡面
  wall(-19, -31, 22.4, 0.4); wall(-30, -21.5, 0.4, 19); wall(-8, -21.5, 0.4, 19); wall(-25.3, -12, 9.4, 0.4); wall(-12.8, -12, 9.6, 0.4);
  wall(-17, -18.3, 18, 0.4); wall(-21, -24.6, 18, 0.4);
  // 馬戲場
  wall(0, -34, 16.4, 0.4); wall(-8, -32.6, 0.4, 2.8); wall(8, -32.6, 0.4, 2.8);
  // 鏡子迷宮：每次重生都不同
  const { x0, z0, size, n } = MIRRORS, c = size / n, R = rng((seed ^ 0x3177) >>> 0), id = (x: number, z: number) => z * n + x;
  const open = new Set<string>(), key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`), dist = new Map<number, number>(), start = id(2, n - 1), stack = [start];
  const near = (k: number) => { const x = k % n, z = Math.floor(k / n); return ([[x, z - 1], [x + 1, z], [x, z + 1], [x - 1, z]] as const).map(([a, b]) => (a < 0 || b < 0 || a >= n || b >= n ? -1 : id(a, b))); };
  dist.set(start, 0);
  while (stack.length) {
    const k = stack.at(-1)!, go = near(k).filter((o) => o >= 0 && !dist.has(o));
    if (!go.length) { stack.pop(); continue; }
    const o = go[Math.floor(R() * go.length)]; open.add(key(k, o)); dist.set(o, dist.get(k)! + 1); stack.push(o);
  }
  const ways = (k: number) => near(k).filter((o) => o >= 0 && open.has(key(k, o))), ends = [...dist.keys()].filter((k) => k !== start).sort((a, b) => ways(a).length - ways(b).length || dist.get(b)! - dist.get(a)!).slice(0, 4);
  // 多開幾面，留下不只一條路
  for (let i = 0; i < 6; i++) { const k = Math.floor(R() * n * n), o = near(k)[Math.floor(R() * 4)]; if (o >= 0 && !ends.includes(k) && !ends.includes(o)) open.add(key(k, o)); }
  wall(x0 + size / 2, z0, size + 0.4, 0.4); wall(x0 + size, z0 + size / 2, 0.4, size); wall(x0, z0 + size / 2, 0.4, size);
  wall(x0 + c, z0 + size, c * 2, 0.4); wall(x0 + c * 4.5, z0 + size, c * 3, 0.4);
  // 相連的鏡面合併成一面
  for (let a = 1; a < n; a++) for (const up of [false, true]) for (let b = 0; b < n; b++) {
    const shut = (q: number) => q < n && !open.has(up ? key(id(a - 1, q), id(a, q)) : key(id(q, a - 1), id(q, a)));
    let e = b; while (shut(e)) e++;
    if (e === b) continue;
    const mid = (b + e) / 2 * c, len = (e - b) * c + 0.4;
    if (up) wall(x0 + a * c, z0 + mid, 0.4, len); else wall(x0 + mid, z0 + a * c, len, 0.4);
    b = e;
  }
  // 箱子靠著沒有開口的那一面，不會擋路
  const spot = (k: number): [number, number, number] => {
    const free = near(k).map((o) => o >= 0 && open.has(key(k, o))), back = [0, 1, 2, 3].filter((q) => !free[q]).sort((a, b) => Number(free[(b + 2) % 4]) - Number(free[(a + 2) % 4]))[0] ?? 0;
    return [x0 + (k % n + 0.5) * c + [0, 0.9, 0, -0.9][back], z0 + (Math.floor(k / n) + 0.5) * c + [-0.9, 0, 0.9, 0][back], [0, 3, 2, 1][back]];
  };
  boxes(ends.map((k, i) => [i ? 'prizebox' : 'skillchest', ...spot(k)] as [BoxType, number, number, number]));
  deco('ferris', -26, 14); deco('carousel', 22, 6); deco('coaster', 24, 22); deco('booth', -5, 21); deco('booth', 5, 21);
  for (const [x, z, r] of [[-14, 0, 0], [-14, 8, 0], [11, -2, 0], [11, 12, 0]]) deco('stall', x, z, r);
  for (const [x, z] of [[-9, 16], [15, 15], [-30, -4], [31, -4]]) deco('barrel', x, z);
  for (const [x, z] of [[-3.4, 24], [3.4, 24], [-6.6, -13], [6.6, -13], [-7, -30], [7, -30], [-17, -10.8], [20.4, -7.8], [13.9, -7.8], [-29, -13.3], [-9.2, -19.6], [-29, -23.2], [-20, -30], [-18, 4], [26.4, 10.5], [16, -1], [-8, 6]]) deco('light', x, z);
  boxes([['prizebox', -6.6, -27, 1], ['prizebox', 6.6, -27, 3], ['prizebox', -29.2, -28, 1], ['medcab', -24, -30.5, 0], ['cabinet', -14, -30.4, 0], ['crate', -29, -21.5, 1], ['cabinet', -9, -15, 3], ['military', -11, -30.3, 0],
    ['vending', -11.5, 0, 0], ['vending', 13.5, -2, 0], ['crate', -11.5, 8, 0], ['crate', 13.5, 12, 0], ['crate', -8, 21, 0]]);
}
/** 研究所：大廳 → 中央走廊，東側辦公區、西側實驗室，北端是培養核心；三道門各有解法 */
function institute({ wall, deco, boxes, locks }: Kit) {
  wall(0, -33.2, 66.8, 0.4); wall(0, 33.2, 66.8, 0.4); wall(-33.2, 0, 0.4, 66.8); wall(33.2, 0, 0.4, 66.8);
  wall(-18, 20, 30.4, 0.4); wall(18, 20, 30.4, 0.4); // 大廳
  for (const s of [-1, 1]) {
    wall(s * 5, 17.25, 0.4, 5.5); wall(s * 5, 4.5, 0.4, 14); wall(s * 5, -9.75, 0.4, 8.5); // 中央走廊
    wall(s * 17.75, -14, 30.9, 0.4);
    for (const z of [-20, -28]) wall(s * 13, z, 1.6, 1.6);
    for (const [x, z] of [[8, -17], [18, -17], [18, -30.5], [27, -23]]) deco('tube', s * x, z);
    for (const [x, z] of [[4, 21.4], [4, 11], [4, -2], [6.4, -15.4], [12, -23], [24, -31.6], [6.4, 18.6], [18, 5.4], [18, 2.6], [31.6, 18.6]]) deco('light', s * x, z);
  }
  wall(-19, 4, 28, 0.4); wall(11.5, 4, 13, 0.4); wall(27.1, 4, 12, 0.4);
  wall(20, -12.5, 0.4, 3); wall(20, -5.6, 0.4, 3.2); wall(26.6, -4, 13.2, 0.4); // 管制品倉庫
  deco('desk', 0, 25); deco('desk', -12, 27); deco('desk', 12, 27); deco('desk', 13, 12); deco('desk', 24, 12); deco('desk', 12, -5); deco('console', -20, -5); deco('console', -20, 12); deco('console', -4, -31); deco('console', 4, -31);
  for (const [x, z] of [[-28, 10], [-28, 15], [-12, 15], [-28, -2], [-12, -10], [-28, -10]]) deco('tube', x, z);
  deco('optable', -12, 9); deco('optable', -14, -1);
  boxes([['labsafe', 29, 5, 0], ['cabinet', 32.5, 10, 3], ['cabinet', 32.5, 14, 3], ['cabinet', 10, 5, 0], ['vending', -16, 32.4, 2], ['vending', 16, 32.4, 2], ['crate', 30, 32.4, 2], ['crate', -30, 32.4, 2], ['medcab', -32.6, 25, 1], ['medcab', 32.6, 25, 3],
    ['specimen', 9, -13.4, 0], ['specimen', 13, -13.4, 0], ['specimen', -9, -13.4, 0], ['specimen', -32.5, -6, 1], ['medcab', -17, -13.4, 0],
    ['specimen', -32.5, 6.5, 1], ['specimen', -32.5, 18, 1], ['pharma', -22, 5, 0], ['pharma', -18, 5, 0], ['military', -9, 19.3, 2],
    ['armory', 24, -13.4, 0], ['armory', 28, -13.4, 0], ['military', 32.4, -9, 3], ['military', 32.4, -6, 3], ['skillchest', 30.5, -13.3, 0],
    ['specimen', -9, -32.5, 0], ['specimen', 9, -32.5, 0], ['military', -30, -32.4, 0], ['skillchest', 0, -32.4, 0], ['pharma', 30, -32.4, 0]]);
  locks([{ id: 'card', x: -5, z: 13, w: 0.36, d: 3, room: [-33, 4, -5, 20] }, { id: 'code', x: 0, z: -14, w: 4.6, d: 0.36, room: [-33, -33, 33, -14] }, { id: 'power', x: 20, z: -9.1, w: 0.36, d: 3.9, room: [20, -14, 33, -4] }],
    [{ i: 0, x: 24, z: 10.6 }, { i: 1, x: -20, z: -3.6 }, { i: 2, x: -20, z: 13.4 }]);
}
/** 節慶會場：大廳 → 三條輸送帶與四間側室 → 機關門 → 首領廳 → 最深處 */
function festhall({ wall, deco, boxes, locks, seed }: Kit) {
  wall(0, -33.2, 66.8, 0.4); wall(0, 33.2, 66.8, 0.4); wall(-33.2, 0, 0.4, 66.8); wall(33.2, 0, 0.4, 66.8);
  for (const s of [-1, 1]) {
    wall(s * 17.75, 22, 30.5, 0.4); wall(s * 17.75, -6, 30.9, 0.4); wall(s * 17.75, -19, 30.9, 0.4);
    wall(s * 16, 18.75, 0.4, 6.5); wall(s * 16, 10, 0.4, 5); wall(s * 16, -0.75, 0.4, 10.5); wall(s * 24.6, 10, 17, 0.4); // 側室，門開在輸送帶之間
    wall(s * 20, -8.4, 0.4, 4.8); wall(s * 20, -16.6, 0.4, 4.8); // 首領廳兩側的倉庫
    for (const [x, z] of [[4, 23.4], [8, 14], [8, 6], [4, -4.6], [17.4, 16.4], [17.4, 3.6], [31.8, 9], [31.8, 11.2], [4, -7.4], [18.8, -9], [21.4, -17.6], [4, -20.4], [20, -31.6], [31.6, 31.6]]) deco('light', s * x, z);
    deco('fest', s * 9, 28); deco('fest', s * 18, -25.5); deco('gifts', s * 20, 28); deco('gifts', s * 24, 17); deco('gifts', s * 24, 3); deco('gifts', s * 13, -10); deco('gifts', s * 27, -13); deco('console', s * 21, -2);
  }
  boxes([['vending', -13, 32.3, 2], ['vending', 13, 32.3, 2], ['crate', -28, 32.3, 2], ['medcab', 28, 32.6, 2],
    ['giftbox', -32.3, 18, 1], ['crate', -28, 21.2, 2], ['cabinet', -20, 10.7, 0], ['giftbox', 32.3, 18, 3], ['crate', 28, 21.2, 2], ['medcab', 20, 10.6, 0],
    ['crate', -32.3, 5, 1], ['medcab', -20, 9.4, 2], ['giftbox', -32.3, -4, 1], ['military', 32.3, 3, 3], ['vending', 20, 9.2, 2], ['giftbox', 32.3, -4, 3],
    ['military', -32.4, -10, 1], ['giftbox', -26, -18.2, 0], ['medcab', 32.6, -10, 3], ['giftbox', 26, -18.2, 0],
    ['skillchest', 0, -32.3, 0], ['giftbox', -5, -32.3, 0], ['giftbox', 5, -32.3, 0], ['giftbox', -10, -32.3, 0], ['giftbox', 10, -32.3, 0], ['military', -28, -32.4, 0], ['pharma', 28, -32.5, 0]]);
  locks(HALL_LOCKS, partSpots(seed));
}
/** 雪嶺營地：南邊是有圍牆的營地與暖爐，中間是雪埋的村屋，北端是巨獸的冰洞 */
function snowcamp({ wall, deco, boxes }: Kit) {
  // 木柵：南北各留一個門
  for (const s of [-1, 1]) {
    wall(s * 14, 16.5, 0.5, 21); wall(s * 8.5, 27, 11.5, 0.5); wall(s * 8.5, 6, 11.5, 0.5);
    deco('tent', s * 9.6, 11.4, s * -quarter); deco('tent', s * 9.6, 16.8, s * -quarter); deco('light', s * 3.4, 26); deco('light', s * 3.4, 7.2); deco('sandbag', s * 5, 4.4);
    deco('logs', s * 5.6, 23.8); deco('barrel', s * 12.6, 25.6); deco('torch', s * 4.4, 13.6); deco('torch', s * 4.4, 20.4);
    // 雪埋的村屋
    wall(s * 24, -9.8, 10.4, 0.4); wall(s * 29, -5, 0.4, 10); wall(s * 21, 0, 4.4, 0.4); wall(s * 28, 0, 2.4, 0.4); wall(s * 19, -5, 0.4, 10);
    wall(s * 24, 12.2, 10.4, 0.4); wall(s * 29, 17, 0.4, 10); wall(s * 20.6, 22, 3.6, 0.4); wall(s * 27.4, 22, 3.6, 0.4); wall(s * 19, 17, 0.4, 10);
    deco('light', s * 20.2, -8.6); deco('desk', s * 25.4, -4); deco('desk', s * 25.4, 17);
    // 冰洞
    wall(s * 13, -29.5, 0.8, 17); wall(s * 9, -21, 8.6, 0.8);
    for (const [x, z] of [[11, -23.4], [11.4, -34.6], [8.4, -36], [17, -18], [22.6, -24], [30, -31], [33, -14]]) deco('icespike', s * x, z, s * x);
  }
  wall(0, -38, 26.8, 0.8);
  deco('heater', 0, 17); deco('snowman', -6.6, 9.2, 0.6); deco('light', -11, -27); deco('light', 11, -27);
  boxes([['crate', -27.9, -8.7, 0], ['cabinet', -25, -9.2, 0], ['medcab', -22, -9.3, 0], ['crate', 27.9, -8.7, 0], ['cabinet', 25, -9.2, 0], ['cabinet', 22, -9.2, 0],
    ['cabinet', -25, 12.8, 0], ['crate', -28, 13.2, 0], ['cabinet', -28.4, 20, 1], ['cabinet', 25, 12.8, 0], ['crate', 28, 13.2, 0], ['medcab', 28.4, 20, 3],
    ['military', -9, -37, 0], ['military', 9, -37, 0], ['military', 0, -37, 0], ['skillchest', 4.5, -37, 0], ['crate', -4.5, -37, 0]]);
}
export const LAIR: Record<SiteId, { x: number; z: number }> = { tunnel: { x: 0, z: -26 }, snowcamp: { x: 0, z: -30 }, subway: { x: 0, z: -24 }, mall: { x: 0, z: -24.5 }, prison: { x: 0, z: -24 }, harbor: { x: -16, z: -26 }, funpark: { x: 0, z: -25 }, institute: { x: 0, z: -24 }, festhall: HALL_BOSS[0] };
/** 建築範圍 [左, 上, 右, 下]；野外的資源與車輛不會長在裡面 */
const AREA: Record<SiteId, [number, number, number, number]> = { tunnel: [-34, -34, 34, 34], snowcamp: [-14.5, -38, 14.5, 29], subway: [-32, -32, 32, 32], mall: [-28, -32, 28, 8], prison: [-31, -33, 31, 24], harbor: [-38, -38, 38, 26], funpark: [-32, -35, 32, 25], institute: [-34, -34, 34, 34], festhall: [-34, -34, 34, 34] };
export function buildSite(w: World, used: { x: number; z: number; r: number }[], id: SiteId, seed: number) {
  w.lair = { ...LAIR[id] };
  if (id === 'festhall') w.belts = BELTS;
  ({ tunnel, snowcamp, subway, mall, prison, harbor, funpark, institute, festhall })[id]({
    seed, locks: (l, n) => { w.locks = l; w.notes = n; },
    sea: (list) => { w.sea = list.map(([x0, z0, x1, z1]) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 })); },
    wall: (x, z, ww, d) => w.walls.push({ x, z, w: ww, d }), deco: (t, x, z, rot = 0) => w.decor.push({ t, x, z, rot }),
    boxes: (list) => list.forEach(([t, x, z, q]) => w.boxes.push({ id: `s${w.boxes.length}`, t, x, z, rot: q * quarter })),
  });
  const [x0, z0, x1, z1] = AREA[id];
  if (id === 'snowcamp') for (const s of [-1, 1]) for (const z of [-5, 17]) used.push({ x: s * 24, z, r: 8 });
  for (let x = x0 + 2; x <= x1; x += 5) for (let z = z0 + 2; z <= z1; z += 5) used.push({ x, z, r: 4 });
}
/** 節慶會場的配色依節慶更換 */
export const hallLook = ({ wall, floor: [a, b, c, d] }: HallDef): SiteLook => ({ wall, slabs: [[0, 0, 66, 66, a, 0.02], [0, 8, 31.6, 27.6, b, 0.03], [0, -12.5, 39.6, 12.6, c, 0.03], [0, -13.5, 9, 9, d, 0.04], [0, -26, 66, 13.8, d, 0.03], [0, -27, 11, 9, c, 0.04]] });
export interface SiteLook { wall: [string, string, string]; slabs: [number, number, number, number, string, number][]; alt?: { area: [number, number, number, number]; wall: [string, string, string] } }
/** 場景配色：牆 [主體, 頂邊, 踢腳]，地板 [x, z, 寬, 深, 顏色, 高度]；alt 為範圍內改用另一種牆色 */
export const SITE_LOOK: Record<SiteId, SiteLook> = {
  festhall: hallLook(HALLS.xmas),
  snowcamp: { wall: ['#6b4a2f', '#f0f6fa', '#4e3522'], alt: { area: [-14, -39, 14, -20], wall: ['#8fc4dc', '#f4fbff', '#5a8aa4'] }, slabs: [[0, 16.5, 27.6, 20.6, '#b7a58c', 0.02], [0, 17, 9, 9, '#8a7a68', 0.03], [0, 30, 5, 12, '#b9b4aa', 0.025], [0, 0, 4.6, 42, '#c2c4c4', 0.015],
    ...[-1, 1].flatMap((s) => [-5, 17].map((z) => [s * 24, z, 10, 9.8, '#6d5138', 0.03] as [number, number, number, number, string, number])), [0, -29.5, 25.4, 16.4, '#9fc2d2', 0.03], [0, -30, 9, 9, '#c4e2ee', 0.04]] },
  tunnel: { wall: ['#6a675f', '#4a4842', '#55524b'], slabs: [[0, 0, 66, 66, '#4b4943', 0.02], [0, 27.4, 21.6, 11, '#5b584f', 0.03], [0, -25.4, 23.6, 15.2, '#4a3c38', 0.03],
    ...[18, -14].flatMap((t) => [[0, t, 66, 7, '#2a2927', 0.03], ...[-1.3, 1.3].map((d) => [0, t + d, 66, 0.18, '#9a9c9e', 0.06]), [0, t + 3.1, 66, 0.22, '#e0b84a', 0.05], [0, t - 3.1, 66, 0.22, '#e0b84a', 0.05]] as [number, number, number, number, string, number][])] },
  subway: { wall: ['#c9c8ba', '#3f6f8a', '#3f6f8a'], slabs: [[0, 0, 62, 62, '#77756c', 0.02], [0, 21.5, 62, 19, '#8d8a7e', 0.03], [0, 0, 62, 8, '#3a3836', 0.03], [0, 4.2, 62, 0.4, '#e0b84a', 0.05], [0, -4.2, 62, 0.4, '#e0b84a', 0.05],
    ...[-1.9, -0.7, 0.7, 1.9].map((z) => [0, z, 62, 0.14, '#9a9c9e', 0.06] as [number, number, number, number, string, number]), [0, -21.6, 24, 19, '#5a4a44', 0.03]] },
  mall: { wall: ['#e6ded0', '#c8527a', '#b9ad98'], slabs: [[0, 23, 60, 26, '#4b4b4c', 0.02], [0, 12, 12, 8, '#8f887c', 0.03], [0, -12, 56, 40, '#cfc6b4', 0.03], [0, -12, 22, 40, '#e0d8c8', 0.035], [0, -4, 8, 8, '#b98a9c', 0.04], [0, -25.5, 14, 11, '#8a3f5c', 0.04],
    [-19.5, -12.5, 16.6, 12.6, '#b8a0b0', 0.04], [19.5, -25.5, 16.6, 12.6, '#8f8a6a', 0.04], [-19.5, 1, 16.6, 13.6, '#a9c0b8', 0.04], [19.5, 1, 16.6, 13.6, '#9aa4b4', 0.04]] },
  prison: { wall: ['#9a9a92', '#5a5f63', '#7a6a4a'], slabs: [[0, 14, 62, 20, '#7a7262', 0.02], [0, 30, 7, 14, '#4b4b4c', 0.03], [0, 14, 5, 20, '#666055', 0.03], [0, -5, 62, 18, '#7d8084', 0.03], [0, -5, 62, 3.8, '#93969a', 0.04], [0, -23.5, 62, 19, '#6d7074', 0.035], [0, -23.5, 23.6, 18.6, '#5d4a42', 0.04]] },
  funpark: { wall: ['#5a4668', '#e0a03a', '#3a2c48'], alt: { area: [7.5, -31.5, 30.5, -8.5], wall: ['#b4e0ee', '#f4fbff', '#6a9ab0'] }, slabs: [[0, 8, 66, 44, '#8a8272', 0.02], [0, 26, 8, 22, '#5a5650', 0.03], [0, 4, 6, 32, '#a4967c', 0.03], [0, 2, 60, 4, '#a4967c', 0.028],
    [-19, -21.5, 22, 19, '#33283e', 0.03], [19, -20, 22, 22, '#4a6474', 0.03], [0, -23.5, 16, 21, '#a83a34', 0.03], ...[-6, -2, 2, 6].map((x) => [x, -23.5, 2, 21, '#e8dcc4', 0.035] as [number, number, number, number, string, number]), [0, -25, 9, 9, '#c9a46a', 0.045]] },
  institute: { wall: ['#c4d2d4', '#3f8f96', '#5a6c72'], alt: { area: [-33.5, -33.5, 33.5, -13.9], wall: ['#7a8488', '#c8453a', '#3c4448'] }, slabs: [[0, 0, 66, 66, '#7c8a8e', 0.02], [0, 3, 9.6, 34, '#94a2a4', 0.03], [0, 26.5, 66, 13, '#8d999a', 0.03], [-19, 12, 27.6, 15.6, '#6f968e', 0.03], [-19, -5, 27.6, 17.6, '#7a8f98', 0.03], [19, 12, 27.6, 15.6, '#9a9484', 0.03], [19, -5, 27.6, 17.6, '#868a92', 0.03],
    [26.6, -9, 12.6, 9.6, '#8a7a4a', 0.04], [0, -23.6, 66, 18.8, '#4a5254', 0.035], [0, -24, 14, 13, '#6a3a3a', 0.045], [0, -24, 12, 11, '#43494c', 0.05]] },
  harbor: { wall: ['#7f95a0', '#c8553a', '#5d6f78'], alt: { area: [-22.5, -34.5, -9.5, 4.5], wall: ['#8a3a30', '#e8e2d4', '#5a2620'] }, slabs: [
    [-48, -33, 84, 114, '#2f6277', 0.015], [16, -7, 44, 62, '#6d6f6c', 0.02], [2, -7, 16, 62, '#7c7d78', 0.022],
    // 岸邊的水泥緣、棧橋、舷梯與甲板
    [-5.7, -7, 0.6, 62, '#b8b4a6', 0.03], [-22, 24.3, 33, 0.6, '#b8b4a6', 0.03], [-31.5, 16, 3, 16, '#8a6a44', 0.05], [-17.5, 18, 3, 12, '#8a6a44', 0.05],
    ...[-21, -18.2, -15.4, -12.6, -9.8].map((z) => [-31.5, 30.5 + z, 3, 0.12, '#5f472c', 0.055] as [number, number, number, number, string, number]), ...[13.4, 16.2, 19, 21.8].map((z) => [-17.5, z, 3, 0.12, '#5f472c', 0.055] as [number, number, number, number, string, number]),
    [-16, -15, 12, 38, '#7a5a48', 0.04], [-16, -25.5, 9, 15, '#8a4a3a', 0.05], [-16, -25.5, 8.2, 14.2, '#7a5a48', 0.055], [-8, -19.5, 4.6, 3, '#9aa0a0', 0.06], [-8, -1.5, 4.6, 3, '#9aa0a0', 0.06],
    [24, -24, 24, 22, '#a9b4b4', 0.03], [24, 3, 24, 20, '#b9cad0', 0.03]] },
};

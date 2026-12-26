import { STAIRS } from './worldgen.ts';
import type { Decor, World } from './worldgen.ts';
import type { BoxType } from './zones.ts';

/** 廢棄醫院兩層的隔間。每個區域大小與用途不同，房間之間多半有兩個出入口，可以繞路 */
export interface Room { name: string; /** 門牌位置 */ x: number; z: number; /** 地板範圍 [左, 上, 右, 下] */ at: [number, number, number, number]; floor: string }
type Box = [t: BoxType, x: number, z: number, /** 0 朝南、1 朝東、2 朝北、3 朝西 */ q: number];
type Used = { x: number; z: number; r: number }[];
/** 醫院 2F 內部的範圍 */
export const WARD = { x: 21, top: -28, low: 12 };

export const ROOMS: Record<'hospital' | 'ward', Room[]> = {
  hospital: [
    { name: '候診大廳', x: 1.5, z: -9.6, at: [-9, -10, 12, 0], floor: '#b9b7a6' }, { name: '急診室', x: -14.5, z: -15.6, at: [-20, -16, -9, 0], floor: '#b89a90' }, { name: '藥局', x: 16.3, z: -9.6, at: [12, -10, 20, 0], floor: '#a9a58e' },
    { name: '護理站', x: -7, z: -15.6, at: [-9, -16, -3, -10], floor: '#8fb0a8' }, { name: '手術室', x: -15.5, z: -27.6, at: [-20, -28, -11, -16], floor: '#7fa6a2' }, { name: '放射科', x: -7, z: -27.6, at: [-11, -28, -3, -21], floor: '#8b95a8' },
    { name: '準備室', x: -7, z: -20.6, at: [-11, -21, -3, -16], floor: '#9fb8b4' }, { name: '住院病房', x: 8.5, z: -27.6, at: [3, -28, 14, -15.2], floor: '#a9b8b2' }, { name: '庫房', x: 17, z: -27.6, at: [14, -28, 20, -20], floor: '#8a7f6c' }, { name: '院長室', x: 17, z: -19.6, at: [14, -20, 20, -15.2], floor: '#8c6f58' },
  ],
  ward: [
    { name: '手術室', x: -14, z: -27.6, at: [-21, -28, -7, -16], floor: '#7fa6a2' }, { name: '管制藥局', x: 14, z: -27.6, at: [7, -28, 21, -19], floor: '#a9a58e' }, { name: '護理大廳', x: 0, z: -5.4, at: [-7, -20, 7, -2], floor: '#8fa8a2' },
    { name: '消毒室', x: -17.5, z: -15.6, at: [-21, -16, -14, -9], floor: '#8fb0c0' }, { name: '單人病房', x: -10.5, z: -15.6, at: [-14, -16, -7, -9], floor: '#a7a08c' }, { name: '長期病房', x: -14, z: 11.4, at: [-21, -9, -7, 12], floor: '#a4b3ae' },
    { name: '檢驗室', x: 14, z: -18.6, at: [7, -19, 21, -10], floor: '#8b95a8' }, { name: '醫師室', x: 10, z: -9.6, at: [7, -10, 13, -2], floor: '#8c6f58' }, { name: '隔離病房', x: 17, z: -9.6, at: [13, -10, 21, -2], floor: '#93a878' }, { name: '交誼廳', x: 9, z: 11.4, at: [-7, -2, 21, 12], floor: '#9a8468' },
  ],
};

function kit(w: World) {
  /** 沿 x（h）或 z（v）方向的一道牆，gaps 為門洞 [從, 到] */
  const run = (from: number, to: number, gaps: [number, number][], put: (mid: number, len: number) => void) => {
    let a = from; for (const [g, e] of [...gaps].sort((p, q) => p[0] - q[0]).concat([[to, to]])) { if (g - a > 0.05) put((a + g) / 2, g - a); a = e; }
  };
  return {
    h: (z: number, x0: number, x1: number, ...gaps: [number, number][]) => run(x0, x1, gaps, (x, len) => w.walls.push({ x, z, w: len + 0.4, d: 0.4 })),
    v: (x: number, z0: number, z1: number, ...gaps: [number, number][]) => run(z0, z1, gaps, (z, len) => w.walls.push({ x, z, w: 0.4, d: len })),
    deco: (t: Decor['t'], ...at: [number, number][]) => { for (const [x, z] of at) w.decor.push({ t, x, z, rot: 0 }); },
    boxes: (list: Box[]) => list.forEach(([t, x, z, q], i) => w.boxes.push({ id: `s${i}`, t, x, z, rot: q * Math.PI / 2 })),
  };
}

/** 1F：正門進大廳，西側救護車入口直通急診，東側走道有緊急出口 */
export function hospital(w: World, used: Used) {
  const { h, v, deco, boxes } = kit(w);
  h(-28, -20, 20); v(-20, -28, 0); v(20, -28, 0, [-15, -12]); h(0, -20, 20, [-17, -13], [-2.5, 2.5]);
  v(-9, -16, 0, [-14.4, -11.6], [-4.7, -1.9]); v(12, -10, 0, [-6.5, -3.7]); h(-10, -9, 20, [-9, -2.4], [-2.4, 2.8], [15, 17.8]);
  h(-16, -20, -3, [-17.4, -14.6]); v(-11, -28, -16, [-19.6, -16.8]); v(-3, -28, -16, [-25.4, -22.6], [-19.9, -17.1]); h(-21, -11, -3);
  v(3, -28, -15.2, [-22.4, -19.6]); h(-15.2, 3, 20, [5.6, 8.4], [15.6, 18.4]); v(14, -28, -15.2, [-25, -22.2]); h(-20, 14, 20);
  for (let x = -18; x <= 18; x += 6) for (let z = -26; z <= -2; z += 6) used.push({ x, z, r: 5 });
  used.push({ x: 0, z: 3, r: 4 }, { x: -15, z: 3, r: 3 });
  boxes([
    ['cabinet', 9, -9.4, 0], ['cabinet', 19.4, -18, 3], ['cabinet', -7, -27.4, 0],
    ['medcab', 13.4, -9.45, 0], ['medcab', 19.45, -7.5, 3], ['medcab', 19.45, -5, 3], ['medcab', 19.45, -2.5, 3], ['medcab', 16, -0.55, 2],
    ['medcab', -19.45, -5, 1], ['medcab', -9.55, -7, 3], ['medcab', -9.5, -20.45, 0], ['medcab', -6, -20.45, 0], ['medcab', -19.45, -20, 1],
    ['sickbed', -18.6, -8, 1], ['sickbed', -18.6, -10.8, 1], ['sickbed', -18.6, -13.6, 1], ['sickbed', -10.4, -9.4, 3],
    ['sickbed', 5.5, -26.6, 0], ['sickbed', 8.5, -26.6, 0], ['sickbed', 11.5, -26.6, 0], ['sickbed', 11.5, -16.6, 2], ['skillchest', 17, -26.6, 0],
  ]);
  deco('desk', [6, -7], [-6, -12.4], [17, -17.6]); deco('seats', [-5.6, -6.2], [-5.6, -3.2], [6, -2.6], [9.4, -4.6]); deco('plant', [-8.2, -0.9], [11.2, -0.9], [-3.8, -0.9], [19.2, -10.8]);
  deco('curtain', [-18.6, -6.6], [-18.6, -9.4], [-18.6, -12.2]); deco('drip', [-17.2, -7.2], [-17.2, -12.9], [6.6, -27.1], [12.7, -17]); deco('wheelchair', [-12.4, -3], [1.6, -12.2], [12.6, -21]);
  deco('medrack', [14.4, -5.6]); deco('optable', [-15.4, -22.6]); deco('scanner', [-7, -24]); deco('console', [-13.6, -27.2]); deco('barrel', [19, -21], [15.2, -21]);
  deco('cross', [-8, 0.3], [8, 0.3], [-15, 0.3]);
  w.stairs = [{ k: 'up', ...STAIRS }];
}

/** 2F：樓梯前是開放的護理大廳，西南是長型病房，東南是沒有隔間的交誼廳 */
export function ward(w: World, used: Used) {
  const { h, v, deco, boxes } = kit(w);
  const X = WARD.x; h(WARD.top, -X, X); h(WARD.low, -X, X); v(-X, WARD.top, WARD.low); v(X, WARD.top, WARD.low);
  v(-7, -28, 12, [-20.4, -17.6], [-14, -11.2], [-4.4, -1.6], [6, 8.8]); h(-16, -21, -7, [-19, -16.2]); v(-14, -16, -9, [-13.8, -11]); h(-9, -21, -7);
  v(7, -28, -2, [-23.4, -20.6], [-15, -12.2], [-7.6, -4.8]); h(-19, 7, 21); h(-10, 7, 21, [16.4, 19.2]); v(13, -10, -2); h(-2, 7, 21, [15.4, 18.2]);
  used.push({ x: 0, z: 0, r: 99 }); // 地圖內沒有隨機放置的東西
  boxes([
    ['pharma', 9.5, -27.4, 0], ['pharma', 12.5, -27.4, 0], ['pharma', 15.5, -27.4, 0], ['pharma', -16, -27.4, 0], ['medcab', 18.5, -27.4, 0], ['medcab', 20.4, -24, 3], ['medcab', 20.4, -21.5, 3], ['medcab', 11, -19.55, 2],
    ['medcab', -19, -27.4, 0], ['medcab', -20.4, -13, 1], ['medcab', 10, -18.45, 0], ['medcab', 13, -18.45, 0], ['pharma', 20.4, -15, 3], ['cabinet', 17, -18.4, 0],
    ['sickbed', -19.7, -7, 1], ['sickbed', -19.7, -4, 1], ['sickbed', -19.7, -1, 1], ['sickbed', -19.7, 2, 1], ['sickbed', -19.7, 5, 1], ['sickbed', -19.7, 8, 1], ['sickbed', -8.4, 0.8, 3], ['sickbed', -8.4, 3.8, 3], ['sickbed', -8.4, 10.6, 3],
    ['sickbed', -10.5, -14.7, 0], ['sickbed', 14.6, -8.6, 0], ['sickbed', 19.6, -5.6, 3], ['sickbed', -9.4, -26.6, 0], ['cabinet', 12.4, -4, 3], ['cabinet', 9, -9.4, 0], ['cabinet', -17, -9.6, 2], ['pharma', 14.6, -2.6, 2],
  ]);
  deco('optable', [-11.4, -21.4], [-16.6, -21.4]); deco('console', [-12, -16.8], [14.5, -10.9]); deco('desk', [0, -9.2], [0, -13.4], [10, -6.4]); deco('scanner', [12, -14.6]);
  deco('curtain', [-19.6, -5.5], [-19.6, -2.5], [-19.6, 0.5], [-19.6, 3.5], [-19.6, 6.5]); deco('drip', [-18.3, -6.2], [-18.3, 2.8], [-9.8, 4.6], [-9.2, -14], [13.7, -7.4]);
  deco('wheelchair', [-14, 4.4], [4.6, -17], [-13.4, 9.6], [3.4, 2.4]); deco('medrack', [12, -23.6], [16, -23.6]); deco('barrel', [-20, -10.2], [-19, -10]);
  deco('seats', [12, 2.6], [12, 6], [17, 2.6], [17, 6], [-3, 11.2], [1, 11.2]); deco('plant', [-6.2, -19.4], [6.2, 11.2], [20.2, 11.2], [6.2, -3], [20.2, -1.2]);
  deco('light', [6.3, -19.2], [-6.3, -15], [2.2, -11.3], [-2.2, -11.3], [-6.3, 1], [6.4, -0.8], [-6.3, 10.6], [20.4, 4.2], [9, 11.4], [-14, 11.4], [-20.4, -8.3], [-14, -1.4], [-7.7, -21.2], [-20.4, -21], [-20.4, -16.8], [7.8, -24.4], [18.6, -19.8], [7.7, -11], [20.4, -11.2], [13.7, -3], [20.3, -9.2], [7.7, -9.3], [-7.7, -9.7], [-13.4, -15.3], [-14.7, -9.7]);
  w.stairs = [{ k: 'down', ...STAIRS }];
}

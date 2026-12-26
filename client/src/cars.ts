import * as THREE from 'three';
import * as G from '../../shared/garage.ts';
import type { CarKind, CarPart, Kit } from '../../shared/garage.ts';
import { item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { box, CRAFT, cyl, geo, mesh } from './models.ts';
import type { Part, V3 } from './models.ts';
import { partTiles } from './station.ts';

const H = Math.PI / 2;
const m = (p: Part): Part => ({ ...p, m: 3 }), glow = (p: Part): Part => ({ ...p, m: 5 });
/** 兩點之間的管子 */
function pipe(a: V3, b: V3, r: number, c: string): Part {
  const from = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(from), len = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  return m(cyl(r, r, len, from.addScaledVector(d, 0.5).toArray() as V3, c, 7, [e.x, e.y, e.z]));
}
const both = (f: (k: number) => Part[]) => [-1, 1].flatMap(f);
const TYRE = '#22211f', STEEL = '#8d979e', DARK = '#2f353a';
/** 車頭朝 +z；輪子另外畫，才能轉動 */
function body(k: CarKind, kit: Kit[]): Part[] {
  const has = (x: Kit) => kit.includes(x);
  if (k === 'moto') return [
    ...both((s) => [pipe([s * 0.09, 0.36, 0.86], [s * 0.09, 0.98, 0.52], 0.035, STEEL), pipe([s * 0.1, 0.34, -0.72], [s * 0.1, 0.52, -0.1], 0.04, DARK), pipe([s * 0.12, 0.44, -0.66], [s * 0.14, 0.74, -0.5], 0.03, STEEL), pipe([s * 0.05, 0.98, 0.5], [s * 0.38, 1.06, 0.36], 0.025, DARK), m(cyl(0.035, 0.035, 0.14, [s * 0.42, 1.07, 0.33], '#1c1a18', 7, [0, 0, H])), pipe([s * 0.17, 0.3, 0.12], [s * 0.2, 0.36, -0.82], 0.05, STEEL)]),
    pipe([0, 0.92, 0.5], [0, 0.72, -0.5], 0.05, DARK), pipe([0, 0.86, 0.46], [0, 0.32, 0.26], 0.045, DARK), m(box(0.3, 0.3, 0.4, [0, 0.42, 0.04], '#6a7379')), m(cyl(0.12, 0.12, 0.26, [0, 0.62, 0.1], '#9aa4aa', 9, [0.3, 0, 0])), ...[0, 1, 2].map((i) => m(cyl(0.15, 0.15, 0.02, [0, 0.56 + i * 0.07, 0.08 + i * 0.02], STEEL, 9, [0.3, 0, 0]))),
    m(box(0.3, 0.24, 0.5, [0, 0.86, 0.22], '#a8382c', [0.12, 0, 0])), m(box(0.24, 0.06, 0.4, [0, 1, 0.22], '#c24a3a', [0.12, 0, 0])), m(box(0.27, 0.11, 0.62, [0, 0.8, -0.32], '#33261d')), m(box(0.24, 0.05, 0.5, [0, 0.72, -0.72], '#a8382c', [-0.3, 0, 0])), m(box(0.2, 0.04, 0.4, [0, 0.74, 0.78], '#a8382c', [0.25, 0, 0])),
    m(cyl(0.13, 0.1, 0.12, [0, 0.96, 0.64], DARK, 10, [H, 0, 0])), glow(cyl(0.11, 0.11, 0.03, [0, 0.96, 0.71], '#fff0b8', 10, [H, 0, 0])), glow(box(0.14, 0.05, 0.03, [0, 0.76, -0.97], '#ff5040')), ...both((s) => [m(box(0.18, 0.3, 0.36, [s * 0.27, 0.6, -0.6], '#5b4632'))]),
    ...(has('tank') ? [m(box(0.12, 0.3, 0.24, [0.3, 0.92, -0.62], '#c8342a'))] : []),
    ...(has('armor') ? [m(box(0.5, 0.44, 0.04, [0, 1.12, 0.62], '#59636b', [-0.35, 0, 0])), ...both((s) => [m(box(0.04, 0.34, 0.6, [s * 0.24, 0.5, 0.1], '#59636b'))])] : []),
    ...(has('ram') ? [m(box(0.44, 0.1, 0.08, [0, 0.52, 1.14], DARK)), ...[-0.16, 0, 0.16].map((x) => m(cyl(0, 0.05, 0.34, [x, 0.52, 1.32], '#d8c49a', 7, [H, 0, 0])))] : []),
  ];
  return [
    m(box(1.1, 0.12, 2, [0, 0.4, 0], DARK)), m(box(1.12, 0.32, 0.62, [0, 0.58, 0.78], '#4f6b3a', [0.12, 0, 0])), m(box(1.2, 0.36, 0.5, [0, 0.6, -0.82], '#4f6b3a')), ...both((s) => [m(box(0.07, 0.26, 0.8, [s * 0.56, 0.56, 0], '#43592f')), pipe([s * 0.52, 0.66, 0.46], [s * 0.46, 1.52, 0.1], 0.04, DARK), pipe([s * 0.46, 1.52, 0.1], [s * 0.46, 1.52, -0.52], 0.04, DARK), pipe([s * 0.46, 1.52, -0.52], [s * 0.52, 0.7, -0.92], 0.04, DARK)]),
    ...[0.1, -0.52].map((z) => m(cyl(0.04, 0.04, 0.94, [0, 1.52, z], DARK, 7, [0, 0, H]))), m(box(0.86, 0.03, 0.6, [0, 1.55, -0.21], '#6a5a3a')), m(box(0.62, 0.12, 0.5, [0, 0.52, -0.2], '#33261d')), m(box(0.62, 0.5, 0.1, [0, 0.78, -0.46], '#33261d', [-0.15, 0, 0])), { g: new THREE.TorusGeometry(0.15, 0.022, 6, 14), at: [0, 0.9, 0.36], c: '#1c1a18', rot: [-0.6, 0, 0], m: 3 },
    ...both((s) => [m(box(0.32, 0.06, 0.52, [s * 0.74, 0.86, 0.86], '#4f6b3a')), m(box(0.32, 0.06, 0.52, [s * 0.74, 0.86, -0.86], '#4f6b3a')), glow(cyl(0.1, 0.1, 0.04, [s * 0.38, 0.64, 1.1], '#fff0b8', 10, [H, 0, 0])), glow(box(0.16, 0.08, 0.03, [s * 0.42, 0.66, -1.08], '#ff5040')), pipe([s * 0.4, 0.4, -0.9], [s * 0.4, 0.42, -1.2], 0.05, STEEL)]),
    m(box(0.9, 0.34, 0.34, [0, 0.94, -0.86], '#5b4632')), m(box(0.92, 0.05, 0.05, [0, 0.98, -0.68], '#b69763')), ...[-0.3, 0, 0.3].map((x) => m(box(0.16, 0.05, 0.3, [x, 0.77, 0.74], '#2f353a'))),
    ...(has('tank') ? both((s) => [m(box(0.16, 0.34, 0.26, [s * 0.56, 0.98, -0.94], '#c8342a'))]) : []),
    ...(has('armor') ? [...both((s) => [m(box(0.05, 0.42, 0.9, [s * 0.62, 0.78, -0.02], '#59636b')), ...[-0.3, 0, 0.3].map((z) => m(cyl(0.025, 0.025, 0.03, [s * 0.65, 0.88, z], '#c3ccd2', 6, [0, 0, H])))]), m(box(0.94, 0.26, 0.04, [0, 1.36, 0.18], '#59636b', [-0.4, 0, 0]))] : []),
    ...(has('ram') ? [m(box(1.2, 0.14, 0.12, [0, 0.46, 1.2], DARK)), m(box(1.05, 0.08, 0.1, [0, 0.66, 1.2], DARK)), ...[-0.45, -0.15, 0.15, 0.45].map((x) => m(cyl(0, 0.07, 0.44, [x, 0.46, 1.46], '#d8c49a', 7, [H, 0, 0])))] : []),
  ];
}
const WHEEL: Record<CarKind, { r: number; w: number; at: V3[] }> = { moto: { r: 0.36, w: 0.14, at: [[0, 0.36, 0.86], [0, 0.36, -0.72]] }, buggy: { r: 0.38, w: 0.28, at: [[0.74, 0.38, 0.86], [-0.74, 0.38, 0.86], [0.74, 0.38, -0.86], [-0.74, 0.38, -0.86]] } };
const wheel = (k: CarKind) => geo(`wheel:${k}`, () => { const { r, w } = WHEEL[k], side: V3 = [0, 0, H]; return [m(cyl(r, r, w, [0, 0, 0], TYRE, 16, side)), m(cyl(r * 0.62, r * 0.62, w + 0.02, [0, 0, 0], STEEL, 12, side)), m(cyl(r * 0.2, r * 0.2, w + 0.06, [0, 0, 0], DARK, 8, side)), ...Array.from({ length: 10 }, (_, i): Part => { const a = i * 0.6283; return m(box(w + 0.03, 0.06, 0.07, [0, Math.cos(a) * r, Math.sin(a) * r], '#33302c', [a, 0, 0])); }), ...[0, 1, 2].map((i) => m(box(w + 0.035, r * 1.15, 0.05, [0, 0, 0], '#5c666c', [i * 1.047, 0, 0])))]; }, true);
/** 一台車的模型；wheels 供行駛時轉動 */
export function carMesh(k: CarKind, kit: Kit[]): { root: THREE.Group; wheels: THREE.Mesh[] } {
  const root = new THREE.Group(), sorted = [...kit].sort();
  root.add(mesh(geo(`car:${k}:${sorted.join()}`, () => body(k, sorted), true), CRAFT));
  const wheels = WHEEL[k].at.map((p) => { const w = mesh(wheel(k), CRAFT); w.position.set(...p); root.add(w); return w; });
  return { root, wheels };
}
export const wheelR = (k: CarKind) => WHEEL[k].r;

// ---- 組裝圖：放入的材料變成實體，還缺的只畫虛線 ----
type P2 = [number, number];
const f = (n: number) => n.toFixed(1);
/** 折線上從第 i 段到下一段的兩個端點 */
function seg(pts: P2[], i: number, n: number): [P2, P2] {
  const len = pts.slice(1).map((p, j) => Math.hypot(p[0] - pts[j][0], p[1] - pts[j][1])), all = len.reduce((a, b) => a + b, 0);
  const at = (t: number): P2 => { let d = t * all; for (let j = 0; j < len.length; j++) { if (d <= len[j] || j === len.length - 1) { const q = d / len[j]; return [pts[j][0] + (pts[j + 1][0] - pts[j][0]) * q, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * q]; } d -= len[j]; } return pts[0]; };
  return [at(i / n), at((i + 0.86) / n)];
}
interface Plan { tube: P2[]; rib: P2[]; plate: [x: number, y: number, w: number, cols: number]; coil: [number, number]; gear: [x: number, y: number, cols: number]; wheels: P2[]; r: number }
const PLANS: Record<CarKind, Plan> = {
  moto: { tube: [[92, 158], [150, 92], [282, 80], [316, 158], [282, 80], [250, 132], [170, 150], [92, 158]], rib: [], plate: [138, 62, 118, 6], coil: [216, 142], gear: [180, 108, 5], wheels: [[92, 158], [318, 158]], r: 40 },
  buggy: { tube: [[50, 140], [120, 96], [166, 30], [258, 30], [306, 96], [370, 140], [50, 140]], rib: [[124, 104], [300, 104]], plate: [60, 104, 300, 12], coil: [330, 86], gear: [146, 74, 10], wheels: [[102, 160], [318, 160]], r: 36 },
};
export function carArt(s: SaveData, k: CarKind): string {
  const d = PLANS[k], on = (yes: boolean, color: string) => (yes ? `fill="${color}" stroke="#0008"` : 'class="gap"');
  const line = (yes: boolean, a: P2, b: P2, w: number, c: string) => `<path d="M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}" ${yes ? `stroke="${c}" stroke-width="${w}" stroke-linecap="round" fill="none"` : 'class="gap"'}/>`;
  const each = (p: CarPart, id: string, draw: (i: number, n: number, yes: boolean) => string) => { const n = (G.CARS[k].parts[p] as Record<string, number>)[id]; if (!n) return ''; const got = G.partIn(s, k, p, id); return Array.from({ length: n }, (_, i) => draw(i, n, i < got)).join(''); };
  const ring = (i: number, n: number, r: number): [P2, number, number] => { const per = Math.ceil(n / 2), w = i < per ? 0 : 1, a = (i % per) / per * Math.PI * 2; return [d.wheels[w], a, a + Math.PI * 2 / per * 0.84]; };
  const arc = (c: P2, r: number, a: number, b: number) => `M${f(c[0] + Math.cos(a) * r)} ${f(c[1] + Math.sin(a) * r)}A${r} ${r} 0 0 1 ${f(c[0] + Math.cos(b) * r)} ${f(c[1] + Math.sin(b) * r)}`;
  const curve = (yes: boolean, path: string, w: number, c: string) => `<path d="${path}" ${yes ? `stroke="${c}" stroke-width="${w}" fill="none"` : 'class="gap"'}/>`;
  const frame = each('frame', 'scrap', (i, n, yes) => { const [x, y, w, cols] = d.plate, c = i % cols, r = Math.floor(i / cols), ww = w / cols; return `<rect x="${f(x + c * ww)}" y="${y + r * 13}" width="${f(ww - 2)}" height="11" rx="1.5" ${on(yes, k === 'moto' ? '#a8483a' : '#5f7a48')}/>`; })
    + each('frame', 'iron_bar', (i, n, yes) => line(yes, ...seg(d.tube, i, n), 6, '#aeb8bf')) + each('frame', 'titan_bar', (i, n, yes) => line(yes, ...seg(d.rib, i, n), 7, '#8fd0e0'))
    + each('frame', 'nails', (i, n, yes) => { const [p] = seg(d.tube, i, n); return `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="3.4" ${on(yes, '#f0d9a0')}/>`; });
  const engine = each('engine', 'copper_bar', (i, n, yes) => `<rect x="${f(d.coil[0] - n * 2.6 + i * 5.2)}" y="${d.coil[1] - 12}" width="4" height="24" rx="2" ${on(yes, '#d08a4a')}/>`)
    + each('engine', 'parts', (i, _, yes) => { const [x, y, cols] = d.gear, cx = x + (i % cols) * 17, cy = y + Math.floor(i / cols) * 17; return `<circle cx="${cx}" cy="${cy}" r="7" ${yes ? 'fill="#e0a83e" stroke="#0008" stroke-width="1.5"' : 'class="gap"'}/><circle cx="${cx}" cy="${cy}" r="2.3" ${yes ? 'fill="#3a2c16"' : 'class="gap"'}/>`; })
    + each('engine', 'energy_cell', (i, _, yes) => `<rect x="${360 + (i % 2) * 14}" y="${72 + Math.floor(i / 2) * 20}" width="11" height="17" rx="2" ${on(yes, '#5ad0ff')}/>`);
  const wheels = each('wheels', 'leather', (i, n, yes) => { const [c, a, b] = ring(i, n, d.r); return curve(yes, arc(c, d.r, a, b), 12, '#3a3531'); }) + each('wheels', 'tape', (i, n, yes) => { const [c, a, b] = ring(i, n, d.r); return curve(yes, arc(c, d.r - 14, a, b), 6, '#c9ced3'); })
    + d.wheels.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6" fill="#6a7379" stroke="#0008"/>`).join('');
  return `<svg class="railart boatart" viewBox="0 0 420 206" role="img" aria-label="${G.CARS[k].name}組裝圖"><path d="M0 199h420" stroke="#4a4238" stroke-width="3"/>${frame}${engine}${wheels}</svg>`;
}
let see: CarKind = 'moto', part: CarPart = 'frame';
const chips = (s: SaveData, cost: object) => Object.entries(cost).map(([id, n]) => { const h = stock(s, id); return `<span class="chip ${h < n ? 'no' : ''}" title="${item(id).name}">${item(id).icon}${h}/${n}</span>`; }).join('');
/** 一台車的油量、套件與後車廂 */
export function carRow(s: SaveData, k: CarKind, garage: boolean): string {
  const d = G.CARS[k], c = G.carOf(s, k)!, big = G.tankOf(s, k), sel = s.stable?.sel === k, used = c.trunk.filter(Boolean).length;
  return `<div class="recipe"><div class="ic">${d.icon}</div><div>${d.name}<small>移動速度 ×${d.speed}・撞擊傷害 ${G.ramDmg(s, k)}・${d.trait}</small><small>一桶汽油約跑 ${G.FUEL.can * d.per} 公尺${c.kit.length ? `・${c.kit.map((x) => `${G.KITS[x].icon} ${G.KITS[x].name}`).join('、')}` : ''}</small></div><button data-act="mountsel" data-v="${k}" ${sel ? 'disabled' : ''}>${sel ? '使用中' : '選用'}</button></div>
    <div class="bar ${c.gas < 15 ? 'low' : ''}" style="--c:#c8842a"><i style="width:${c.gas / big * 100}%"></i><span><b>油量</b>${Math.ceil(c.gas)} / ${big}</span></div>
    <div class="row"><button data-act="cargas" data-v="${k}">⛽ 加油（${stock(s, 'gasoline')} 桶）</button><button data-act="cartrunk" data-v="${k}">🧳 後車廂 ${used}/${c.trunk.length}</button></div>${garage ? `<h3>套件</h3>${G.KIT_IDS.map((x) => { const q = G.KITS[x], own = c.kit.includes(x), ok = Object.entries(q.cost).every(([id, n]) => stock(s, id) >= n!); return `<div class="recipe ${own ? 'locked' : ''}"><div class="ic">${q.icon}</div><div>${q.name}<small>${q.text}</small>${own ? '' : `<small class="chips">${chips(s, q.cost)}</small>`}</div><button data-act="carkit" data-v="${k}:${x}" ${own || !ok ? 'disabled' : ''}>${own ? '已裝上' : '安裝'}</button></div>`; }).join('')}` : ''}`;
}
export function garagePanel(s: SaveData): string {
  const own = G.carOf(s, see), d = G.CARS[see], low = s.player.level < d.lv, tabs = `<div class="tabs">${G.CAR_IDS.map((k) => `<button data-act="carsee" data-v="${k}" class="${k === see ? 'on' : ''}">${G.CARS[k].icon} ${G.CARS[k].name}${G.carOf(s, k) ? '' : `<small>等級 ${G.CARS[k].lv}</small>`}</button>`).join('')}</div>`;
  if (own) return `<h2>車庫</h2>${tabs}<p class="note">在戶外按 R 上下車。引擎聲會引來敵人，撞上去會造成傷害。</p><div class="scroll">${carRow(s, see, true)}</div>`;
  if (G.partDone(s, see, part)) part = G.PART_LIST.find((p) => !G.partDone(s, see, p)) ?? 'frame';
  const share = (p: CarPart) => { const c = Object.entries(d.parts[p]), all = c.reduce((a, [, n]) => a + n!, 0); return Math.floor(c.reduce((a, [id]) => a + G.partIn(s, see, p, id), 0) / all * 100); };
  const cost = d.parts[part], can = !low && Object.entries(cost).some(([id, n]) => G.partIn(s, see, part, id) < n! && stock(s, id) > 0);
  return `<h2>車庫</h2>${tabs}<p class="note">${low ? `<span class="no">等級 ${d.lv} 才能組裝${d.name}。</span>` : `把材料放進去，虛線填滿就組好${d.name}了。可以分次放，家裡箱子的材料也算。`}</p><div class="scroll">${carArt(s, see)}<div class="opts boattabs">${G.PART_LIST.map((p) => { const done = G.partDone(s, see, p); return `<button data-act="carpart" data-v="${p}" class="${done ? 'done' : p === part ? 'on' : ''}" ${done ? 'disabled' : ''}>${G.CAR_PARTS[p].icon} ${G.CAR_PARTS[p].name}<small>${done ? '✓ 完成' : `${share(p)}%`}</small></button>`; }).join('')}</div>
    <div class="deposit"><div class="parts">${partTiles(cost, (id) => G.partIn(s, see, part, id), (id) => (low ? 0 : stock(s, id)), `data-act="carfix" data-v="${part}"`)}</div><button data-act="carfix" data-v="${part}" ${can ? '' : 'disabled'}>全部放入</button></div><p class="note">${d.trait}。移動速度 ×${d.speed}，後車廂 ${d.slots} 格。</p></div>`;
}
/** 車庫與載具的按鈕；built 為剛組好的車 */
export function carAct(s: SaveData, act: string, v: string, only?: string): { err?: string; msg: string; built?: CarKind; look?: boolean } | null {
  if (act === 'carsee') { if (G.isCar(v)) see = v; return { msg: '', look: true }; }
  if (act === 'carpart') { part = v as CarPart; return { msg: '', look: true }; }
  if (act === 'carfix') { const r = G.buildCar(s, see, v as CarPart, only); if (typeof r === 'string') return { err: r, msg: '' }; return { msg: r.done ? `${G.CARS[see].name}組裝完成！在戶外按 R 上車` : G.partDone(s, see, v as CarPart) ? `${G.CAR_PARTS[v as CarPart].name}完成了` : `放入${only ? item(only).name : '材料'} ×${r.n}`, built: r.done ? see : undefined }; }
  if (act === 'carkit') { const [k, x] = v.split(':') as [CarKind, Kit], err = G.addKit(s, k, x); return { err: err ?? undefined, msg: err ? '' : `裝上了${G.KITS[x].name}`, built: err ? undefined : k }; }
  if (act === 'cargas') { const r = G.refuel(s, v as CarKind); return typeof r === 'string' ? { err: r, msg: '' } : { msg: `加了 ${r.n} 桶汽油` }; }
  return null;
}

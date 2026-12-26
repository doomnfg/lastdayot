import * as THREE from 'three';
import { DOOR, FURN } from '../../shared/townmap.ts';
import type { Hall } from '../../shared/townmap.ts';
import { box, cyl, geo, ico } from './models.ts';
import type { Part, V3 } from './models.ts';

/** 萬寶閣：雜貨店第三次投資後的外觀、室內與匾額。佔地與雜貨店相同，碰撞不變 */
const RED = '#8f2a26', DEEP = '#5f1c1c', GOLD = '#e0b84a', TILE = '#2f5a58', CREAM = '#efe2c4', STONE = '#b8b0a2';
const at = (p: Part[], x: number, y: number, z: number): Part[] => p.map((q) => ({ ...q, at: [q.at[0] + x, q.at[1] + y, q.at[2] + z] as V3 }));
/** 一層層往上收的飛簷，四角翹起並掛金鈴 */
function eaves(w: number, d: number, y: number, h: number, w1: number, d1: number): Part[] {
  const n = 7, out: Part[] = [box(w + 0.1, 0.1, d + 0.1, [0, y - 0.06, 0], GOLD)];
  for (let i = 0; i < n; i++) { const t = (i / (n - 1)) ** 0.72; out.push(box(w + (w1 - w) * t, h / n + 0.05, d + (d1 - d) * t, [0, y + (i + 0.5) * (h / n), 0], i % 2 ? '#28504e' : TILE)); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) out.push(box(0.2, 0.16, 1.15, [x * (w / 2 + 0.12), y + 0.2, z * (d / 2 + 0.12)], TILE, [z * -0.5, (x * z * Math.PI) / 4, 0]), ico(0.13, [x * (w / 2 + 0.46), y + 0.5, z * (d / 2 + 0.46)], GOLD), cyl(0.05, 0.1, 0.16, [x * (w / 2 + 0.1), y - 0.24, z * (d / 2 + 0.1)], GOLD, 7));
  return out;
}
const lantern = (x: number, y: number, z: number, k = 1): Part[] => [cyl(0.02, 0.02, 0.2 * k, [x, y + 0.36 * k, z], '#3a2a20', 4), cyl(0.15 * k, 0.15 * k, 0.07 * k, [x, y + 0.25 * k, z], GOLD, 10), cyl(0.2 * k, 0.24 * k, 0.2 * k, [x, y + 0.12 * k, z], '#e0402f', 10), cyl(0.24 * k, 0.2 * k, 0.2 * k, [x, y - 0.08 * k, z], '#e0402f', 10), cyl(0.15 * k, 0.15 * k, 0.07 * k, [x, y - 0.21 * k, z], GOLD, 10), box(0.04 * k, 0.24 * k, 0.04 * k, [x, y - 0.36 * k, z], '#ffd76a')];
const lattice = (x: number, y: number, z: number, w: number, h: number): Part[] => [box(w + 0.16, h + 0.16, 0.08, [x, y, z], DEEP), box(w, h, 0.09, [x, y, z + 0.01], '#ffe2a0'), ...[-0.25, 0, 0.25].map((k) => box(0.05, h, 0.1, [x + k * w, y, z + 0.02], RED)), ...[-0.25, 0.25].map((k) => box(w, 0.05, 0.1, [x, y + k * h, z + 0.02], RED))];
const FLOWERS = ['#f08ab0', '#ffd23a', '#f4f0e0', '#e0605a', '#c98aff'];
const flowers = (x: number, y: number, z: number, k = 1): Part[] => [cyl(0.15 * k, 0.1 * k, 0.22 * k, [x, y + 0.11 * k, z], '#4f7fa8', 9), ico(0.17 * k, [x, y + 0.32 * k, z], '#4f8a45'), ...FLOWERS.map((c, i) => ico(0.075 * k, [x + Math.sin(i * 1.26) * 0.15 * k, y + (0.36 + (i % 2) * 0.09) * k, z + Math.cos(i * 1.26) * 0.15 * k], c))];

/** 匾額的位置（相對建築中心） */
export const SIGN_AT = { y: 3.02, w: 2.9, h: 0.86 };
export const wanShell = (h: Hall) => geo('wan:shell', () => {
  const w = h.w, d = h.d, z = d / 2, out: Part[] = [box(w + 0.7, 0.3, d + 0.7, [0, 0.15, 0], STONE), box(w, 3.1, d, [0, 1.65, 0], CREAM), box(w + 0.06, 0.7, d + 0.06, [0, 0.6, 0], DEEP)];
  // 一樓：紅木柱與花窗
  for (const x of [-4.8, -3.2, -1.62, 1.62, 3.2, 4.8]) out.push(cyl(0.17, 0.19, 3, [x, 1.7, z + 0.12], RED, 10), box(0.46, 0.18, 0.46, [x, 0.36, z + 0.12], STONE), box(0.4, 0.16, 0.4, [x, 3.08, z + 0.12], GOLD));
  for (const x of [-4, -2.4, 2.4, 4]) out.push(...lattice(x, 1.75, z + 0.04, 1.05, 1.35));
  for (const k of [-1, 1]) for (const c of [-2.4, 0, 2.4]) { out.push(box(0.1, 1.5, 1.24, [k * (w / 2 + 0.03), 1.75, c], DEEP), box(0.12, 1.34, 1.08, [k * (w / 2 + 0.03), 1.75, c], '#ffe2a0')); for (const q of [-0.27, 0, 0.27]) out.push(box(0.14, 1.34, 0.05, [k * (w / 2 + 0.03), 1.75, c + q], RED)); }
  for (const x of [-1, 1]) for (const c of [-1, 1]) out.push(cyl(0.2, 0.22, 3, [x * (w / 2 - 0.02), 1.7, c * (z - 0.02)], RED, 10));
  // 門：兩扇朱門與金釘
  out.push(box(DOOR - 0.3, 2.2, 0.1, [0, 1.3, z + 0.02], '#1c1210'), box(DOOR + 0.1, 0.22, 0.26, [0, 2.46, z + 0.08], GOLD));
  for (const k of [-1, 1]) { out.push(box(0.1, 2.1, 0.86, [k * (DOOR / 2 - 0.12), 1.28, z + 0.5], RED)); for (let i = 0; i < 6; i++) out.push(ico(0.055, [k * (DOOR / 2 - 0.18), 0.7 + Math.floor(i / 2) * 0.55, z + 0.3 + (i % 2) * 0.4], GOLD)); }
  out.push(box(DOOR + 0.8, 0.1, 1.3, [0, 0.05, z + 0.75], STONE), box(DOOR - 0.5, 0.05, 2.3, [0, 0.14, z + 1], '#a82a2a'), ...[-1, 1].map((k) => box(0.07, 0.055, 2.3, [k * 0.82, 0.145, z + 1], GOLD)));
  // 飛簷、二樓與屋頂
  out.push(...eaves(w + 1.7, d + 1.7, 3.55, 0.75, w - 1, d - 1));
  const w2 = w - 2, d2 = d - 2, z2 = d2 / 2; out.push(box(w2, 2.1, d2, [0, 5.1, 0], CREAM), box(w2 + 0.5, 0.12, d2 + 0.5, [0, 4.3, 0], DEEP));
  for (const k of [-1, 1]) { out.push(box(w2 + 0.5, 0.08, 0.08, [0, 4.82, k * (z2 + 0.22)], GOLD), box(0.08, 0.08, d2 + 0.5, [k * (w2 / 2 + 0.22), 4.82, 0], GOLD)); for (let i = 0; i <= 12; i++) out.push(box(0.06, 0.5, 0.06, [-w2 / 2 - 0.2 + (i * (w2 + 0.4)) / 12, 4.58, k * (z2 + 0.22)], RED)); }
  for (const x of [-4, -2, 0, 2, 4]) { if (Math.abs(x) < 4) out.push(...lattice(x, 5.35, z2 + 0.03, 1.2, 1)); for (const k of [-1, 1]) if (Math.abs(x) !== 2 && x) out.push(cyl(0.14, 0.14, 2.1, [x, 5.1, k * z2], RED, 9)); }
  for (const k of [-1, 1]) for (const c of [-1.4, 1.4]) out.push(box(0.1, 1.1, 1.3, [k * (w2 / 2 + 0.02), 5.35, c], DEEP), box(0.12, 0.95, 1.12, [k * (w2 / 2 + 0.02), 5.35, c], '#ffe2a0'), box(0.14, 0.95, 0.06, [k * (w2 / 2 + 0.02), 5.35, c], RED));
  out.push(...eaves(w2 + 1.9, d2 + 1.9, 6.2, 1.35, w2 - 2.2, 0.7), box(w2 - 2, 0.24, 0.42, [0, 7.66, 0], GOLD), ico(0.3, [0, 7.98, 0], GOLD), ...[-1, 1].flatMap((k) => [box(0.24, 0.6, 0.3, [k * (w2 / 2 - 1.1), 7.86, 0], GOLD, [0, 0, k * -0.35])]));
  // 匾額底板、燈籠與門前的花
  out.push(box(SIGN_AT.w + 0.2, SIGN_AT.h + 0.2, 0.16, [0, SIGN_AT.y, z + 0.42], GOLD), ...lantern(-1.62, 2.5, z + 0.62, 1.15), ...lantern(1.62, 2.5, z + 0.62, 1.15), ...lantern(-4.5, 2.7, z + 0.7), ...lantern(4.5, 2.7, z + 0.7));
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) out.push(...flowers(k * (2.1 + i * 0.75), 0.3, z + 0.42, 1.05));
  return out;
});

/** 匾額：黑底金字；畫布只建一次 */
let face: THREE.MeshBasicMaterial | null = null;
export function plaque(): THREE.Mesh {
  if (!face) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 152; const q = c.getContext('2d')!;
    q.fillStyle = '#1f1512'; q.fillRect(0, 0, 512, 152); q.strokeStyle = '#e0b84a'; q.lineWidth = 6; q.strokeRect(9, 9, 494, 134);
    q.fillStyle = '#ffd76a'; q.font = "700 112px 'DFKai-SB', 'BiauKai', 'KaiTi', 'Noto Serif TC', serif"; q.textAlign = 'center'; q.textBaseline = 'middle'; [...'萬寶閣'].forEach((t, i) => q.fillText(t, 256 + (i - 1) * 150, 80));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; face = new THREE.MeshBasicMaterial({ map: t });
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(SIGN_AT.w, SIGN_AT.h), face); m.position.set(0, SIGN_AT.y, 0.51); return m;
}

const PRIZE: ((x: number, y: number) => Part[])[] = [
  (x, y) => [cyl(0.05, 0.1, 0.14, [x, y + 0.07, 0], '#6fb0c8', 9), cyl(0.1, 0.05, 0.16, [x, y + 0.2, 0], '#8fd0e0', 9)], (x, y) => [ico(0.12, [x, y + 0.13, 0], '#4fc08a')], (x, y) => [box(0.2, 0.14, 0.16, [x, y + 0.07, 0], '#8a5a30'), box(0.21, 0.03, 0.17, [x, y + 0.09, 0], GOLD)],
  (x, y) => [cyl(0.09, 0.09, 0.03, [x, y + 0.14, 0], '#e0605a', 12, [Math.PI / 2, 0, 0]), box(0.12, 0.04, 0.08, [x, y + 0.02, 0], '#3a2a20')], (x, y) => [ico(0.1, [x, y + 0.12, 0], '#a878ff'), cyl(0.09, 0.11, 0.04, [x, y + 0.02, 0], GOLD, 9)],
];
/** 博古架：大小不一的格子，每格擺一件古玩 */
function curioRack(L: number): Part[] {
  const H = 2, out: Part[] = [box(L, H, 0.06, [0, H / 2, -0.18], '#3a1512'), box(L + 0.12, 0.1, 0.5, [0, H, 0], GOLD), ...[-1, 1].map((k) => box(0.09, H, 0.45, [k * (L / 2 - 0.045), H / 2, 0], RED)), box(L, 0.16, 0.45, [0, 0.08, 0], RED)];
  const n = Math.max(2, Math.round(L / 0.75)), w = L / n; for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * w, cut = i % 2 ? [0.7, 1.25] : [0.55, 1.05, 1.5]; if (i) out.push(box(0.07, H, 0.43, [x - w / 2, H / 2, 0], RED)); [0.16, ...cut].forEach((y, j) => { if (j) out.push(box(w, 0.06, 0.43, [x, y, 0], RED)); out.push(...at(PRIZE[(i * 3 + j * 2) % PRIZE.length](x, y + 0.03), 0, 0, 0.05)); }); }
  return out;
}
/** 玻璃展示櫃：木座、金框與發亮的展品 */
const glassCase = (i: number): Part[] => [box(0.9, 0.7, 0.9, [0, 0.35, 0], RED), box(0.94, 0.07, 0.94, [0, 0.72, 0], GOLD), box(0.78, 0.05, 0.78, [0, 0.77, 0], '#f4ead0'), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => box(0.04, 0.62, 0.04, [x * 0.41, 1.08, z * 0.41], GOLD))), box(0.88, 0.04, 0.88, [0, 1.4, 0], '#bfe4f0'), ...(i ? [cyl(0.02, 0.2, 0.26, [0, 0.98, 0], '#e0484f', 6, [Math.PI, 0, 0]), cyl(0.2, 0.13, 0.1, [0, 1.15, 0], '#ff7a7a', 6)] : [cyl(0.16, 0.2, 0.08, [0, 0.83, 0], '#3a2a20', 10), ico(0.17, [0, 1.03, 0], '#8fd8ff'), ico(0.07, [0.18, 0.86, 0.14], '#c98aff')])];
export const wanRoom = (h: Hall) => geo('wan:room', () => {
  const w = h.w - 0.2, d = h.d - 0.2, out: Part[] = [box(w, 0.06, d, [0, 0.03, 0], '#3a1f18')], n = Math.round(d / 0.5);
  for (let i = 0; i < n; i++) out.push(box(w, 0.05, d / n - 0.02, [0, 0.055, -d / 2 + ((i + 0.5) * d) / n], i % 2 ? '#6b3024' : '#74382a'));
  out.push(box(2.5, 0.03, d - 3.1, [0, 0.095, 1.45], GOLD), box(2.2, 0.035, d - 3.1, [0, 0.1, 1.45], '#a82a2a'), ...[-0.8, 0, 0.8, 1.6].map((k) => box(0.5, 0.04, 0.5, [0, 0.102, 1.2 + k * 1.05], '#c04a3a', [0, Math.PI / 4, 0])));
  let cases = 0;
  for (const q of FURN.store) {
    if (q.k === 'counter') out.push(...at([box(q.w, 0.95, q.d - 0.1, [0, 0.47, 0], RED), box(q.w + 0.12, 0.1, q.d + 0.06, [0, 0.98, 0], '#3a1512'), box(q.w, 0.06, 0.04, [0, 0.84, q.d / 2 - 0.03], GOLD), box(q.w, 0.06, 0.04, [0, 0.12, q.d / 2 - 0.03], GOLD), ...[-1.2, -0.4, 0.4, 1.2].map((x) => box(0.4, 0.4, 0.04, [x, 0.48, q.d / 2 - 0.03], GOLD, [0, 0, Math.PI / 4])), ...[-1.2, -0.4, 0.4, 1.2].map((x) => box(0.3, 0.3, 0.05, [x, 0.48, q.d / 2 - 0.028], DEEP, [0, 0, Math.PI / 4])), box(0.62, 0.05, 0.3, [-0.35, 1.06, 0.06], '#5a3420'), ...[0, 1, 2, 3, 4].flatMap((i) => [0, 1].map((j) => ico(0.035, [-0.55 + i * 0.1, 1.1, j * 0.1], j ? '#2a1a14' : GOLD))), ...flowers(1.45, 1.03, 0, 0.95), ...flowers(-1.45, 1.03, 0, 0.8)], q.x, 0, q.z));
    else if (q.k === 'shelf') out.push(...at(curioRack(Math.max(q.w, q.d)).map((p) => (q.w > q.d ? p : { ...p, at: [p.at[2], p.at[1], -p.at[0]] as V3, rot: [p.rot?.[0] ?? 0, (p.rot?.[1] ?? 0) + Math.PI / 2, p.rot?.[2] ?? 0] as V3 })), q.x, 0, q.z));
    else out.push(...at(glassCase(cases++), q.x, 0, q.z));
  }
  return out;
});
/** 室內剖面的矮牆換成紅木 */
export const WAN_WALL = { wall: '#6b2a24', top: GOLD };

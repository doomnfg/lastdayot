import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BuildType } from '../../shared/recipes.ts';
import type { BoxType, EnemyType, NodeType } from '../../shared/zones.ts';
import { isShop } from '../../shared/village.ts';
import type { ShopId } from '../../shared/village.ts';
import type { Decor } from '../../shared/worldgen.ts';

type V3 = [number, number, number];
type Part = { g: THREE.BufferGeometry; at: V3; c: string; rot?: V3 };
const box = (w: number, h: number, d: number, at: V3, c: string, rot?: V3): Part => ({ g: new THREE.BoxGeometry(w, h, d), at, c, rot });
const cyl = (r1: number, r2: number, h: number, at: V3, c: string, seg = 7, rot?: V3): Part => ({ g: new THREE.CylinderGeometry(r1, r2, h, seg), at, c, rot });
const ico = (r: number, at: V3, c: string, squash = 1, rot?: V3): Part => ({ g: new THREE.IcosahedronGeometry(r, 0).scale(1, squash, 1), at, c, rot });

/** 將多個零件合併成帶頂點色的單一幾何，減少 draw call */
function merge(parts: Part[]): THREE.BufferGeometry {
  const list = parts.map((p) => {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0]))).setPosition(...p.at);
    g.applyMatrix4(m);
    const c = new THREE.Color(p.c), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = 0.94 + ((Math.floor(i / 3) * 7919) % 13) / 100; // 每個面略有明暗
      col.set([c.r * v, c.g * v, c.b * v], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    return g;
  });
  const out = mergeGeometries(list);
  out.computeVertexNormals();
  return out;
}
const cache = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, make: () => Part[]) => {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = merge(make())));
  return g;
};
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
export function mesh(g: THREE.BufferGeometry, mat: THREE.Material = MAT) {
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
}

const NODE_PARTS: Record<NodeType, () => Part[]> = {
  tree: () => [cyl(0.16, 0.28, 1.4, [0, 0.7, 0], '#6b4a2f'), cyl(0, 1.35, 1.7, [0, 2, 0], '#2f5530', 8), cyl(0, 1.1, 1.5, [0, 2.9, 0], '#3a6638', 8), cyl(0, 0.75, 1.3, [0, 3.7, 0], '#467542', 8)],
  rock: () => [ico(0.95, [0, 0.45, 0], '#85857f', 0.8), ico(0.5, [0.65, 0.25, 0.35], '#74746f', 0.8, [0.4, 1, 0])],
  iron: () => [ico(0.95, [0, 0.5, 0], '#6e645c', 0.85), ico(0.28, [0.5, 0.85, 0.35], '#d07a3a'), ico(0.24, [-0.4, 0.95, 0.4], '#e08a42'), ico(0.26, [0.05, 1.12, -0.2], '#c26a30'), ico(0.22, [-0.7, 0.45, 0.4], '#d07a3a')],
  bush: () => [ico(0.55, [0, 0.4, 0], '#3f7038'), ico(0.4, [0.4, 0.32, 0.2], '#4b8042'), ico(0.4, [-0.35, 0.3, -0.2], '#376432'), ...([[0.2, 0.75, 0.35], [-0.2, 0.65, 0.4], [0.5, 0.55, 0.45], [-0.45, 0.5, 0.1], [0.1, 0.9, 0]] as V3[]).map((p) => ico(0.09, p, '#5561c9'))],
  grass: () => Array.from({ length: 7 }, (_, i) => cyl(0, 0.07, 0.7 + (i % 3) * 0.18, [Math.cos(i * 2.4) * 0.22, 0.38, Math.sin(i * 2.4) * 0.22], i % 2 ? '#c0b45c' : '#a9a850', 3, [Math.sin(i) * 0.3, 0, Math.cos(i) * 0.3])),
  branch: () => [cyl(0.05, 0.07, 1, [0, 0.08, 0], '#8a6540', 5, [0, 0, Math.PI / 2]), cyl(0.03, 0.05, 0.5, [0.2, 0.1, 0.16], '#7a5836', 5, [0, 0.8, Math.PI / 2])],
  mushroom: () => [cyl(0.05, 0.08, 0.3, [0, 0.15, 0], '#d8e8e0', 6), cyl(0.05, 0.24, 0.16, [0, 0.36, 0], '#4fe0c8', 8), cyl(0.04, 0.06, 0.2, [0.25, 0.1, 0.1], '#d8e8e0', 6), cyl(0.04, 0.17, 0.12, [0.25, 0.25, 0.1], '#69f0d8', 8), cyl(0.03, 0.05, 0.14, [-0.18, 0.07, 0.2], '#d8e8e0', 6), cyl(0.03, 0.13, 0.1, [-0.18, 0.18, 0.2], '#3cc8b4', 8)],
  pebble: () => [ico(0.2, [0, 0.1, 0], '#a5a59d', 0.7), ico(0.14, [0.26, 0.07, 0.1], '#8f8f88', 0.7), ico(0.12, [-0.12, 0.06, 0.24], '#b2b2aa', 0.7)],
};
export const nodeGeo = (t: NodeType) => geo(`n:${t}`, NODE_PARTS[t]);

const bedFrame = (): Part[] => [box(1.05, 0.1, 2.05, [0, 0.45, 0], '#9aa4a8'), box(0.98, 0.16, 1.95, [0, 0.57, 0], '#eef1ee'), box(1.05, 0.6, 0.06, [0, 0.65, -1.02], '#b8c2c6'), box(1.05, 0.35, 0.06, [0, 0.55, 1.02], '#b8c2c6'), box(0.6, 0.1, 0.35, [0, 0.69, -0.75], '#ffffff'), ...([[-0.45, -0.9], [0.45, -0.9], [-0.45, 0.9], [0.45, 0.9]] as [number, number][]).map(([x, z]) => cyl(0.05, 0.05, 0.42, [x, 0.21, z], '#6d767a', 6))];
const BOX_PARTS: Record<BoxType, () => Part[]> = {
  stash: () => [box(1.2, 0.6, 0.8, [0, 0.3, 0], '#6b4a2a'), box(1.26, 0.16, 0.86, [0, 0.66, 0], '#825c36'), box(0.1, 0.8, 0.9, [-0.4, 0.4, 0], '#e07a2e'), box(0.1, 0.8, 0.9, [0.4, 0.4, 0], '#e07a2e'), box(0.5, 0.3, 0.5, [0.75, 0.12, 0.5], '#7a6a48', [0, 0.5, 0])],
  crate: () => [box(1.1, 0.75, 0.9, [0, 0.38, 0], '#9a6d3c'), box(1.16, 0.1, 0.96, [0, 0.15, 0], '#6d4b28'), box(1.16, 0.1, 0.96, [0, 0.7, 0], '#6d4b28')],
  cabinet: () => [box(1.1, 1.5, 0.6, [0, 0.75, 0], '#5d7480'), box(0.5, 1.3, 0.04, [-0.26, 0.76, 0.31], '#6f8994'), box(0.5, 1.3, 0.04, [0.26, 0.76, 0.31], '#6f8994')],
  car: () => [box(1.8, 0.6, 3.9, [0, 0.62, 0], '#8c4b38'), box(1.55, 0.6, 1.9, [0, 1.2, -0.15], '#7b3f2f'), box(1.58, 0.4, 1.6, [0, 1.22, -0.15], '#2c3438'), ...([[-0.9, 1.25], [0.9, 1.25], [-0.9, -1.25], [0.9, -1.25]] as [number, number][]).map(([x, z]) => cyl(0.36, 0.36, 0.25, [x, 0.36, z], '#1f1f1f', 10, [0, 0, Math.PI / 2])), box(1.4, 0.15, 0.05, [0, 0.7, 1.97], '#d8d2b0')],
  medcab: () => [box(1.1, 1.5, 0.5, [0, 0.75, 0], '#dfe6e4'), box(0.5, 1.3, 0.04, [-0.26, 0.76, 0.26], '#f3f6f5'), box(0.5, 1.3, 0.04, [0.26, 0.76, 0.26], '#f3f6f5'), box(0.36, 0.11, 0.05, [0, 1.1, 0.28], '#d23c36'), box(0.11, 0.36, 0.05, [0, 1.1, 0.29], '#d23c36')],
  sickbed: () => [...bedFrame(), box(0.94, 0.12, 1.25, [0, 0.68, 0.32], '#7fb0ae')],
  skillchest: () => [box(1.3, 0.6, 0.85, [0, 0.32, 0], '#4a3478'), box(1.36, 0.24, 0.91, [0, 0.73, 0], '#6a4aa8'), box(0.12, 0.9, 0.95, [-0.45, 0.44, 0], '#e0b84a'), box(0.12, 0.9, 0.95, [0.45, 0.44, 0], '#e0b84a'), box(0.26, 0.28, 0.08, [0, 0.62, 0.46], '#ffe07a')],
  military: () => [box(1.4, 0.65, 0.8, [0, 0.33, 0], '#4d5b34'), box(1.44, 0.12, 0.84, [0, 0.62, 0], '#3c4828'), box(0.3, 0.2, 0.04, [0, 0.42, 0.42], '#d9c14a')],
};
/** 四面薄板加深色內底，看起來是掀開的空箱 */
const hollow = (w: number, h: number, d: number, c: string): Part[] => [
  box(w, h, 0.08, [0, h / 2, d / 2 - 0.04], c), box(w, h, 0.08, [0, h / 2, 0.04 - d / 2], c),
  box(0.08, h, d, [w / 2 - 0.04, h / 2, 0], c), box(0.08, h, d, [0.04 - w / 2, h / 2, 0], c), box(w - 0.1, 0.06, d - 0.1, [0, 0.12, 0], '#1d1712'),
];
/** 開過的容器：掀蓋、開門或打開引擎蓋 */
const OPEN_PARTS: Record<BoxType, () => Part[]> = {
  stash: () => [...hollow(1.2, 0.58, 0.8, '#6b4a2a'), box(1.26, 0.1, 0.86, [0, 0.9, -0.52], '#825c36', [-1.75, 0, 0]), box(0.1, 0.6, 0.84, [-0.4, 0.31, 0], '#e07a2e')],
  crate: () => [...hollow(1.1, 0.7, 0.9, '#8a6236'), box(1.18, 0.1, 0.98, [0, 0.15, 0], '#5f4223'), box(1.16, 0.08, 0.96, [0.15, 0.42, 0.78], '#a87a45', [1.05, 0.15, 0])],
  cabinet: () => [box(1.1, 1.5, 0.08, [0, 0.75, -0.26], '#4c616c'), box(0.06, 1.5, 0.6, [-0.52, 0.75, 0], '#5d7480'), box(0.06, 1.5, 0.6, [0.52, 0.75, 0], '#5d7480'), box(1.1, 0.06, 0.6, [0, 0.03, 0], '#5d7480'), box(1.1, 0.06, 0.6, [0, 1.47, 0], '#5d7480'),
    box(0.98, 1.38, 0.03, [0, 0.75, -0.2], '#1b2226'), box(0.98, 0.05, 0.46, [0, 0.75, 0], '#435660'), box(0.04, 1.3, 0.5, [-0.62, 0.76, 0.52], '#7f9aa6', [0, -0.4, 0]), box(0.04, 1.3, 0.5, [0.62, 0.76, 0.52], '#7f9aa6', [0, 0.4, 0])],
  car: () => [...BOX_PARTS.car(), box(1.5, 0.04, 0.95, [0, 0.94, 1.4], '#17181a'), box(0.7, 0.14, 0.5, [0, 0.98, 1.4], '#4a4d50'), box(1.6, 0.07, 1.05, [0, 1.4, 1.1], '#a05a45', [-1.05, 0, 0]), box(0.07, 0.62, 1, [1.25, 0.85, 0.25], '#a05a45', [0, 0.75, 0])],
  medcab: () => [box(1.1, 1.5, 0.08, [0, 0.75, -0.21], '#c4cdca'), box(0.06, 1.5, 0.5, [-0.52, 0.75, 0], '#dfe6e4'), box(0.06, 1.5, 0.5, [0.52, 0.75, 0], '#dfe6e4'), box(1.1, 0.06, 0.5, [0, 0.03, 0], '#dfe6e4'), box(1.1, 0.06, 0.5, [0, 1.47, 0], '#dfe6e4'), box(0.98, 1.38, 0.03, [0, 0.75, -0.15], '#39474a'), box(0.98, 0.05, 0.38, [0, 0.75, 0], '#b4bfbc'), box(0.04, 1.3, 0.5, [-0.62, 0.76, 0.46], '#f3f6f5', [0, -0.4, 0]), box(0.04, 1.3, 0.5, [0.62, 0.76, 0.46], '#f3f6f5', [0, 0.4, 0])],
  sickbed: () => [...bedFrame(), box(0.5, 0.2, 0.6, [0.35, 0.68, 0.75], '#7fb0ae', [0.2, 0.5, 0.3]), box(0.7, 0.08, 0.5, [0.5, 0.1, 0.6], '#6a9c9a', [0, 0.4, 0])],
  skillchest: () => [...hollow(1.3, 0.58, 0.85, '#4a3478'), box(1.36, 0.1, 0.91, [0, 0.95, -0.52], '#6a4aa8', [-1.75, 0, 0]), box(0.12, 0.6, 0.9, [-0.45, 0.31, 0], '#e0b84a'), box(0.12, 0.6, 0.9, [0.45, 0.31, 0], '#e0b84a')],
  military: () => [...hollow(1.4, 0.58, 0.8, '#4d5b34'), box(1.44, 0.1, 0.84, [0, 0.92, -0.52], '#65774a', [-1.75, 0, 0]), box(0.3, 0.2, 0.04, [0, 0.36, 0.42], '#d9c14a')],
};
export const boxGeo = (t: BoxType, opened = false) => geo(`b:${t}:${opened}`, opened ? OPEN_PARTS[t] : BOX_PARTS[t]);

/** 地板與家具以格子中心為原點；牆門由原點沿 +x 延伸 2 單位 */
/** 升級後的儲物箱加上金屬包邊：第一次為鐵、第二次為金 */
function storageTrim(t: BuildType, lv: number): Part[] {
  const c = lv > 1 ? '#d8a93a' : '#9aa3aa';
  if (!lv) return [];
  if (t === 'chest') return [-0.5, 0.5].map((x) => box(0.14, 0.86, 0.96, [x, 0.42, 0], c));
  if (t === 'cabinet') return [0.25, 1.4].map((y) => box(1.68, 0.12, 0.72, [0, y, 0], c));
  return [];
}
function buildParts(t: BuildType, tier: number): Part[] {
  const a = tier ? '#8e8e8a' : '#a27847', b = tier ? '#75757a' : '#7d5a33';
  switch (t) {
    case 'floor': return tier
      ? [box(1.98, 0.1, 1.98, [0, 0.04, 0], '#85858a'), box(0.94, 0.02, 0.94, [-0.49, 0.1, -0.49], '#9a9a9c'), box(0.94, 0.02, 0.94, [0.49, 0.1, 0.49], '#9a9a9c')]
      : [0, 1, 2, 3].map((i) => box(1.98, 0.1, 0.47, [0, 0.04, -0.74 + i * 0.495], i % 2 ? '#966f42' : '#a67d4c'));
    case 'wall': return tier
      ? [box(2.1, 1.75, 0.26, [1, 0.87, 0], a), box(2.16, 0.14, 0.34, [1, 1.75, 0], b), box(0.7, 0.35, 0.3, [0.5, 0.5, 0], '#a2a29d'), box(0.6, 0.35, 0.3, [1.4, 1.1, 0], '#a2a29d')]
      : [...[0, 1, 2, 3, 4].map((i) => cyl(0.18, 0.2, 1.7 + (i % 2) * 0.12, [0.2 + i * 0.4, 0.87, 0], i % 2 ? a : '#93693c', 6)), box(2, 0.12, 0.44, [1, 1.25, 0], b)];
    case 'door': return [box(1.8, 1.6, 0.14, [0.95, 0.82, 0], tier ? '#6b7780' : '#b58a55'), box(1.8, 0.12, 0.2, [0.95, 0.4, 0], b), box(1.8, 0.12, 0.2, [0.95, 1.25, 0], b), ico(0.08, [1.62, 0.85, 0.14], '#e0c060')];
    case 'workbench': return [box(1.7, 0.14, 0.95, [0, 0.85, 0], '#a87b48'), ...([[-0.7, -0.35], [0.7, -0.35], [-0.7, 0.35], [0.7, 0.35]] as [number, number][]).map(([x, z]) => box(0.12, 0.8, 0.12, [x, 0.4, z], '#6d4b28')), box(0.45, 0.1, 0.15, [-0.3, 0.97, 0.1], '#777', [0, 0.5, 0]), box(0.3, 0.2, 0.3, [0.5, 1, -0.15], '#5d6a70')];
    case 'campfire': return [...Array.from({ length: 8 }, (_, i) => ico(0.17, [Math.cos(i * 0.785) * 0.55, 0.1, Math.sin(i * 0.785) * 0.55], '#7c7c78')), cyl(0.07, 0.07, 0.8, [0, 0.16, 0], '#5a3b22', 5, [0, 0.5, 1.45]), cyl(0.07, 0.07, 0.8, [0, 0.2, 0], '#4a301c', 5, [0, 2, 1.45]), cyl(0, 0.24, 0.7, [0, 0.5, 0], '#ff9a2e', 5), cyl(0, 0.13, 0.5, [0.05, 0.45, 0.08], '#ffe07a', 5)];
    case 'chest': return [box(1.3, 0.6, 0.85, [0, 0.32, 0], '#8a5f33'), box(1.36, 0.22, 0.91, [0, 0.72, 0], '#a3743f'), box(0.18, 0.24, 0.06, [0, 0.6, 0.47], '#d8b84e')];
    case 'furnace': return [box(1.35, 1.1, 1.2, [0, 0.55, 0], '#767370'), box(0.65, 0.45, 0.06, [0, 0.42, 0.6], '#ff7a28'), box(0.95, 0.35, 0.95, [0, 1.25, 0], '#63605d'), cyl(0.2, 0.25, 0.8, [0, 1.7, -0.2], '#55524f', 7)];
    case 'rain': return [cyl(0.5, 0.44, 0.9, [0, 0.45, 0], '#6a5a45', 10), cyl(0.44, 0.44, 0.04, [0, 0.9, 0], '#4a90b8', 10), ...[0, 1, 2, 3].map((i) => cyl(0.04, 0.04, 1.6, [Math.cos(i * 1.57 + 0.78) * 0.85, 0.8, Math.sin(i * 1.57 + 0.78) * 0.85], '#8a6540', 5)), cyl(1, 0.25, 0.35, [0, 1.5, 0], '#c4bb9d', 4, [0, 0, 0])];
    case 'garden': return [box(1.8, 0.24, 1.8, [0, 0.12, 0], '#7d5a33'), box(1.6, 0.06, 1.6, [0, 0.25, 0], '#4a3424')];
    case 'bed': return [box(1.05, 0.3, 1.8, [0, 0.2, 0], '#7d5a33'), box(0.98, 0.18, 1.7, [0, 0.42, 0], '#cfc6b0'), box(1.02, 0.2, 1.05, [0, 0.45, 0.32], '#567087'), box(0.7, 0.14, 0.35, [0, 0.57, -0.62], '#e8e2d2')];
    case 'kitchen': return [box(1.85, 0.8, 0.85, [0, 0.4, 0], '#8f8a80'), box(1.92, 0.09, 0.92, [0, 0.84, 0], '#c9b58c'), box(0.6, 0.42, 0.04, [-0.55, 0.42, 0.44], '#ff8a34'), box(0.7, 0.05, 0.6, [-0.55, 0.9, 0], '#33322f'), cyl(0.24, 0.2, 0.24, [-0.55, 1.04, 0], '#5b6064', 9), cyl(0.2, 0.2, 0.03, [-0.55, 1.17, 0], '#c9803c', 9), box(0.5, 0.05, 0.4, [0.25, 0.91, 0.05], '#93693c'), box(0.3, 0.04, 0.05, [0.25, 0.95, 0.05], '#c8ccd0', [0, 0.5, 0]), box(0.04, 0.5, 0.05, [0.35, 0.4, 0.44], '#6f6a60'), box(1.85, 0.75, 0.08, [0, 1.25, -0.4], '#a27847'), box(1.6, 0.06, 0.24, [0, 1.4, -0.28], '#7d5a33'), cyl(0.09, 0.09, 0.2, [0.3, 1.53, -0.28], '#b8443a', 7), cyl(0.09, 0.09, 0.2, [0.6, 1.53, -0.28], '#5f8f4e', 7)];
    case 'cabinet': return [box(1.6, 1.6, 0.6, [0, 0.8, 0], '#8a5f33'), box(0.74, 1.4, 0.05, [-0.39, 0.82, 0.31], '#a87b48'), box(0.74, 1.4, 0.05, [0.39, 0.82, 0.31], '#a87b48'), box(0.05, 0.2, 0.06, [-0.08, 0.85, 0.35], '#d8b84e'), box(0.05, 0.2, 0.06, [0.08, 0.85, 0.35], '#d8b84e'), box(1.7, 0.08, 0.68, [0, 1.62, 0], '#6d4b28')];
    case 'turret': return [cyl(0.5, 0.62, 0.2, [0, 0.1, 0], '#4a5157', 8), cyl(0.16, 0.22, 0.75, [0, 0.55, 0], '#6d757c', 8), box(0.36, 0.3, 0.3, [0.42, 0.32, 0], '#6b7a4a')];
    case 'robot': return [cyl(0.55, 0.62, 0.16, [0, 0.08, 0], '#4d5a60', 10), cyl(0.4, 0.4, 0.04, [0, 0.18, 0], '#6fd0a0', 10), box(0.5, 0.6, 0.34, [0, 0.3, -0.52], '#d8dcd6'), box(0.3, 0.16, 0.04, [0, 0.42, -0.33], '#6fe08a'), cyl(0.025, 0.025, 0.7, [0.2, 0.9, -0.52], '#8c9498', 5), ico(0.06, [0.2, 1.27, -0.52], '#ff6a4a')];
    case 'table': return [box(1.6, 0.1, 1.1, [0, 0.72, 0], '#a87b48'), ...([[-0.68, -0.42], [0.68, -0.42], [-0.68, 0.42], [0.68, 0.42]] as [number, number][]).map(([x, z]) => box(0.11, 0.7, 0.11, [x, 0.35, z], '#6d4b28')), cyl(0.2, 0.14, 0.07, [-0.35, 0.8, 0.1], '#e8e2d2', 9), cyl(0.07, 0.07, 0.16, [0.25, 0.85, -0.15], '#4f9fc9', 7)];
    case 'chair': return [box(0.6, 0.08, 0.58, [0, 0.45, 0], '#a87b48'), box(0.6, 0.65, 0.08, [0, 0.8, -0.26], '#93693c'), ...([[-0.24, -0.23], [0.24, -0.23], [-0.24, 0.23], [0.24, 0.23]] as [number, number][]).map(([x, z]) => box(0.08, 0.45, 0.08, [x, 0.22, z], '#6d4b28'))];
    case 'lamp': return [cyl(0.22, 0.26, 0.08, [0, 0.04, 0], '#4a3a2a', 8), cyl(0.035, 0.035, 1.4, [0, 0.72, 0], '#6d4b28', 5), cyl(0.17, 0.27, 0.36, [0, 1.5, 0], '#ffd98a', 8)];
    case 'rug': return [box(1.8, 0.03, 1.8, [0, 0.11, 0], '#8c3b32'), box(1.5, 0.03, 1.5, [0, 0.12, 0], '#c9a25c'), box(1.3, 0.03, 1.3, [0, 0.13, 0], '#9c463a')];
    case 'spikes': return [box(1.7, 0.08, 1.7, [0, 0.04, 0], '#6d4b28'), ...Array.from({ length: 9 }, (_, i) => cyl(0, 0.1, 0.55, [(i % 3 - 1) * 0.55, 0.33, (Math.floor(i / 3) - 1) * 0.55], '#c4a878', 5))];
  }
}
export const buildGeo = (t: BuildType, tier = 0, lv = 0) => geo(`d:${t}:${tier}:${lv}`, () => [...buildParts(t, tier), ...storageTrim(t, lv)]);
export const cropGeo = (ripe: boolean) => geo(`crop:${ripe}`, () => Array.from({ length: 9 }, (_, i) => {
  const at: V3 = [(i % 3 - 1) * 0.5, ripe ? 0.5 : 0.35, (Math.floor(i / 3) - 1) * 0.5];
  return cyl(0.12, 0.02, ripe ? 0.5 : 0.2, at, ripe ? '#58a03e' : '#7cba5a', 5);
}));
export const bagGeo = (corpse: boolean) => geo(`bag:${corpse}`, () => corpse
  ? [ico(0.4, [0, 0.3, 0], '#b7603c', 0.8), box(0.5, 0.16, 0.2, [0, 0.55, 0], '#8c4426'), cyl(0.03, 0.03, 1.6, [0.45, 0.8, 0], '#ddd', 5), box(0.5, 0.3, 0.03, [0.7, 1.4, 0], '#ffcf4a')]
  : [ico(0.3, [0, 0.22, 0], '#b3935c', 0.8), cyl(0.1, 0.05, 0.16, [0, 0.48, 0], '#8c6f40', 6)]);
/** 砲塔的旋轉機槍頭，朝 +z */
export const turretGeo = () => geo('turret', () => [box(0.46, 0.34, 0.6, [0, 0, 0], '#6b7a4a'), box(0.5, 0.1, 0.3, [0, 0.2, -0.05], '#4a5157'), ...[-0.1, 0.1].map((x) => cyl(0.045, 0.045, 0.7, [x, 0, 0.6], '#2f353a', 6, [Math.PI / 2, 0, 0])), box(0.08, 0.08, 0.03, [0, 0.12, 0.31], '#ff5a46')]);
export const bobGeo = () => geo('bob', () => [cyl(0.2, 0.2, 0.12, [0, 0.06, 0], '#e8432f', 8), cyl(0.07, 0.07, 0.3, [0, 0.2, 0], '#f4f0e0', 6)]);
/** 防衛戰的塔：head 為會旋轉的上半部，朝 +z */
export const tdTowerGeo = (t: 'bolt' | 'gun' | 'mortar' | 'glue', lv: number, head: boolean) => geo(`td:${t}:${lv}:${head}`, () => {
  const trim = ['#8a8f93', '#8a8f93', '#7ec8e8', '#ffcf4a'][lv], y = 1.35;
  if (!head) return [cyl(0.72, 0.85, 0.3, [0, 0.15, 0], '#6a6f70', 8), cyl(0.42, 0.6, 0.9, [0, 0.7, 0], t === 'bolt' ? '#8a5f33' : '#565e55', 8), cyl(0.56, 0.56, 0.12, [0, 1.15, 0], trim, 8)];
  const barrel = (x: number, r: number, l: number, c = '#2f353a') => cyl(r, r, l, [x, y, l / 2 + 0.1], c, 7, [Math.PI / 2, 0, 0]);
  if (t === 'bolt') return [box(0.24, 0.2, 1, [0, y, 0.1], '#a3743f'), box(1.3, 0.1, 0.12, [0, y + 0.05, 0.4], '#6d4b28'), box(0.06, 0.06, 0.9, [0, y + 0.14, 0.3], trim)];
  if (t === 'gun') return [box(0.6, 0.42, 0.6, [0, y, -0.05], '#6b7a4a'), ...(lv > 2 ? [-0.18, 0, 0.18] : lv > 1 ? [-0.13, 0.13] : [0]).map((x) => barrel(x, 0.07, 0.85)), box(0.3, 0.12, 0.3, [0, y + 0.26, -0.1], trim)];
  if (t === 'mortar') return [box(0.8, 0.3, 0.7, [0, y - 0.05, 0], '#4f5557'), cyl(0.24 + lv * 0.03, 0.2, 0.95, [0, y + 0.35, 0.2], '#33393c', 9, [0.6, 0, 0]), box(0.84, 0.1, 0.2, [0, y + 0.1, -0.25], trim)];
  return [cyl(0.42, 0.42, 0.55, [0, y + 0.1, 0], '#d8cf3c', 9), cyl(0.3, 0.42, 0.15, [0, y + 0.45, 0], trim, 9), barrel(0, 0.11, 0.65, '#7a7a30')];
});
export const tdBaseGeo = () => geo('td:base', () => [box(1.9, 1.1, 1.9, [0, 0.55, 0], '#8d948f'), box(2.05, 0.18, 2.05, [0, 1.16, 0], '#5f6d74'), box(0.9, 0.7, 0.9, [0, 1.55, 0], '#a7aea8'), cyl(0.04, 0.04, 1.5, [0.5, 2.3, -0.5], '#d8d8d0', 5), box(0.7, 0.4, 0.04, [0.87, 2.8, -0.5], '#4fb06a'), box(0.7, 0.75, 0.05, [0, 0.4, 0.96], '#4a3f34')]);
export const droneGeo = () => geo('drone', () => [box(0.46, 0.2, 0.5, [0, 0, 0], '#e8ece6'), box(0.3, 0.1, 0.04, [0, 0, 0.26], '#2c3a40'), box(0.07, 0.05, 0.03, [-0.07, 0, 0.29], '#6fe0ff'), box(0.07, 0.05, 0.03, [0.07, 0, 0.29], '#6fe0ff'), box(0.22, 0.14, 0.22, [0, -0.16, 0], '#6fae5a'),
  ...([[-0.38, -0.3], [0.38, -0.3], [-0.38, 0.3], [0.38, 0.3]] as [number, number][]).flatMap(([x, z]) => [box(0.3, 0.04, 0.05, [x * 0.65, 0.05, z * 0.8], '#8c9498', [0, x * z > 0 ? -0.6 : 0.6, 0]), cyl(0.2, 0.2, 0.02, [x, 0.12, z], '#a8c4cc', 10)])]);
export const slotGeo = (i: number) => geo(`slot:${i}`, () => { const c = ['#b8443a', '#d0a030', '#6a4aa8'][i]; return [box(0.9, 1.5, 0.7, [0, 0.75, 0], c), box(0.96, 0.24, 0.76, [0, 1.6, 0], '#ffe07a'), box(0.7, 0.36, 0.05, [0, 1.12, 0.35], '#f4f0e0'), box(0.02, 0.36, 0.06, [-0.12, 1.12, 0.36], '#333'), box(0.02, 0.36, 0.06, [0.12, 1.12, 0.36], '#333'), box(0.75, 0.08, 0.3, [0, 0.8, 0.42], '#ddd8c8'), box(0.4, 0.14, 0.06, [0, 0.4, 0.36], '#222'), cyl(0.03, 0.03, 0.5, [0.52, 1.1, 0], '#ccc', 5), ico(0.09, [0.52, 1.38, 0], '#ff4a38')]; });
const VILLAGE_DECOR: Partial<Record<Decor['t'], () => Part[]>> = {
  well: () => [cyl(1.1, 1.2, 0.8, [0, 0.4, 0], '#8c8c86', 10), cyl(0.88, 0.88, 0.06, [0, 0.8, 0], '#2f5a70', 10), box(0.14, 1.9, 0.14, [-1, 1.2, 0], '#6b4a2f'), box(0.14, 1.9, 0.14, [1, 1.2, 0], '#6b4a2f'), box(2.5, 0.1, 1, [0, 2.3, 0.4], '#8f4a35', [0.5, 0, 0]), box(2.5, 0.1, 1, [0, 2.3, -0.4], '#8f4a35', [-0.5, 0, 0]), cyl(0.07, 0.07, 2, [0, 1.75, 0], '#7a5a38', 6, [0, 0, Math.PI / 2])],
  barrel: () => [cyl(0.4, 0.36, 0.95, [0, 0.48, 0], '#8a6236', 9), cyl(0.42, 0.42, 0.08, [0, 0.25, 0], '#4a4d50', 9), cyl(0.42, 0.42, 0.08, [0, 0.72, 0], '#4a4d50', 9)],
  cart: () => [box(2, 0.12, 1.2, [0, 0.7, 0], '#8a6236'), box(2, 0.4, 0.08, [0, 0.9, 0.58], '#9a6d3c'), box(2, 0.4, 0.08, [0, 0.9, -0.58], '#9a6d3c'), box(1.3, 0.08, 0.1, [1.5, 0.62, 0], '#6d4b28'), ...[0.68, -0.68].map((z) => cyl(0.5, 0.5, 0.1, [-0.2, 0.5, z], '#5f4223', 10, [Math.PI / 2, 0, 0])), ico(0.38, [-0.4, 1, 0], '#c9a24a', 0.8), ico(0.34, [0.3, 0.98, 0.1], '#b8923e', 0.8)],
};
const ROOF: Record<ShopId, [string, string]> = { chief: ['#8f4a35', '#d9cba6'], store: ['#4f7a45', '#cdb98e'], smith: ['#4d5258', '#a89a86'], clinic: ['#b8554c', '#e4e2d8'], tavern: ['#6a4a78', '#c9a878'] };
/** 門上方的招牌圖案 */
const SIGN: Record<ShopId, Part[]> = {
  chief: [cyl(0.03, 0.03, 1.5, [0, 0.9, 0], '#d8d8d0', 5), box(0.8, 0.45, 0.04, [0.42, 1.4, 0], '#e0b84a')],
  store: [box(0.4, 0.4, 0.1, [-0.25, 0.05, 0.1], '#9a6d3c'), box(0.3, 0.3, 0.1, [0.25, 0, 0.1], '#c9803c')],
  smith: [box(0.7, 0.16, 0.12, [0, 0.12, 0.1], '#2f353a'), box(0.3, 0.22, 0.12, [0, -0.06, 0.1], '#2f353a')],
  clinic: [box(0.5, 0.15, 0.1, [0, 0, 0.1], '#d23c36'), box(0.15, 0.5, 0.1, [0, 0, 0.11], '#d23c36')],
  tavern: [box(0.32, 0.38, 0.12, [-0.05, 0, 0.1], '#e0a83a'), box(0.36, 0.12, 0.14, [-0.05, 0.22, 0.1], '#f4f0e0'), box(0.08, 0.26, 0.08, [0.18, 0, 0.1], '#b8842a')],
};
export const houseGeo = (id: ShopId, w: number, d: number, lv = 0) => geo(`house:${id}:${lv}`, () => {
  const [roof, wall] = ROOF[id], a = Math.atan2(1.2, d / 2 + 0.4), len = Math.hypot(1.2, d / 2 + 0.4), z = d / 2;
  const glass = (x: number) => [box(1.05, 0.85, 0.05, [x, 1.25, z + 0.02], '#5f4a34'), box(0.85, 0.65, 0.06, [x, 1.25, z + 0.03], '#ffdf8a')];
  return [box(w, 2.1, d, [0, 1.05, 0], wall), box(w + 0.1, 0.35, d + 0.1, [0, 0.18, 0], '#7d776b'), ...[-1, 1].map((k) => box(0.2, 2.1, 0.2, [k * (w / 2 - 0.05), 1.05, z], '#5f4a34')),
    box(w * 0.94, 0.7, d * 0.4, [0, 2.35, 0], wall), ...[-1, 1].map((k) => box(w + 0.8, 0.16, len, [0, 2.65, k * (d / 4 + 0.2)], roof, [k * a, 0, 0])),
    box(1.2, 1.75, 0.08, [0, 0.88, z + 0.03], '#5a3c24'), box(0.09, 0.09, 0.06, [0.4, 0.85, z + 0.09], '#e0b84a'), ...glass(-w / 2 + 1.4), ...glass(w / 2 - 1.4),
    box(1.7, 0.75, 0.1, [0, 2.35, z + 0.5], '#3f2f20'), ...SIGN[id].map((p) => ({ ...p, at: [p.at[0], p.at[1] + 2.35, p.at[2] + z + 0.5] as V3 })),
    ...(id === 'smith' ? [box(0.8, 1.6, 0.8, [w / 2 - 1, 3.1, -0.6], '#6f6a62'), box(0.9, 0.5, 0.45, [-w / 2 - 0.1, 0.25, z + 1.3], '#5f4223'), box(0.8, 0.22, 0.34, [-w / 2 - 0.1, 0.6, z + 1.3], '#2f353a')] : []), ...(lv ? better(roof, w, z, len, d) : []), ...(lv > 1 ? best(roof, wall, w, z) : [])];
});
/** 投資一次：石砌牆腳、遮雨棚、花台與門燈 */
const better = (roof: string, w: number, z: number, len: number, d: number): Part[] => [
  box(w + 0.2, 0.7, d + 0.2, [0, 0.35, 0], '#8d8880'), box(2.1, 0.1, 1.1, [0, 1.95, z + 0.55], roof, [0.22, 0, 0]), ...[-1, 1].flatMap((k) => [
    cyl(0.06, 0.06, 1.85, [k * 0.95, 0.92, z + 1], '#5f4a34', 6), box(0.2, 0.28, 0.2, [k * 0.78, 1.5, z + 0.18], '#ffcf6a'), box(0.26, 0.06, 0.26, [k * 0.78, 1.67, z + 0.18], '#33302c'),
    box(1.15, 0.2, 0.28, [k * (w / 2 - 1.4), 0.78, z + 0.2], '#6b4526'), ...[-0.4, -0.13, 0.13, 0.4].map((x, i) => ico(0.13, [k * (w / 2 - 1.4) + x, 0.95, z + 0.22], ['#e06a5a', '#f0c050', '#e88ab0', '#f4f0e0'][i])),
    box(w + 0.9, 0.12, 0.2, [0, 2.12, k * (d / 2 + 0.36)], '#5f4a34')])];
/** 投資兩次：老虎窗、煙囪、金色屋脊與旗幟 */
const best = (roof: string, wall: string, w: number, z: number): Part[] => [
  box(w + 1, 0.16, 0.34, [0, 3.3, 0], '#e0b84a'), box(0.6, 1.5, 0.6, [-w / 2 + 0.8, 3.3, -0.7], '#8a5a48'), box(0.74, 0.16, 0.74, [-w / 2 + 0.8, 4.08, -0.7], '#5f5a54'),
  ...[-1, 1].flatMap((k) => [box(0.9, 0.8, 0.9, [k * (w / 4 + 0.25), 2.95, z * 0.5], wall), box(0.55, 0.45, 0.06, [k * (w / 4 + 0.25), 2.98, z * 0.5 + 0.46], '#ffdf8a'), box(1.1, 0.14, 1.1, [k * (w / 4 + 0.25), 3.42, z * 0.5], roof),
    cyl(0.05, 0.05, 3.4, [k * (w / 2 + 0.45), 1.7, z + 0.6], '#d8d8d0', 6), box(0.7, 0.9, 0.05, [k * (w / 2 + 0.45) - k * 0.38, 2.85, z + 0.6], roof), box(0.24, 0.24, 0.07, [k * (w / 2 + 0.45) - k * 0.38, 2.9, z + 0.6], '#e0b84a')])];
/** 村莊大門：防衛戰時關上的兩扇門板 */
export const gateGeo = () => geo('gate', () => [-1, 1].flatMap((k) => [
  box(3.1, 1.5, 0.22, [k * 1.6, 0.8, 0], '#a8763f'), ...[0.35, 1.2].map((y) => box(3.1, 0.16, 0.3, [k * 1.6, y, 0], '#4a4d50')),
  box(0.12, 1.5, 0.28, [k * 0.12, 0.8, 0], '#4a4d50'), cyl(0.2, 0.22, 2.2, [k * 3.2, 1.1, 0], '#5f4223', 7), ico(0.1, [k * 0.4, 0.8, 0.18], '#e0c060')]));
/** 木樁圍牆 */
export const palisade = (w: number, d: number) => geo(`pal:${w}:${d}`, () => {
  const n = Math.round(Math.max(w, d) / 0.62), along = w > d;
  return Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n - 0.5) * Math.max(w, d), h = 1.7 + (i * 7 % 5) * 0.06; return [cyl(0.29, 0.31, h, along ? [t, h / 2, 0] : [0, h / 2, t], i % 2 ? '#7a5733' : '#86613b', 6), cyl(0, 0.29, 0.32, along ? [t, h + 0.15, 0] : [0, h + 0.15, t], '#a07a4c', 6)]; }).flat();
});
export const decorGeo = (t: Decor['t']) => geo(`decor:${t}`, () => VILLAGE_DECOR[t] ? VILLAGE_DECOR[t]() : t === 'desk' ? [box(3, 0.85, 0.8, [0, 0.43, 0], '#8fa8a6'), box(3.1, 0.08, 0.9, [0, 0.89, 0], '#e4e0d4'), box(0.45, 0.34, 0.06, [-0.7, 1.12, 0], '#2c3438'), box(0.5, 0.04, 0.3, [0.5, 0.95, 0], '#f4f0e0')]
  : t === 'cross' ? [box(1.3, 0.42, 0.08, [0, 1.1, 0], '#d23c36'), box(0.42, 1.2, 0.08, [0, 1.1, 0.01], '#d23c36')]
  : [cyl(0.05, 0.07, 1.3, [0, 0.65, 0], '#6d4b28', 6), cyl(0.12, 0.07, 0.16, [0, 1.35, 0], '#4a4d50', 7), cyl(0, 0.14, 0.42, [0, 1.62, 0], '#ff9a2e', 6), cyl(0, 0.08, 0.3, [0, 1.58, 0.05], '#ffe07a', 5)]);
/** 洞穴岩壁的一格 */
export const caveGeo = () => geo('cave', () => [box(4.02, 1.75, 4.02, [0, 0.87, 0], '#554e58'), ico(1.5, [-0.7, 1.55, -0.6], '#625a66', 0.35), ico(1.2, [1, 1.6, 0.8], '#6b6370', 0.35, [0, 1, 0]), ico(0.9, [-0.9, 1.6, 1.1], '#5c5560', 0.4, [0, 2, 0])]);
export const hospitalWall = (w: number, d: number) => geo(`hw:${w}:${d}`, () => [box(w, 1.7, d, [0, 0.85, 0], '#d5dcd6'), box(w + 0.1, 0.12, d + 0.1, [0, 1.72, 0], '#5f9c98'), box(w + 0.03, 0.4, d + 0.03, [0, 0.2, 0], '#8fb8b2')]);
export const pumpGeo = () => geo('pump', () => [box(1.6, 0.16, 1.1, [0, 0.08, 0], '#8c8c88'), box(0.75, 1.5, 0.5, [0, 0.85, 0], '#b84a38'), box(0.55, 0.35, 0.54, [0, 1.25, 0], '#ddd8c8')]);
export const stationWall = (w: number, d: number) => geo(`sw:${w}:${d}`, () => [box(w, 1.7, d, [0, 0.85, 0], '#a8a294'), box(w + 0.1, 0.12, d + 0.1, [0, 1.72, 0], '#b84a38'), box(w + 0.03, 0.25, d + 0.03, [0, 0.13, 0], '#77736a')]);
export const projGeo = (k: string) => geo(`p:${k}`, () => k === 'arrow' ? [box(0.05, 0.05, 0.8, [0, 0, 0], '#d8c090'), cyl(0, 0.07, 0.16, [0, 0, 0.45], '#888', 4, [Math.PI / 2, 0, 0])]
  : k === 'spit' ? [ico(0.22, [0, 0, 0], '#9fd13a')] : [box(0.06, 0.06, 0.45, [0, 0, 0], '#ffe08a')]);

const steel = '#c8ccd0', haft = '#7d5a33';
function heldParts(id: string): Part[] {
  switch (id) {
    case 'spear': return [cyl(0.035, 0.035, 1.9, [0, 0, 0.5], haft, 5, [Math.PI / 2, 0, 0]), cyl(0, 0.08, 0.3, [0, 0, 1.55], '#aaa', 4, [Math.PI / 2, 0, 0])];
    case 'nail_bat': return [cyl(0.09, 0.045, 1, [0, 0, 0.45], '#a37b4a', 7, [Math.PI / 2, 0, 0]), box(0.3, 0.03, 0.03, [0, 0, 0.8], steel), box(0.03, 0.3, 0.03, [0, 0, 0.65], steel)];
    case 'machete': return [box(0.05, 0.06, 0.25, [0, 0, 0], '#333'), box(0.03, 0.15, 0.8, [0, 0.02, 0.5], steel)];
    case 'bow': return [cyl(0.03, 0.03, 0.7, [0, 0.3, 0.1], haft, 5, [-0.35, 0, 0]), cyl(0.03, 0.03, 0.7, [0, -0.3, 0.1], haft, 5, [0.35, 0, 0]), box(0.01, 1.2, 0.01, [0, 0, -0.02], '#eee')];
    case 'wood_shield': return [cyl(0.42, 0.42, 0.08, [0, 0, 0], '#a27847', 10, [Math.PI / 2, 0, 0]), box(0.8, 0.08, 0.1, [0, 0, 0.01], '#6d4b28'), cyl(0.11, 0.11, 0.14, [0, 0, 0.02], '#85857f', 8, [Math.PI / 2, 0, 0])];
    case 'iron_shield': return [box(0.72, 0.9, 0.08, [0, 0, 0], '#7d868d'), box(0.6, 0.78, 0.1, [0, 0, 0.005], '#a4adb4'), box(0.1, 0.8, 0.13, [0, 0, 0.01], '#d8b84e')];
    case 'fishing_rod': return [cyl(0.02, 0.04, 2, [0, 0, 0.9], haft, 5, [Math.PI / 2, 0, 0]), cyl(0.07, 0.07, 0.08, [0, -0.07, 0.25], '#7d868d', 7, [0, 0, Math.PI / 2])];
    case 'torch': return [cyl(0.04, 0.03, 0.7, [0, 0, 0.25], haft, 5, [Math.PI / 2, 0, 0]), cyl(0, 0.13, 0.34, [0, 0, 0.72], '#ff9a2e', 6, [Math.PI / 2, 0, 0]), cyl(0, 0.07, 0.24, [0, 0.03, 0.7], '#ffe07a', 5, [Math.PI / 2, 0, 0])];
    case 'pistol': return [box(0.08, 0.1, 0.4, [0, 0.05, 0.18], '#33373a'), box(0.07, 0.2, 0.1, [0, -0.05, 0.04], '#222')];
    case 'pipe_pistol': return [cyl(0.045, 0.045, 0.5, [0, 0.05, 0.22], '#8d9296', 6, [Math.PI / 2, 0, 0]), box(0.08, 0.22, 0.1, [0, -0.05, 0.02], haft), box(0.11, 0.11, 0.06, [0, 0.05, 0.2], '#d9cfae')];
    case 'smg': return [box(0.09, 0.13, 0.5, [0, 0.04, 0.2], '#33373a'), box(0.04, 0.04, 0.25, [0, 0.06, 0.55], '#222'), box(0.06, 0.28, 0.1, [0, -0.14, 0.26], '#222'), box(0.07, 0.2, 0.09, [0, -0.1, 0.02], '#222'), box(0.05, 0.05, 0.3, [0, 0.05, -0.18], '#222')];
    case 'rifle': return [box(0.05, 0.05, 0.95, [0, 0.06, 0.75], '#33373a'), box(0.09, 0.1, 0.6, [0, 0.01, 0.25], haft), box(0.09, 0.15, 0.4, [0, -0.04, -0.18], haft), cyl(0.045, 0.045, 0.32, [0, 0.16, 0.2], '#222', 7, [Math.PI / 2, 0, 0])];
    case 'shotgun': return [box(0.08, 0.1, 1, [0, 0.03, 0.4], '#33373a'), box(0.1, 0.13, 0.35, [0, -0.02, -0.15], haft)];
    case 'hatchet': case 'iron_hatchet': return [cyl(0.035, 0.035, 0.75, [0, 0, 0.3], haft, 5, [Math.PI / 2, 0, 0]), box(0.06, 0.32, 0.2, [0, 0.08, 0.6], id === 'hatchet' ? '#85857f' : steel)];
    case 'pickaxe': case 'iron_pickaxe': return [cyl(0.035, 0.035, 0.85, [0, 0, 0.3], haft, 5, [Math.PI / 2, 0, 0]), box(0.07, 0.8, 0.1, [0, 0, 0.68], id === 'pickaxe' ? '#85857f' : steel)];
    default: return [];
  }
}
export const heldGeo = (id: string) => { const p = heldParts(id); return p.length ? geo(`h:${id}`, () => p) : null; };

export interface Look { skin: string; shirt: string; pants: string; hair: string; fat?: number }
export const LOOKS: Record<Exclude<EnemyType, 'deer' | 'boar'>, Look> = {
  walker: { skin: '#8a9d72', shirt: '#5c5f55', pants: '#3f3d38', hair: '#38342c' },
  runner: { skin: '#a3907a', shirt: '#8d3a32', pants: '#2f3640', hair: '#221d1a' },
  bloater: { skin: '#9bb04c', shirt: '#6f7a3a', pants: '#4a4630', hair: '#9bb04c', fat: 1.6 },
  brute: { skin: '#7d8590', shirt: '#3d2f2f', pants: '#2b2828', hair: '#7d8590', fat: 1.35 },
  nurse: { skin: '#a8b394', shirt: '#dfe8e6', pants: '#c4d0ce', hair: '#4a2f24' },
  crawler: { skin: '#b9a8b4', shirt: '#6e5a68', pants: '#5a4854', hair: '#b9a8b4' },
  boss: { skin: '#6f5a80', shirt: '#4b3c58', pants: '#352a40', hair: '#4fe0c8', fat: 1.5 },
  screamer: { skin: '#c9b8a8', shirt: '#a8842e', pants: '#4a4238', hair: '#e8e0d0' },
  stalker: { skin: '#4a5568', shirt: '#2a3140', pants: '#20242e', hair: '#141820' },
  breaker: { skin: '#a08068', shirt: '#6a5a3a', pants: '#3a342c', hair: '#8d9296', fat: 1.35 },
};
export const GAMBLER_LOOK: Look = { skin: '#d9a97e', shirt: '#6a3a78', pants: '#2b2838', hair: '#2a2320' };
export const GIVER_LOOK: Look = { skin: '#d9a97e', shirt: '#2f6f6a', pants: '#3a3f4a', hair: '#7a4a24' };
export const TENANT_LOOK: Look = { skin: '#c99870', shirt: '#a3562e', pants: '#4a4a3c', hair: '#3a3430' };
const SHOP_LOOKS: Record<ShopId, Look> = {
  chief: { skin: '#d6a274', shirt: '#7a3f34', pants: '#3a3630', hair: '#c9c5ba' }, store: { skin: '#d9a97e', shirt: '#4f7a45', pants: '#4a4032', hair: '#3a2a1c' },
  smith: { skin: '#b98760', shirt: '#5a5a5c', pants: '#33302c', hair: '#1f1a18' }, clinic: { skin: '#e3b78f', shirt: '#eef2ee', pants: '#5f7a86', hair: '#5a3420' }, tavern: { skin: '#d9a97e', shirt: '#6a4a78', pants: '#2f2a2a', hair: '#8a4a24' },
};
/** 村民身上與頭上的配件，讓人一眼認出職業 */
const SHOP_TORSO: Record<ShopId, Part[]> = {
  chief: [box(0.16, 0.5, 0.03, [0, 0.02, 0.17], '#e0b84a')], store: [box(0.44, 0.5, 0.04, [0, -0.08, 0.17], '#d8c8a0')], smith: [box(0.46, 0.66, 0.05, [0, -0.12, 0.17], '#6b4526')],
  clinic: [box(0.24, 0.08, 0.03, [0.13, 0.1, 0.17], '#d23c36'), box(0.08, 0.24, 0.03, [0.13, 0.1, 0.175], '#d23c36')], tavern: [box(0.46, 0.4, 0.05, [0, -0.2, 0.17], '#f0ead8')],
};
const SHOP_HEAD: Record<ShopId, Part[]> = {
  chief: [cyl(0.36, 0.36, 0.05, [0, 0.44, 0], '#4a3626', 10), cyl(0.2, 0.23, 0.22, [0, 0.55, 0], '#4a3626', 9), box(0.24, 0.16, 0.06, [0, 0.06, 0.19], '#c9c5ba')], store: [box(0.42, 0.12, 0.42, [0, 0.46, 0], '#355f36'), box(0.32, 0.04, 0.2, [0, 0.42, 0.26], '#2a4c2c')],
  smith: [box(0.4, 0.08, 0.4, [0, 0.33, 0], '#a33a2c')], clinic: [box(0.3, 0.14, 0.08, [0, 0.47, 0.15], '#f4f6f2'), box(0.1, 0.05, 0.02, [0, 0.47, 0.2], '#d23c36')], tavern: [box(0.26, 0.06, 0.05, [0, 0.12, 0.19], '#8a4a24')],
};
/** 特殊喪屍的外型特徵 */
const FOE_HEAD: Record<string, Part[]> = {
  screamer: [box(0.24, 0.26, 0.06, [0, 0.02, 0.18], '#5a1414'), box(0.3, 0.1, 0.3, [0, -0.1, 0.04], '#c9b8a8'), cyl(0, 0.05, 0.3, [-0.12, 0.55, 0], '#e8e0d0', 4, [0, 0, 0.3]), cyl(0, 0.05, 0.36, [0, 0.58, 0], '#e8e0d0', 4), cyl(0, 0.05, 0.3, [0.12, 0.55, 0], '#e8e0d0', 4, [0, 0, -0.3])],
  stalker: [box(0.46, 0.3, 0.46, [0, 0.34, -0.04], '#1c2230'), box(0.46, 0.4, 0.12, [0, 0.16, -0.2], '#1c2230')],
  breaker: [box(0.48, 0.24, 0.48, [0, 0.36, 0], '#8d9296'), box(0.12, 0.12, 0.5, [0, 0.5, 0.06], '#d8b84e'), box(0.4, 0.12, 0.1, [0, 0.3, 0.26], '#6b7074')],
};
const FOE_TORSO: Record<string, Part[]> = {
  breaker: [box(0.34, 0.3, 0.5, [0.48, 0.24, 0], '#8d9296'), box(0.34, 0.3, 0.5, [-0.48, 0.24, 0], '#8d9296'), box(0.6, 0.4, 0.1, [0, 0, 0.24], '#6b7074')],
  stalker: [box(0.62, 0.8, 0.08, [0, -0.12, -0.2], '#1c2230')],
};
/** 有任務可接或可領獎時，浮在頭上的驚嘆號 */
const tags = new Map<string, THREE.SpriteMaterial>();
/** 頭上的名牌；同名共用貼圖，不會被樹木遮住 */
export function nameTag(text: string, color: string) {
  let m = tags.get(text);
  if (!m) {
    const c = document.createElement('canvas'), x = c.getContext('2d')!;
    c.width = 256; c.height = 64;
    x.font = '700 38px "Microsoft JhengHei", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineJoin = 'round'; x.lineWidth = 9; x.strokeStyle = '#000c'; x.strokeText(text, 128, 33);
    x.fillStyle = color; x.fillText(text, 128, 33);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    tags.set(text, (m = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false })));
  }
  const s = new THREE.Sprite(m);
  s.scale.set(3.2, 0.8, 1); s.position.y = 2.35; s.renderOrder = 5;
  return s;
}
export const markGeo = () => geo('mark', () => [box(0.14, 0.42, 0.14, [0, 0.36, 0], '#ffd23a'), box(0.14, 0.13, 0.14, [0, 0, 0], '#ffd23a')]);
const CREW_LOOKS: Look[] = [
  { skin: '#d9a97e', shirt: '#6b7a3a', pants: '#3f3a33', hair: '#2e2620' }, { skin: '#e3b78f', shirt: '#8a4a6a', pants: '#37415a', hair: '#5a3420' },
  { skin: '#b98760', shirt: '#4a6a8a', pants: '#4a4032', hair: '#8a8a86' }, { skin: '#d6a274', shirt: '#b07a2e', pants: '#3a4640', hair: '#1f1a18' },
];
export const TRADER_LOOK: Look = { skin: '#c99870', shirt: '#7a5a2e', pants: '#3d4a3a', hair: '#5b4322' };
export const PLAYER_LOOK: Look = { skin: '#d9a97e', shirt: '#4f6b85', pants: '#4a4436', hair: '#4a2f1d' };

/** 可動角色：四肢各自為 mesh，以程式動畫擺動 */
export class Actor {
  root = new THREE.Group();
  mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  private parts: Record<string, THREE.Mesh> = {};
  private held: THREE.Mesh | null = null;
  private heldId = '';
  private off: THREE.Mesh | null = null;
  private offId = '';
  private phase = Math.random() * 6;
  private flash = 0;
  private swing = 0;
  private deer: boolean;
  private zombie: boolean;
  private low: boolean;

  constructor(kind: EnemyType | 'player' | 'dog' | 'stray' | 'trader' | 'gambler' | 'giver' | 'tenant' | 'crew0' | 'crew1' | 'crew2' | 'crew3' | ShopId) {
    const dog = kind === 'dog' || kind === 'stray';
    const merchant = kind === 'trader' || kind === 'gambler' || kind === 'giver' || kind === 'tenant' || kind.startsWith('crew') || isShop(kind);
    this.deer = kind === 'deer' || kind === 'boar' || dog;
    this.low = kind === 'crawler';
    this.zombie = !this.deer && kind !== 'player' && !merchant;
    const add = (name: string, parts: () => Part[], at: V3) => {
      const m = mesh(geo(`a:${kind}:${name}`, parts), this.mat);
      m.position.set(...at);
      this.parts[name] = m;
      this.root.add(m);
    };
    if (dog) {
      const c = '#b98a55', d = '#7a5632', w = '#e8dcc4';
      add('torso', () => [box(0.32, 0.32, 0.78, [0, 0, 0], c), box(0.28, 0.12, 0.6, [0, -0.14, 0.05], w), box(0.3, 0.3, 0.3, [0, 0.26, 0.48], c), box(0.16, 0.14, 0.2, [0, 0.2, 0.7], w), box(0.07, 0.06, 0.05, [0, 0.25, 0.81], '#221a14'),
        box(0.05, 0.05, 0.02, [-0.08, 0.32, 0.635], '#221a14'), box(0.05, 0.05, 0.02, [0.08, 0.32, 0.635], '#221a14'), box(0.09, 0.18, 0.06, [-0.12, 0.46, 0.44], d, [0, 0, 0.25]), box(0.09, 0.18, 0.06, [0.12, 0.46, 0.44], d, [0, 0, -0.25]),
        box(0.08, 0.08, 0.38, [0, 0.24, -0.5], d, [0.8, 0, 0]), ...(kind === 'dog' ? [box(0.34, 0.08, 0.2, [0, 0.1, 0.36], '#c23c30'), box(0.12, 0.24, 0.34, [0.22, 0, -0.08], '#6b7a4a'), box(0.12, 0.24, 0.34, [-0.22, 0, -0.08], '#6b7a4a')] : [])], [0, 0.55, 0]);
      for (const [n, x, z] of [['legL', -0.11, 0.28], ['legR', 0.11, 0.28], ['armL', 0.11, -0.28], ['armR', -0.11, -0.28]] as const) add(n, () => [box(0.1, 0.42, 0.11, [0, -0.2, 0], z > 0 ? w : c)], [x, 0.42, z]);
      return;
    }
    if (kind === 'boar') {
      const c = '#5e4636', d = '#453225';
      add('torso', () => [box(0.62, 0.6, 1.15, [0, 0, 0], c), box(0.2, 0.18, 1, [0, 0.36, -0.02], d), box(0.46, 0.46, 0.45, [0, -0.02, 0.72], c), box(0.28, 0.24, 0.26, [0, -0.1, 1.02], '#7a5c48'), box(0.2, 0.14, 0.03, [0, -0.1, 1.16], '#c08a78'), cyl(0, 0.045, 0.24, [0.17, -0.02, 1.08], '#efe6cc', 5, [-0.5, 0, -0.3]), cyl(0, 0.045, 0.24, [-0.17, -0.02, 1.08], '#efe6cc', 5, [-0.5, 0, 0.3]), box(0.06, 0.06, 0.02, [-0.13, 0.1, 0.955], '#1a1210'), box(0.06, 0.06, 0.02, [0.13, 0.1, 0.955], '#1a1210'), box(0.13, 0.16, 0.06, [-0.18, 0.27, 0.62], d), box(0.13, 0.16, 0.06, [0.18, 0.27, 0.62], d), box(0.05, 0.22, 0.05, [0, 0.12, -0.62], d, [0.5, 0, 0])], [0, 0.72, 0]);
      for (const [n, x, z] of [['legL', -0.2, 0.38], ['legR', 0.2, 0.38], ['armL', 0.2, -0.4], ['armR', -0.2, -0.4]] as const) add(n, () => [box(0.15, 0.46, 0.16, [0, -0.22, 0], d)], [x, 0.46, z]);
      return;
    }
    if (this.deer) {
      const c = '#a5744a', d = '#7d5534';
      add('torso', () => [box(0.45, 0.5, 1.15, [0, 0, 0], c), box(0.24, 0.6, 0.28, [0, 0.42, 0.5], c, [0.4, 0, 0]), box(0.24, 0.25, 0.45, [0, 0.78, 0.75], c), box(0.12, 0.14, 0.1, [0, 0.72, 1], '#33251a'), cyl(0.02, 0.03, 0.45, [0.12, 1.08, 0.62], '#d8cba8', 4, [0, 0, -0.4]), cyl(0.02, 0.03, 0.45, [-0.12, 1.08, 0.62], '#d8cba8', 4, [0, 0, 0.4]), box(0.14, 0.18, 0.1, [0, 0.12, -0.6], '#e8dcc4')], [0, 0.95, 0]);
      for (const [n, x, z] of [['legL', -0.15, 0.4], ['legR', 0.15, 0.4], ['armL', 0.15, -0.4], ['armR', -0.15, -0.4]] as const) add(n, () => [box(0.11, 0.75, 0.12, [0, -0.37, 0], d)], [x, 0.75, z]);
      return;
    }
    const k = kind === 'player' ? PLAYER_LOOK : kind === 'trader' ? TRADER_LOOK : kind === 'gambler' ? GAMBLER_LOOK : kind === 'giver' ? GIVER_LOOK : kind === 'tenant' ? TENANT_LOOK : kind.startsWith('crew') ? CREW_LOOKS[Number(kind[4])] : isShop(kind) ? SHOP_LOOKS[kind] : LOOKS[kind as keyof typeof LOOKS], f = k.fat ?? 1;
    add('torso', () => [box(0.56 * f, 0.62, 0.32 * f, [0, 0, 0], k.shirt), box(0.58 * f, 0.1, 0.34 * f, [0, -0.29, 0], '#2d2620'), ...(kind === 'player' ? [box(0.4, 0.45, 0.18, [0, 0.03, -0.25], '#7a5c38')] : kind === 'trader' ? [box(0.75, 0.95, 0.42, [0, 0.2, -0.38], '#5f6b3f'), cyl(0.14, 0.14, 0.85, [0, 0.76, -0.38], '#a3743f', 8, [0, 0, Math.PI / 2]), cyl(0.09, 0.09, 0.18, [0.45, 0.05, -0.38], '#c9803c', 7)] : kind === 'giver' ? [box(0.1, 0.8, 0.36, [0, 0, 0], '#8a5f33', [0, 0, 0.6]), box(0.4, 0.34, 0.16, [0.36, -0.3, 0.06], '#8a5f33'), box(0.26, 0.18, 0.02, [0.36, -0.26, 0.15], '#f4f0e0')] : isShop(kind) ? SHOP_TORSO[kind] : merchant ? [] : [...(FOE_TORSO[kind] ?? []), box(0.16, 0.2, 0.02, [0.1, 0.06, 0.165 * f], '#6b1f1a')])], [0, 1.08, 0]);
    add('head', () => [box(0.36, 0.38, 0.36, [0, 0.2, 0], k.skin), box(0.4, 0.14, 0.4, [0, 0.38, -0.02], k.hair), ...(kind === 'trader' ? [cyl(0.42, 0.42, 0.05, [0, 0.42, 0], '#8a6a3a', 10), cyl(0.2, 0.24, 0.2, [0, 0.52, 0], '#8a6a3a', 9)] : kind === 'gambler' ? [cyl(0.36, 0.36, 0.05, [0, 0.44, 0], '#241c30', 10), cyl(0.23, 0.23, 0.4, [0, 0.64, 0], '#241c30', 10), cyl(0.24, 0.24, 0.07, [0, 0.52, 0], '#e0b84a', 10)] : kind === 'giver' ? [box(0.44, 0.12, 0.44, [0, 0.46, 0], '#2f6f6a'), box(0.34, 0.04, 0.2, [0, 0.42, 0.28], '#24524e')] : isShop(kind) ? SHOP_HEAD[kind] : FOE_HEAD[kind] ?? []), box(0.06, 0.06, 0.02, [-0.09, 0.2, 0.185], this.zombie ? '#ffd23a' : '#222'), box(0.06, 0.06, 0.02, [0.09, 0.2, 0.185], this.zombie ? '#ffd23a' : '#222')], [0, 1.4, 0]);
    for (const [n, x] of [['armL', 0.38], ['armR', -0.38]] as const) add(n, () => [box(0.17, 0.36, 0.18, [0, -0.15, 0], k.shirt), box(0.15, 0.32, 0.16, [0, -0.46, 0], k.skin)], [x * f, 1.32, 0]);
    for (const [n, x] of [['legL', 0.15], ['legR', -0.15]] as const) add(n, () => [box(0.22, 0.62, 0.24, [0, -0.32, 0], k.pants), box(0.23, 0.14, 0.34, [0, -0.7, 0.04], '#2a2320')], [x * f, 0.77, 0]);
  }
  hold(id: string) {
    if (id === this.heldId || !this.parts.armR) return;
    this.heldId = id;
    if (this.held) this.parts.armR.remove(this.held);
    const g = heldGeo(id);
    this.held = g ? mesh(g) : null;
    if (this.held) { this.held.position.set(0, -0.6, 0.05); this.held.rotation.x = 0.9; this.parts.armR.add(this.held); }
  }
  /** 左手：盾牌護在身前，火把舉起 */
  holdLeft(id: string) {
    if (id === this.offId || !this.parts.armL) return;
    this.offId = id;
    if (this.off) this.parts.armL.remove(this.off);
    const g = heldGeo(id);
    this.off = g ? mesh(g) : null;
    if (!this.off) return;
    if (id === 'torch') { this.off.position.set(0, -0.6, 0.05); this.off.rotation.x = -0.1; } else { this.off.position.set(-0.02, -0.4, 0.22); this.off.rotation.x = 0.5; }
    this.parts.armL.add(this.off);
  }
  hit() { this.flash = 0.14; }
  attack() { this.swing = 0.3; }
  /** 潛伏者的隱身程度，1 為完全可見 */
  fade(v: number) { if (!this.mat.transparent) { this.mat.transparent = true; this.mat.needsUpdate = true; } this.mat.opacity = v; }
  update(dt: number, speed: number, opt: { sneak?: boolean; aim?: boolean; chase?: boolean } = {}) {
    this.phase += dt * (speed > 0.1 ? 3.2 + speed * 1.7 : 1.4);
    this.flash = Math.max(0, this.flash - dt);
    this.swing = Math.max(0, this.swing - dt);
    this.mat.emissive.setHex(this.flash > 0 ? 0xaa3322 : 0);
    const amp = speed > 0.1 ? Math.min(0.9, 0.3 + speed * 0.12) : 0, s = Math.sin(this.phase) * amp;
    const { torso, head, armL, armR, legL, legR } = this.parts;
    legL.rotation.x = s; legR.rotation.x = -s;
    if (this.deer) { armL.rotation.x = -s; armR.rotation.x = s; torso.rotation.x = this.swing > 0 ? 0.35 : 0; return; }
    const breathe = Math.sin(this.phase * 0.7) * 0.03, sneak = opt.sneak || this.low, low = sneak ? -0.34 : 0;
    torso.position.y = 1.08 + low + breathe * 0.4; torso.rotation.x = sneak ? 0.72 : this.zombie ? 0.14 : 0;
    head.position.set(0, 1.4 + low - (sneak ? 0.06 : 0), sneak ? 0.32 : this.zombie ? 0.05 : 0);
    head.rotation.z = this.zombie ? Math.sin(this.phase * 0.5) * 0.12 : 0;
    armL.position.y = armR.position.y = 1.32 + low; armL.position.z = armR.position.z = sneak ? 0.16 : 0;
    // 蹲低：一腿在前、一腿在後，重心壓低
    legL.position.y = legR.position.y = 0.77 + (sneak ? -0.2 : 0);
    if (sneak) { legL.rotation.x = -0.75 + s * 0.6; legR.rotation.x = 0.7 - s * 0.6; }
    armL.rotation.x = opt.chase ? -1.35 + s * 0.2 : -s * 0.8;
    armR.rotation.x = opt.chase ? -1.35 - s * 0.2 : s * 0.8;
    if (this.off) armL.rotation.x = this.offId === 'torch' ? -1.1 + s * 0.1 : -0.5 - s * 0.15;
    if (opt.aim) { armR.rotation.x = -1.5; if (!this.off) armL.rotation.x = -1.4; if (this.held) this.held.rotation.x = 1.5; }
    else if (this.held) this.held.rotation.x = 0.9;
    if (this.swing > 0) armR.rotation.x = -2.3 + (1 - this.swing / 0.3) * 2.2;
  }
  dispose() { this.mat.dispose(); this.root.removeFromParent(); }
}

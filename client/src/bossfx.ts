import * as THREE from 'three';
import { CONE } from '../../shared/moves.ts';
import type { MoveLook } from '../../shared/movelook.ts';
import type { View } from './view.ts';

/** 特效要掛在哪裡；肉鴿關卡有自己的場景，所以不直接用 View */
export interface Stage { world: THREE.Object3D; quality: number; renderer: View['renderer'] }

/** 亮色、主色、碎片色；fall 是從天而降的東西，up 表示從地底冒出，breath 表示扇形是噴吐而不是揮砍 */
interface Look { hot: string; main: string; bit: string; fall?: 'rock' | 'ball' | 'sword' | 'box' | 'beam' | 'spike'; up?: true; breath?: true; float?: true }
const LOOKS: Record<MoveLook, Look> = {
  rock: { hot: '#ffd9a0', main: '#c08a50', bit: '#7a6248', fall: 'rock' }, blood: { hot: '#ffd0c8', main: '#e0303a', bit: '#6a1a1e' }, shock: { hot: '#ffffff', main: '#6ad8ff', bit: '#3a6a9a' },
  acid: { hot: '#f0ffa0', main: '#9ae02a', bit: '#4a7a1a', fall: 'ball', breath: true }, water: { hot: '#e8fbff', main: '#4ab8e8', bit: '#2a6a8a', fall: 'spike', up: true, breath: true }, cannon: { hot: '#fff0b0', main: '#ff8a2a', bit: '#2c2c30', fall: 'ball' },
  steel: { hot: '#ffffff', main: '#d8e4f0', bit: '#8a94a0' }, card: { hot: '#ffffff', main: '#ff4a6a', bit: '#f4ecd8' }, firework: { hot: '#fff6c0', main: '#ff5ac8', bit: '#5ad8ff', fall: 'ball', breath: true, float: true },
  shade: { hot: '#d8b8ff', main: '#7a4ac0', bit: '#2a2038', float: true }, spore: { hot: '#e8ffb0', main: '#b0d84a', bit: '#7a4a8a', fall: 'ball', float: true }, sound: { hot: '#ffffff', main: '#f0f4ff', bit: '#a8b0c8', fall: 'beam', breath: true },
  laser: { hot: '#ffffff', main: '#ff4a5a', bit: '#6a7480', fall: 'beam' }, star: { hot: '#fff8d0', main: '#b88aff', bit: '#ffe07a', fall: 'ball', float: true }, sword: { hot: '#ffffff', main: '#7af0e0', bit: '#d8f4f0', fall: 'sword' },
  war: { hot: '#ffe6a0', main: '#ff6a2a', bit: '#8a6a3a' }, ghost: { hot: '#d8fff0', main: '#3ae0a0', bit: '#d8d4c0', fall: 'ball', float: true }, fire: { hot: '#fff0a0', main: '#ff6a1a', bit: '#3a2a24', fall: 'rock', breath: true, float: true },
  ice: { hot: '#ffffff', main: '#8ae0ff', bit: '#c8f0ff', fall: 'spike', up: true, breath: true }, snow: { hot: '#ffffff', main: '#d0ecff', bit: '#eef8ff', fall: 'ball', breath: true }, gift: { hot: '#fff0b0', main: '#ff5a4a', bit: '#3aa85a', fall: 'box' },
  moon: { hot: '#fffbe0', main: '#ffe08a', bit: '#b8c0f0', fall: 'ball', float: true }, bat: { hot: '#ffc070', main: '#a05ae0', bit: '#241c30', float: true }, feather: { hot: '#d8d8f0', main: '#5a5a8a', bit: '#1c1c28', float: true }, pumpkin: { hot: '#fff0a0', main: '#ff8a1a', bit: '#4a7a2a', fall: 'ball' },
};
const MAX = 1000, BITS = 220, TAU = Math.PI * 2, DENSE = [1, 0.75, 0.5, 0.35];
interface Dot { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; t: number; all: number; size: number; grow: number; a: number; c: THREE.Color }
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; all: number; s: number; r: number; c: THREE.Color }
interface Piece { o: THREE.Object3D; t: number; life: number; step: (f: number) => void; mats: THREE.Material[] }
export interface Handle { stop(): void }
type Basic = THREE.MeshBasicMaterial;

const fade = (g: THREE.BufferGeometry, alpha: (x: number, y: number, z: number) => number) => {
  const p = g.getAttribute('position'), c = new Float32Array(p.count * 4).fill(1);
  for (let i = 0; i < p.count; i++) c[i * 4 + 3] = Math.max(0, Math.min(1, alpha(p.getX(i), p.getY(i), p.getZ(i))));
  return g.setAttribute('color', new THREE.BufferAttribute(c, 4));
};
/** 平放的扇形，角度 0 為 +z；alpha 依角度與半徑的比例（0 到 1）決定 */
export function sector(a0: number, a1: number, r0: number, r1: number, seg: number, alpha: (a: number, r: number) => number) {
  const v: number[] = [], c: number[] = [], ix: number[] = [], rows = 4;
  for (let i = 0; i <= seg; i++) for (let k = 0; k <= rows; k++) { const u = i / seg, w = k / rows, a = a0 + (a1 - a0) * u, r = r0 + (r1 - r0) * w; v.push(Math.sin(a) * r, 0, Math.cos(a) * r); c.push(1, 1, 1, Math.max(0, Math.min(1, alpha(u, w)))); }
  for (let i = 0; i < seg; i++) for (let k = 0; k < rows; k++) { const p = i * (rows + 1) + k, q = p + rows + 1; ix.push(p, q, p + 1, q, q + 1, p + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4)); g.setIndex(ix); return g;
}
/** 一道閃電：兩片互相垂直的鋸齒帶子，高度 1 */
function jag(seed: number, wide: number) {
  const v: number[] = [], n = 9, at = (i: number, k: number) => (i === 0 ? 0 : Math.sin(seed * 9.7 + i * 4.3 + k * 2.1) * 0.055);
  const quad = (a: number[], b: number[], w: number) => { for (const [dx, dz] of [[w, 0], [0, w]]) v.push(a[0] - dx, a[1], a[2] - dz, a[0] + dx, a[1], a[2] + dz, b[0] + dx, b[1], b[2] + dz, a[0] - dx, a[1], a[2] - dz, b[0] + dx, b[1], b[2] + dz, b[0] - dx, b[1], b[2] - dz); };
  const p = Array.from({ length: n + 1 }, (_, i) => [at(i, 0), i / n, at(i, 1)]);
  for (let i = 0; i < n; i++) quad(p[i], p[i + 1], 0.012 * wide);
  for (const i of [3, 5, 6]) { const s = i % 2 ? 1 : -1, m = [p[i][0] + s * 0.07, p[i][1] - 0.07, p[i][2] + 0.03]; quad(p[i], m, 0.007 * wide); quad(m, [m[0] + s * 0.04, m[1] - 0.09, m[2]], 0.005 * wide); }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
}
export const GEO = {
  jags: [1, 2, 3, 4].map((i) => jag(i, 1)), halos: [1, 2, 3, 4].map((i) => jag(i, 3.2)),
  /** 揮砍的刀光：外緣亮、內側淡出，+z 為前方 */
  arc: fade(new THREE.RingGeometry(0.45, 1, 20, 4, Math.PI / 2 - CONE, CONE * 2).rotateX(Math.PI / 2), (x, _y, z) => ((Math.hypot(x, z) - 0.45) / 0.55) ** 1.5 * (0.35 + 0.65 * (Math.atan2(x, z) / CONE + 1) / 2)),
  wall: fade(new THREE.CylinderGeometry(1, 1, 1, 56, 4, true).translate(0, 0.5, 0), (_x, y) => (1 - y) ** 1.6),
  beam: fade(new THREE.CylinderGeometry(1, 1, 1, 14, 4, true).translate(0, 0.5, 0), (_x, y) => 1 - y),
  halo: fade(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), () => 1),
  streak: fade(new THREE.PlaneGeometry(1, 1, 4, 8).rotateX(-Math.PI / 2).translate(0, 0, 0.5), (x, _y, z) => (1 - Math.abs(x) * 2) * z),
  crack: (() => { // 向外放射的鋸齒裂痕
    const v: number[] = [];
    for (let i = 0; i < 9; i++) {
      let a = i / 9 * TAU + (i % 2) * 0.2, r = 0.12, w = 0.055;
      for (let k = 0; k < 4; k++) {
        const b = a + ((i * 7 + k * 5) % 3 - 1) * 0.16, q = r + 0.13 + ((i + k) % 3) * 0.035, u = w * 0.62, s = (an: number, ra: number, o: number) => [Math.sin(an) * ra + Math.cos(an) * o, 0, Math.cos(an) * ra - Math.sin(an) * o];
        v.push(...s(a, r, -w), ...s(a, r, w), ...s(b, q, u), ...s(a, r, -w), ...s(b, q, u), ...s(b, q, -u)); a = b; r = q; w = u;
      }
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  })(),
  rock: new THREE.DodecahedronGeometry(0.62), ball: new THREE.IcosahedronGeometry(0.42, 1), sword: new THREE.ConeGeometry(0.16, 2.1, 4).rotateX(Math.PI), box: new THREE.BoxGeometry(0.75, 0.75, 0.75), spike: new THREE.ConeGeometry(0.42, 1, 6).translate(0, 0.5, 0),
  bit: new THREE.TetrahedronGeometry(0.16),
};
/** 飛行道具的外形，依風格替換原本的箭 */
const SHOT: Partial<Record<MoveLook, THREE.BufferGeometry>> = {
  card: new THREE.BoxGeometry(0.34, 0.03, 0.5), sword: new THREE.ConeGeometry(0.1, 1.2, 4).rotateX(Math.PI / 2), star: new THREE.OctahedronGeometry(0.24), ghost: new THREE.ConeGeometry(0.1, 0.9, 5).rotateX(Math.PI / 2),
  bat: new THREE.ConeGeometry(0.42, 0.28, 3).rotateX(Math.PI / 2), feather: new THREE.ConeGeometry(0.12, 0.8, 3).rotateX(Math.PI / 2), rock: new THREE.ConeGeometry(0.17, 0.85, 5).rotateX(Math.PI / 2),
};
const SHOT_MAT = new Map<MoveLook, Basic>();
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** 首領招式的特效：柔光粒子與碎片各只用一次繪製，其餘為短暫的光圈、光柱 */
export class BossFx {
  private g: { view: Stage };
  private dots: Dot[] = [];
  private bits: Bit[] = [];
  private pieces: Piece[] = [];
  private auras: { at: { x: number; z: number; hp: number }; l: Look; t: number; big: number; due: number }[] = [];
  private tails: { s: { x: number; z: number; mesh: THREE.Object3D }; l: Look }[] = [];
  private pos = new Float32Array(MAX * 3); private col = new Float32Array(MAX * 4); private siz = new Float32Array(MAX);
  private pts: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private chunk = new THREE.InstancedMesh(GEO.bit, new THREE.MeshLambertMaterial(), BITS);
  private m = new THREE.Object3D();
  constructor(g0: { view: Stage }) {
    this.g = g0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.siz, 1)); g.setDrawRange(0, 0);
    this.pts = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { h: { value: 600 } },
      vertexShader: 'attribute vec4 tint; attribute float size; uniform float h; varying vec4 c; void main() { c = tint; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(256.0, size * projectionMatrix[1][1] * h / gl_Position.w); }',
      fragmentShader: 'varying vec4 c; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(0.15, 1.0, d); if (a < 0.01) discard; gl_FragColor = vec4(c.rgb + 0.35 * (1.0 - smoothstep(0.0, 0.45, d)), a * c.a); \n#include <colorspace_fragment>\n }',
    }));
    this.pts.frustumCulled = this.chunk.frustumCulled = false; this.pts.renderOrder = 5; this.chunk.count = 0; this.chunk.setColorAt(0, new THREE.Color('#fff'));
  }
  private get view() { return this.g.view; }
  /** 場上目前的特效數量 */
  get busy() { return this.dots.length + this.bits.length + this.pieces.length + this.auras.length + this.tails.length; }
  clear() {
    for (const p of this.pieces) this.end(p);
    this.dots = []; this.bits = []; this.pieces = []; this.auras = []; this.tails = []; this.pts.removeFromParent(); this.chunk.removeFromParent();
  }
  dispose() { this.clear(); this.pts.geometry.dispose(); this.pts.material.dispose(); (this.chunk.material as THREE.Material).dispose(); this.chunk.dispose(); }
  private end(p: Piece) { p.o.removeFromParent(); for (const m of p.mats) m.dispose(); }
  many(n: number) { return Math.max(1, Math.round(n * (DENSE[this.view.quality] ?? 0.35))); }
  dot(x: number, y: number, z: number, vx: number, vy: number, vz: number, sec: number, size: number, c: string, o: { g?: number; grow?: number; a?: number } = {}) {
    if (this.dots.length >= MAX) return;
    this.dots.push({ x, y, z, vx, vy, vz, g: o.g ?? 0, t: 0, all: sec, size, grow: o.grow ?? 0, a: o.a ?? 0.9, c: new THREE.Color(c) });
  }
  shard(x: number, y: number, z: number, vx: number, vy: number, vz: number, sec: number, s: number, c: string) {
    if (this.bits.length < BITS) this.bits.push({ x, y, z, vx, vy, vz, t: 0, all: sec, s, r: Math.random() * TAU, c: new THREE.Color(c) });
  }
  /** 附魔命中：火星般的小光點往四周噴散 */
  spark(x: number, z: number, c: string, n: number) {
    for (let i = this.many(n); i > 0; i--) { const a = Math.random() * TAU, v = rnd(1, 3); this.dot(x, rnd(0.8, 1.3), z, Math.sin(a) * v, rnd(1, 3), Math.cos(a) * v, rnd(0.3, 0.55), rnd(0.3, 0.55), i % 3 ? c : '#ffffff', { g: 5 }); }
  }
  /** 兩點間的光弧；drift 為飄向終點的靈魂，否則是停在原地閃爍的電弧 */
  arc(x1: number, z1: number, x2: number, z2: number, c: string, drift = false) {
    const n = Math.max(5, this.many(drift ? 12 : 18)), dx = x2 - x1, dz = z2 - z1;
    for (let i = 0; i <= n; i++) {
      const k = i / n, j = () => (Math.random() - 0.5) * (drift ? 0.5 : 0.28), sec = drift ? 0.35 + k * 0.35 : 0.3;
      if (drift) this.dot(x1 + j(), 1 + j(), z1 + j(), dx / sec, 0.4, dz / sec, sec, 0.5, i % 3 ? c : '#ffffff');
      else this.dot(x1 + dx * k + j(), 1.1 + j(), z1 + dz * k + j(), 0, 0, 0, sec, i % 2 ? 0.55 : 0.3, i % 2 ? c : '#ffffff', { a: 1 });
    }
  }
  basic(color: string, opacity: number, shaded = true) { return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, vertexColors: shaded, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }); }
  piece(g: THREE.BufferGeometry, mat: THREE.Material, life: number, step: (o: THREE.Mesh, f: number) => void): Piece {
    if (this.pieces.length > 140) this.kill(this.pieces[0]); // 同時太多時先收掉最舊的
    const o = new THREE.Mesh(g, mat), p: Piece = { o, t: 0, life, step: (f) => step(o, f), mats: [mat] };
    o.renderOrder = 4; step(o, 0); this.view.world.add(o); this.pieces.push(p); return p;
  }

  /** 閃電劈下 */
  bolt(x: number, z: number, hot: string, main: string, wide = 1) {
    const i = Math.floor(Math.random() * GEO.jags.length), a = this.basic(hot, 1, false), b = this.basic(main, 0.5, false), turn = Math.random() * TAU, blink = (f: number) => (f > 0.3 && f < 0.42 ? 0.25 : 1) * (1 - f * f);
    this.piece(GEO.jags[i], a, 0.26, (o, f) => { o.position.set(x, 0, z); o.rotation.y = turn; o.scale.set(9 * wide, 11, 9 * wide); a.opacity = blink(f); });
    this.piece(GEO.halos[i], b, 0.3, (o, f) => { o.position.set(x, 0, z); o.rotation.y = turn; o.scale.set(9 * wide, 11, 9 * wide); b.opacity = 0.45 * blink(f); });
  }
  /** 蓄力：光點往身上聚集，腳下亮起光暈 */
  charge(at: { x: number; z: number; hp: number }, look: MoveLook, sec: number, big: number) {
    const l = LOOKS[look]; this.auras.push({ at, l, t: sec, big, due: 0 });
    const m = this.basic(l.main, 0);
    this.piece(GEO.halo, m, sec, (o, f) => { o.position.set(at.x, 0.07, at.z); o.scale.setScalar(big * (1.5 - f * 0.6)); m.opacity = at.hp > 0 ? 0.35 * f : 0; });
  }
  /** 落地爆開：光柱、碎片、煙塵與裂痕 */
  burst(x: number, z: number, r: number, look: MoveLook) {
    const l = LOOKS[look], glow = this.basic(l.hot, 0.8), ring = this.basic(l.main, 0.9), crack = this.basic(l.main, 0.85, false);
    this.piece(GEO.beam, glow, 0.28, (o, f) => { o.position.set(x, 0, z); o.scale.set(r * 0.42 * (1 - f * 0.5), 1 + r * 0.9 * (1 - f), r * 0.42 * (1 - f * 0.5)); glow.opacity = 0.7 * (1 - f); });
    this.piece(GEO.wall, ring, 0.45, (o, f) => { const s = r * (0.25 + 0.85 * (1 - (1 - f) ** 2)); o.position.set(x, 0.05, z); o.scale.set(s, 0.9 * (1 - f) + 0.05, s); ring.opacity = 0.9 * (1 - f); });
    if (r > 2.4 || !l.float) this.piece(GEO.crack, crack, 1.1, (o, f) => { o.position.set(x, 0.08, z); o.rotation.y = x + z; o.scale.setScalar(r * Math.min(1, 0.5 + f * 6)); crack.opacity = 0.75 * (1 - f) ** 1.3; });
    for (let i = this.many(9 + r * 4); i > 0; i--) { const a = Math.random() * TAU, v = rnd(1.5, 3 + r * 1.3); this.dot(x + Math.sin(a) * 0.3, rnd(0.1, 0.6), z + Math.cos(a) * 0.3, Math.sin(a) * v, rnd(1, l.float ? 3.5 : 5), Math.cos(a) * v, rnd(0.35, 0.75), rnd(0.35, 0.75), Math.random() < 0.4 ? l.hot : l.main, { g: l.float ? -0.5 : 9 }); }
    for (let i = this.many(4 + r); i > 0; i--) { const a = Math.random() * TAU, v = rnd(0.8, 1.8); this.dot(x, 0.3, z, Math.sin(a) * v * r * 0.7, rnd(0.2, 0.8), Math.cos(a) * v * r * 0.7, rnd(0.6, 1), 0.9, l.bit, { grow: 1.6, a: 0.35 }); }
    for (let i = this.many(5 + r * 2.5); i > 0; i--) { const a = Math.random() * TAU, v = rnd(1.5, 2 + r); this.shard(x, 0.3, z, Math.sin(a) * v, rnd(3, 7), Math.cos(a) * v, rnd(0.6, 1), rnd(0.7, 1.8), l.bit); }
  }
  /** 扇形：揮砍畫出刀光，噴吐則噴出一道粒子 */
  cone(x: number, z: number, a: number, r: number, look: MoveLook) {
    const l = LOOKS[look];
    if (look === 'sound') { // 音波一層層往前推
      for (let i = 0; i < 4; i++) { const m = this.basic(l.hot, 0), p = this.piece(GEO.arc, m, 0.55 + i * 0.13, (o, f) => { const k = Math.max(0, (f * (0.55 + i * 0.13) - i * 0.13) / 0.55); o.position.set(x, 1.1, z); o.rotation.y = a; o.scale.set(r * k, 1, r * k); o.visible = k > 0.02; m.opacity = 0.85 * (1 - k); }); p.o.renderOrder = 5; }
      return;
    }
    if (!l.breath) {
      const m = this.basic(l.hot, 0.95), n = this.basic(l.main, 0.6);
      this.piece(GEO.arc, m, 0.32, (o, f) => { o.position.set(x, 0.95, z); o.rotation.y = a - 0.7 + 1.4 * (1 - (1 - f) ** 3); o.scale.setScalar(r); m.opacity = 0.95 * (1 - f * f); });
      this.piece(GEO.arc, n, 0.5, (o, f) => { o.position.set(x, 0.9, z); o.rotation.y = a - 0.9 + 1.5 * (1 - (1 - f) ** 2); o.scale.setScalar(r * 0.94); n.opacity = 0.6 * (1 - f); });
    }
    const all = this.many(l.breath ? 80 : 20);
    for (let i = 0; i < all; i++) {
      const b = a + rnd(-CONE, CONE) * 0.95, far = l.breath ? rnd(0.25, 1) : 1, v = r / 0.5 * far, from = l.breath ? 0.6 : r * rnd(0.5, 0.95);
      if (l.breath) this.dot(x + Math.sin(b) * from, rnd(0.7, 1.4), z + Math.cos(b) * from, Math.sin(b) * v, rnd(-0.6, 0.9), Math.cos(b) * v, rnd(0.4, 0.6), rnd(0.5, 0.8), i % 3 ? l.main : l.hot, { grow: 1.8, a: 0.75 });
      else this.dot(x + Math.sin(b) * from, rnd(0.4, 1.2), z + Math.cos(b) * from, Math.cos(b) * 5, rnd(0, 2), -Math.sin(b) * 5, rnd(0.2, 0.4), rnd(0.2, 0.4), i % 3 ? l.main : l.hot);
    }
  }
  /** 標示期間就看得到落下物，倒數結束剛好著地；從地底冒出的則在最後一刻竄出 */
  drop(x: number, z: number, r: number, look: MoveLook, sec: number): Handle {
    const l = LOOKS[look], kind = l.fall ?? 'ball';
    if (kind === 'beam') { // 先是一條細線瞄準
      const m = this.basic(l.main, 0.3), p = this.piece(GEO.beam, m, sec, (o, f) => { o.position.set(x, 0, z); o.scale.set(0.05 + 0.1 * f, 14, 0.05 + 0.1 * f); m.opacity = 0.25 + 0.5 * f; });
      return { stop: () => this.kill(p) };
    }
    if (l.up) {
      let due = 0; const m = new THREE.MeshBasicMaterial({ visible: false }), p = this.piece(GEO.halo, m, sec, (_o, f) => { if (f * sec < due) return; due += 0.09; const a = Math.random() * TAU, q = rnd(0, r * 0.7); this.dot(x + Math.sin(a) * q, 0.1, z + Math.cos(a) * q, 0, rnd(0.6, 1.6), 0, 0.5, rnd(0.2, 0.45), l.main); });
      return { stop: () => this.kill(p) };
    }
    const fall = Math.min(0.7, sec), wait = 1 - fall / sec, big = r / 2.1, m = new THREE.MeshBasicMaterial({ color: kind === 'rock' || kind === 'box' || kind === 'sword' || look === 'cannon' ? l.bit : l.main }); let due = 0;
    const p = this.piece(GEO[kind] as THREE.BufferGeometry, m, sec, (o, f) => {
      const k = Math.max(0, (f - wait) / (1 - wait)), y = 13 * (1 - k * k) + 0.3; o.visible = k > 0; o.position.set(x + (1 - k) * 2.2, y, z - (1 - k) * 2.2); o.scale.setScalar(big);
      if (kind !== 'sword') { o.rotation.x = k * 7; o.rotation.z = k * 5; }
      if (k > due) { due = k + 0.05; this.dot(o.position.x, y + 0.3, o.position.z, 0, 0.5, 0, 0.35, 0.75 * big, l.hot === '#ffffff' ? l.main : l.hot, { a: 0.7 }); }
    });
    return { stop: () => this.kill(p) };
  }
  private kill(p: Piece) { const i = this.pieces.indexOf(p); if (i >= 0) { this.pieces.splice(i, 1); this.end(p); } }
  /** 落下物著地或從地底竄出 */
  land(x: number, z: number, r: number, look: MoveLook) {
    const l = LOOKS[look]; this.burst(x, z, r, look);
    if (l.fall === 'beam') { const m = this.basic(l.hot, 0.95), n = this.basic(l.main, 0.6); this.piece(GEO.beam, m, 0.35, (o, f) => { o.position.set(x, 0, z); o.scale.set(r * 0.25 * (1 - f), 16, r * 0.25 * (1 - f)); m.opacity = 1 - f; }); this.piece(GEO.beam, n, 0.45, (o, f) => { o.position.set(x, 0, z); o.scale.set(r * 0.5 * (1 - f), 16, r * 0.5 * (1 - f)); n.opacity = 0.55 * (1 - f); }); }
    if (l.up) this.spikes(x, z, r * 0.5, l, 4);
    if (look === 'firework') for (const c of ['#5ad8ff', '#ffe05a', '#7aff8a']) for (let i = this.many(6); i > 0; i--) { const a = Math.random() * TAU, v = rnd(2, 5); this.dot(x, 1, z, Math.sin(a) * v, rnd(2, 5), Math.cos(a) * v, rnd(0.5, 0.9), 0.35, c, { g: 5 }); }
  }
  private spikes(x: number, z: number, spread: number, l: Look, n: number) {
    for (let i = 0; i < n; i++) { const a = i / n * TAU + x, q = i ? spread : 0, h = i ? rnd(0.9, 1.5) : 2.2, m = this.basic(i % 2 ? l.main : l.bit, 0.9, false); this.piece(GEO.spike, m, 0.75, (o, f) => { const up = f < 0.15 ? f / 0.15 : f > 0.6 ? (1 - f) / 0.4 : 1; o.position.set(x + Math.sin(a) * q, 0, z + Math.cos(a) * q); o.rotation.set(Math.cos(a) * 0.25 * (i ? 1 : 0), 0, -Math.sin(a) * 0.25 * (i ? 1 : 0)); o.scale.set(1, Math.max(0.01, h * up), 1); }); }
  }
  /** 直線突進：地上的光軌與沿路揚起的粒子 */
  line(x: number, z: number, tx: number, tz: number, look: MoveLook) {
    const l = LOOKS[look], a = Math.atan2(tx - x, tz - z), len = Math.max(0.5, Math.hypot(tx - x, tz - z)), m = this.basic(l.main, 0.85), n = this.basic(l.hot, 0.95);
    this.piece(GEO.streak, m, 0.55, (o, f) => { o.position.set(x, 0.12, z); o.rotation.y = a; o.scale.set(2.2 * (1 - f * 0.4), 1, len); m.opacity = 0.85 * (1 - f); });
    this.piece(GEO.streak, n, 0.35, (o, f) => { o.position.set(x, 1, z); o.rotation.y = a; o.scale.set(look === 'laser' ? 1.3 * (1 - f) : 0.8 * (1 - f), 1, len); n.opacity = 1 - f; });
    if (look === 'ice') for (let d = 1.5; d < len; d += 1.7) this.spikes(x + Math.sin(a) * d, z + Math.cos(a) * d, 0.7, l, 2);
    for (let i = this.many(len * 4); i > 0; i--) { const d = Math.random() * len, s = rnd(-0.7, 0.7), px = x + Math.sin(a) * d + Math.cos(a) * s, pz = z + Math.cos(a) * d - Math.sin(a) * s; this.dot(px, rnd(0.1, 1.2), pz, Math.cos(a) * s * 3, rnd(0.5, 2.5), -Math.sin(a) * s * 3, rnd(0.3, 0.7), rnd(0.35, 0.7), i % 3 ? l.main : l.hot, { grow: 0.6, a: 0.7 }); }
    for (let i = this.many(len); i > 0; i--) { const d = Math.random() * len; this.shard(x + Math.sin(a) * d, 0.2, z + Math.cos(a) * d, rnd(-2, 2), rnd(2, 5), rnd(-2, 2), rnd(0.5, 0.8), rnd(0.6, 1.3), l.bit); }
  }
  /** 瞬移：原地留下一團煙與往上收的光柱 */
  vanish(x: number, z: number, look: MoveLook) {
    const l = LOOKS[look], m = this.basic(l.main, 0.8);
    this.piece(GEO.beam, m, 0.4, (o, f) => { o.position.set(x, 0, z); o.scale.set(0.9 * (1 - f), 2 + f * 4, 0.9 * (1 - f)); m.opacity = 0.8 * (1 - f); });
    for (let i = this.many(22); i > 0; i--) { const a = Math.random() * TAU, v = rnd(0.5, 2.2); this.dot(x, rnd(0.2, 2), z, Math.sin(a) * v, rnd(0.2, 1.4), Math.cos(a) * v, rnd(0.5, 1), rnd(0.6, 1), i % 3 ? l.bit : l.main, { grow: 1.2, a: 0.65 }); }
  }
  /** 震波的光牆，掛在判定用的圓圈下，大小與判定一致 */
  wall(ring: THREE.Mesh, look: MoveLook) { const l = LOOKS[look], w = new THREE.Mesh(GEO.wall, this.basic(l.main, 0.8)); w.renderOrder = 4; ring.add(w); (ring.material as Basic).color.set(l.hot); return w; }
  /** 光牆每幀更新：越往外越矮，邊緣灑落粒子 */
  roll(w: THREE.Mesh, x: number, z: number, r: number, max: number, dt: number, look: MoveLook) {
    const f = r / max, l = LOOKS[look]; w.scale.y = (2.3 * (1 - f) + 0.4) / r; (w.material as Basic).opacity = 0.85 * (1 - f * 0.75);
    for (let n = 60 * dt * (DENSE[this.view.quality] ?? 0.35) + Math.random(); n >= 1; n--) { const a = Math.random() * TAU; this.dot(x + Math.sin(a) * r, rnd(0.1, 0.9), z + Math.cos(a) * r, Math.sin(a) * 3, rnd(0.5, 2), Math.cos(a) * 3, rnd(0.25, 0.5), rnd(0.3, 0.6), Math.random() < 0.4 ? l.hot : l.main); }
  }
  /** 飛行道具換成對應外形並拖出尾光 */
  tail(s: { x: number; z: number; mesh: THREE.Object3D }, look: MoveLook) {
    const g = SHOT[look], o = s.mesh as THREE.Mesh; let m = SHOT_MAT.get(look); if (!m) SHOT_MAT.set(look, m = new THREE.MeshBasicMaterial({ color: ['card', 'sword', 'ghost', 'star'].includes(look) ? LOOKS[look].bit : LOOKS[look].main }));
    if (g) { o.geometry = g; o.material = m; } this.tails.push({ s, l: LOOKS[look] });
  }
  /** 衝撞揚起的塵土 */
  dust(x: number, z: number, dt: number) { for (let n = 40 * dt * (DENSE[this.view.quality] ?? 0.35) + Math.random(); n >= 1; n--) this.dot(x + rnd(-0.5, 0.5), 0.2, z + rnd(-0.5, 0.5), rnd(-0.6, 0.6), rnd(0.3, 1.2), rnd(-0.6, 0.6), rnd(0.4, 0.8), 0.6, '#b09a7a', { grow: 1.6, a: 0.5 }); }

  update(dt: number) {
    for (const a of [...this.auras]) {
      if ((a.t -= dt) <= 0 || a.at.hp <= 0) { this.auras.splice(this.auras.indexOf(a), 1); continue; }
      if ((a.due -= dt) > 0) continue; a.due = 0.03 / (DENSE[this.view.quality] ?? 0.35);
      const b = Math.random() * TAU, r = a.big * rnd(1.1, 1.8), sec = 0.32, h = a.big * 0.95; this.dot(a.at.x + Math.sin(b) * r, rnd(0.1, h * 1.4), a.at.z + Math.cos(b) * r, -Math.sin(b) * r / sec, (h - 0.6) * 0.8, -Math.cos(b) * r / sec, sec, rnd(0.25, 0.5), Math.random() < 0.4 ? a.l.hot : a.l.main);
    }
    for (const t of [...this.tails]) { if (!t.s.mesh.parent) { this.tails.splice(this.tails.indexOf(t), 1); continue; } this.dot(t.s.x, 1.1, t.s.z, 0, 0.2, 0, 0.28, 0.42, Math.random() < 0.3 ? t.l.hot : t.l.main, { a: 0.7 }); }
    for (const p of [...this.pieces]) { p.t += dt; if (p.t >= p.life) this.kill(p); else p.step(p.t / p.life); }
    if (!this.dots.length && !this.bits.length) { this.pts.visible = this.chunk.visible = false; return; }
    if (!this.pts.parent) this.view.world.add(this.pts, this.chunk);
    this.pts.visible = this.chunk.visible = true;
    this.dots = this.dots.filter((d) => (d.t += dt) < d.all); this.bits = this.bits.filter((b) => (b.t += dt) < b.all);
    const drag = Math.exp(-2 * dt);
    this.dots.forEach((d, i) => {
      d.vy -= d.g * dt; d.vx *= drag; d.vz *= drag; d.x += d.vx * dt; d.y = Math.max(0.05, d.y + d.vy * dt); d.z += d.vz * dt; const f = d.t / d.all;
      this.pos.set([d.x, d.y, d.z], i * 3); this.col.set([d.c.r, d.c.g, d.c.b, d.a * (1 - f) * Math.min(1, f * 8 + 0.3)], i * 4); this.siz[i] = d.size * (1 + d.grow * f);
    });
    const g = this.pts.geometry; g.setDrawRange(0, this.dots.length); for (const k of ['position', 'tint', 'size']) g.getAttribute(k).needsUpdate = true;
    this.pts.material.uniforms.h.value = this.view.renderer.domElement.height / 2;
    this.bits.forEach((b, i) => {
      b.vy -= 16 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < 0.08) { b.y = 0.08; b.vy *= -0.35; b.vx *= 0.6; b.vz *= 0.6; } b.r += dt * 6;
      this.m.position.set(b.x, b.y, b.z); this.m.rotation.set(b.r, b.r * 0.7, 0); this.m.scale.setScalar(b.s * Math.min(1, (1 - b.t / b.all) * 3)); this.m.updateMatrix(); this.chunk.setMatrixAt(i, this.m.matrix); this.chunk.setColorAt(i, b.c);
    });
    this.chunk.count = this.bits.length; this.chunk.instanceMatrix.needsUpdate = true; this.chunk.instanceColor!.needsUpdate = true;
  }
}

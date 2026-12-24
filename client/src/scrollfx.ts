import * as THREE from 'three';
import { sfx } from './audio.ts';
import { GEO } from './bossfx.ts';
import type { Game } from './game.ts';

const HOT = '#fff3c4', MAIN = '#a88cff', DEEP = '#6a3cf0', TAU = Math.PI * 2;
/** 落地動畫的秒數，前半段從光柱裡降下 */
const LAND = 0.9;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function paint(size: number, draw: (c: CanvasRenderingContext2D, r: number) => void) {
  const el = document.createElement('canvas'); el.width = el.height = size;
  const c = el.getContext('2d')!; c.translate(size / 2, size / 2); c.strokeStyle = c.fillStyle = '#fff'; c.lineCap = c.lineJoin = 'round';
  draw(c, size / 2); const t = new THREE.CanvasTexture(el); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** 幾筆直線組成的符文，中心在原點、大小約 1 */
const RUNES = [[0, -5, 0, 5, 0, -5, 3, -2, 0, 0, 3, 3], [-3, 5, -3, -5, -3, -5, 3, 5, 3, 5, 3, -5], [0, 5, 0, -5, -3, -2, 0, -5, 0, -5, 3, -2], [-3, -5, 3, 0, 3, 0, -3, 5, -3, -5, -3, 5], [-3, -4, 3, 4, 3, -4, -3, 4], [-3, 5, 0, -5, 0, -5, 3, 5, -2, 1, 2, 1]];
function rune(c: CanvasRenderingContext2D, i: number, k: number) {
  const r = RUNES[i % RUNES.length]; c.beginPath();
  for (let j = 0; j < r.length; j += 4) { c.moveTo(r[j] * k, r[j + 1] * k); c.lineTo(r[j + 2] * k, r[j + 3] * k); }
  c.stroke();
}
const house = (c: CanvasRenderingContext2D, k: number) => { c.beginPath(); c.moveTo(-6 * k, 0); c.lineTo(0, -6 * k); c.lineTo(6 * k, 0); c.moveTo(-4 * k, -1.5 * k); c.lineTo(-4 * k, 6 * k); c.lineTo(4 * k, 6 * k); c.lineTo(4 * k, -1.5 * k); c.moveTo(-1.2 * k, 6 * k); c.lineTo(-1.2 * k, 2 * k); c.lineTo(1.2 * k, 2 * k); c.lineTo(1.2 * k, 6 * k); c.stroke(); };
const circle = (c: CanvasRenderingContext2D, r: number) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); };

/** 回家捲軸：展開卷軸與魔法陣、化成光柱離開、在避難所落地 */
export class ScrollFx {
  private g: Game;
  private box = new THREE.Group();
  private outer: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private inner: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private bar: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private wall: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private glow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private paper = new THREE.Group();
  private sheet: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private rods: THREE.Mesh[];
  private runes: THREE.Sprite[];
  private flash = document.createElement('div');
  private lit = 0;
  private t = 0;
  private due = 0;
  private land = 0;
  private hit = false;
  constructor(g: Game) {
    this.g = g;
    const mat = (map: THREE.Texture | null, color: string, shaded = false) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, vertexColors: shaded, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), put = <T extends THREE.Object3D>(o: T, order = 3) => { o.renderOrder = order; this.box.add(o); return o; };
    this.glow = put(new THREE.Mesh(GEO.halo, mat(null, DEEP, true)), 2);
    this.outer = put(new THREE.Mesh(flat, mat(paint(512, (c, r) => { c.lineWidth = 7; circle(c, r - 8); c.lineWidth = 3; circle(c, r - 20); circle(c, r - 66); c.lineWidth = 5; for (let i = 0; i < 18; i++) { c.save(); c.rotate(i / 18 * TAU); c.translate(0, -(r - 43)); rune(c, i, 3.1); c.restore(); } }), '#d8c8ff')));
    this.inner = put(new THREE.Mesh(flat, mat(paint(512, (c, r) => { c.lineWidth = 5; const q = r - 74; circle(c, q); for (const s of [0, 1]) { c.beginPath(); for (let i = 0; i < 3; i++) { const a = (i / 3 + s / 6) * TAU; c.lineTo(Math.sin(a) * q, Math.cos(a) * q); } c.closePath(); c.stroke(); } circle(c, q * 0.5); c.lineWidth = 7; house(c, 8); }), HOT)));
    this.bar = put(new THREE.Mesh(new THREE.RingGeometry(1.03, 1.1, 72).rotateX(-Math.PI / 2), mat(null, '#ffd76a')));
    this.wall = put(new THREE.Mesh(GEO.wall, mat(null, MAIN, true)), 4);
    this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat(paint(256, (c, r) => { c.fillStyle = '#efdcae'; c.fillRect(-r, -r, r * 2, r * 2); c.strokeStyle = '#7a4fd0'; c.lineWidth = 12; house(c, 11); c.lineWidth = 6; for (let i = 0; i < 6; i++) { c.save(); c.translate(i < 3 ? -98 : 98, (i % 3 - 1) * 62); rune(c, i, 3.6); c.restore(); } }), '#ffffff'));
    this.sheet.renderOrder = 6;
    const wood = mat(null, '#a8743a'); wood.opacity = 1;
    this.rods = [0, 1].map(() => { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.86, 8), wood); o.renderOrder = 7; this.paper.add(o); return o; });
    this.paper.add(this.sheet); this.box.add(this.paper);
    this.runes = RUNES.map((_, i) => put(new THREE.Sprite(new THREE.SpriteMaterial({ map: paint(64, (c) => { c.lineWidth = 6; rune(c, i, 5); }), color: i % 2 ? HOT : '#c4b0ff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false })), 6));
    this.flash.id = 'warpflash'; document.body.append(this.flash);
  }
  /** 開始施放 */
  start() { this.end(); this.t = 0; this.due = 0; this.g.view.world.add(this.box); sfx.unroll(); }
  private end() { this.box.removeFromParent(); this.land = 0; this.g.actor.root.scale.setScalar(1); }
  /** 被打斷：魔法陣碎裂，卷軸收起 */
  stop() {
    const { x, z } = this.g.p, fx = this.g.moves.fx; this.end(); this.lit = 0; this.flash.style.opacity = '0'; sfx.fizzle();
    for (let i = fx.many(26); i > 0; i--) { const a = Math.random() * TAU, r = 0.6 + Math.random(); fx.shard(x + Math.sin(a) * r, 0.2, z + Math.cos(a) * r, Math.sin(a) * 2.4, 2 + Math.random() * 2.5, Math.cos(a) * 2.4, 0.7, 0.8, i % 2 ? MAIN : DEEP); }
  }
  /** 已在避難所：光柱落下 */
  arrive() {
    this.end(); this.land = LAND; this.hit = false; this.lit = 1; sfx.land();
    const { x, z } = this.g.p, fx = this.g.moves.fx, m = fx.basic(MAIN, 0.9), n = fx.basic(HOT, 1);
    for (const [q, w] of [[m, 1.05], [n, 0.5]] as const) fx.piece(GEO.beam, q, LAND, (o, f) => { o.position.set(x, 0, z); const k = w * (f < 0.5 ? 1 : 1 - (f - 0.5) * 2) + 0.01; o.scale.set(k, 14, k); q.opacity = 0.9 * (1 - f ** 3); });
  }
  /** 每秒一次的脈動 */
  pulse(k: number) { this.g.powers.wave(k % 2 ? '#ffe9a0' : MAIN, 2.4 + k * 0.5); sfx.chime(k); }
  /** 排在角色動作之後呼叫；left 為剩餘秒數，沒有在施放時是 null */
  update(dt: number, left: number | null) {
    const g = this.g, { x, z } = g.p, fx = g.moves.fx, root = g.actor.root;
    if (left !== null) {
      this.t += dt; const t = this.t, f = Math.min(1, t / 3), open = Math.min(1, t / 0.45), pop = 1 - (1 - open) ** 3, up = Math.max(0, 1 - left / 0.45), size = 1.75 * (0.3 + 0.7 * pop) * (1 - up * 0.35);
      this.box.position.set(x, 0, z);
      this.outer.position.y = 0.13; this.outer.scale.setScalar(size); this.outer.rotation.y = t * (0.5 + f * 1.6); this.outer.material.opacity = pop * 0.95;
      this.inner.position.y = 0.14; this.inner.scale.setScalar(size); this.inner.rotation.y = -t * (0.35 + f * 1.1); this.inner.material.opacity = pop * (0.55 + 0.45 * f);
      this.bar.position.y = 0.135; this.bar.scale.setScalar(size); this.bar.geometry.setDrawRange(0, Math.round(f * 72) * 6); this.bar.material.opacity = 0.95;
      this.glow.position.y = 0.11; this.glow.scale.setScalar(size * 1.35); this.glow.material.opacity = pop * (0.4 + 0.25 * f + Math.sin(t * 7) * 0.06);
      this.wall.position.y = 0.12; this.wall.scale.set(size * 0.96, 0.3 + f * f * 3.2 + up * 5, size * 0.96); this.wall.material.opacity = 0.2 + f * 0.5;
      // 卷軸浮在頭上，面向鏡頭，往兩側展開；最後捲入光裡
      const w = 0.12 + 1.05 * pop, fade = 1 - up;
      this.paper.visible = fade > 0; this.paper.position.set(0, 3.15 + Math.sin(t * 2.4) * 0.07 + up * 1.5, 0); this.paper.quaternion.copy(g.view.camera.quaternion); this.paper.scale.setScalar(Math.max(0.01, fade * 1.5));
      this.sheet.scale.set(w, 0.7, 1); this.sheet.material.opacity = 1; this.rods.forEach((o, i) => o.position.set((i ? 0.5 : -0.5) * w, 0, 0.01));
      this.runes.forEach((o, i) => { const a = t * (1.5 + f * 2.4) + i / this.runes.length * TAU, h = (t * 0.45 + i * 0.37) % 1, r = 1.35 - f * 0.45; o.position.set(Math.sin(a) * r, 0.35 + h * 2, Math.cos(a) * r); o.scale.setScalar(0.42); o.material.opacity = pop * Math.sin(h * Math.PI); });
      if ((this.due -= dt) <= 0) {
        this.due = 0.05;
        for (let i = fx.many(1 + f * 3); i > 0; i--) { const a = Math.random() * TAU, r = 1.9 + Math.random() * 0.8, s = 0.65; fx.dot(x + Math.sin(a) * r, 0.2, z + Math.cos(a) * r, -Math.sin(a) * r / s, 1.6 + Math.random() * 1.2, -Math.cos(a) * r / s, s, 0.3 + Math.random() * 0.3, i % 2 ? MAIN : HOT); }
      }
      // 先微微浮起，最後半秒拉長成一道光
      root.position.y = f * f * 0.35 + up * up * 3; root.scale.set(1 - up * 0.85, 1 + up * 1.1, 1 - up * 0.85);
      this.lit = up * up;
    } else if (this.land > 0) {
      this.land -= dt; const k = Math.min(1, (LAND - this.land) / 0.4), y = (1 - k * k) * 5;
      root.position.y = y; root.scale.set(0.3 + 0.7 * k, 1.6 - 0.6 * k, 0.3 + 0.7 * k);
      if (k >= 1 && !this.hit) {
        this.hit = true; g.powers.wave('#ffe9a0', 3.4); g.powers.wave(MAIN, 2.2); if (!still()) g.view.shake = Math.max(g.view.shake, 0.35);
        const m = fx.basic(MAIN, 0.8), s = this.inner.material.map;
        fx.piece(GEO.wall, m, 0.5, (o, f) => { const r = 0.5 + 2.6 * (1 - (1 - f) ** 2); o.position.set(x, 0.06, z); o.scale.set(r, 0.9 * (1 - f) + 0.03, r); m.opacity = 0.85 * (1 - f); });
        const mark = new THREE.MeshBasicMaterial({ map: s, color: HOT, transparent: true, depthWrite: false, toneMapped: false, fog: false });
        fx.piece(this.inner.geometry, mark, 1.6, (o, f) => { o.position.set(x, 0.14, z); o.rotation.y = f * 0.9; o.scale.setScalar(1.7 + f * 0.3); mark.opacity = 1 - f; });
        for (let i = fx.many(34); i > 0; i--) { const a = Math.random() * TAU, v = 1 + Math.random() * 3; fx.dot(x, 0.4, z, Math.sin(a) * v, 1 + Math.random() * 3, Math.cos(a) * v, 0.6 + Math.random() * 0.5, 0.35 + Math.random() * 0.3, i % 3 ? HOT : MAIN, { g: 3 }); }
      }
      if (this.land <= 0) { root.position.y = 0; root.scale.setScalar(1); }
    }
    if (left === null && this.lit > 0) this.lit = Math.max(0, this.lit - dt * 1.8);
    this.flash.style.opacity = String(this.lit * (still() ? 0.3 : 0.85));
  }
}

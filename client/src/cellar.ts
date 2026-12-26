import * as THREE from 'three';
import { CELLAR_X, cellarSize, hatchOf, LADDER, underground } from '../../shared/cellar.ts';
import { BUILDS } from '../../shared/recipes.ts';
import { sfx } from './audio.ts';
import type { Extra, Mark, Spot } from './extra.ts';
import type { Game } from './game.ts';
import { box, CRAFT, merge, mesh } from './models.ts';
import type { Part } from './models.ts';
import type { Collider } from './physics.ts';

/** 石板地面、四面土牆與通往地面的木梯；n 為邊長（格） */
function roomGeo(n: number) {
  const s = n * 2, out: Part[] = [box(s + 1, 0.1, s + 1, [s / 2, -0.06, s / 2], '#3a342d')];
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { const c = 0.86 + ((i * 7 + k * 13) % 5) * 0.05; out.push(box(1.94, 0.04, 1.94, [i * 2 + 1, 0, k * 2 + 1], new THREE.Color('#77705f').multiplyScalar(c).getStyle())); }
  for (const [x, z, w, d] of [[s / 2, -0.25, s + 1, 0.5], [s / 2, s + 0.25, s + 1, 0.5], [-0.25, s / 2, 0.5, s], [s + 0.25, s / 2, 0.5, s]]) out.push(box(w, 1.5, d, [x, 0.7, z], '#5b4c3c'), box(w + 0.08, 0.14, d + 0.08, [x, 1.48, z], '#7d6444'));
  for (let i = 0; i <= n; i += 2) for (const z of [-0.02, s + 0.02]) out.push(box(0.22, 1.75, 0.22, [Math.min(s - 0.1, Math.max(0.1, i * 2)), 0.85, z], '#6d4b28'));
  out.push(...[-0.34, 0.34].map((x) => box(0.09, 2.7, 0.09, [1 + x, 1.3, 0.2], '#a17a4c', [-0.16, 0, 0])), ...Array.from({ length: 7 }, (_, i) => box(0.72, 0.07, 0.09, [1, 0.25 + i * 0.36, 0.36 - i * 0.058], '#c29a63')));
  return merge(out);
}

/** 地下室：上下樓梯、擴建工地與房間的牆 */
export class Basement implements Extra {
  private g: Game; private n = 0; private was = false;
  constructor(g: Game) { this.g = g; }
  private get size() { return this.g.p.zone === 'home' ? cellarSize(this.g.s) : 0; }
  /** 人在地下室 */
  get below() { return this.g.p.zone === 'home' && underground(this.g.p.x); }
  get hatch() { const b = hatchOf(this.g.s); return b ? { x: b.x * 2 + 1, z: b.z * 2 + 1 } : null; }
  load() {
    this.n = 0; this.was = false;
    if (this.g.p.zone === 'home' && underground(this.g.p.x) && !this.size) Object.assign(this.g.p, { x: 0, z: 3 });
    this.sync();
  }
  /** 房間大小改變時重畫 */
  sync() {
    const n = this.size; if (n === this.n) return;
    this.n = n; this.g.drop('cellar');
    if (n) this.g.put('cellar', mesh(roomGeo(n), CRAFT), CELLAR_X * 2, 0);
    this.g.rebuild();
  }
  update() {
    this.sync();
    const b = this.below; if (b === this.was) return;
    this.was = b; this.g.view.dark = b; document.body.classList.toggle('gloom', b && this.g.view.art);
    if (b && this.g.auto.on) this.g.auto.stop('自動採集已關閉');
  }
  go(down: boolean) {
    const g = this.g, h = this.hatch; if (!h || !this.size) return;
    if (g.auto.on) g.auto.stop('自動採集已關閉');
    if (g.panel) g.ui.closePanel();
    g.buildTool = null; g.keys.clear(); sfx.door();
    Object.assign(g.p, down ? { x: LADDER.x, z: LADDER.z + 1.1 } : { x: h.x, z: h.z + 1.3 });
    g.unstick(); if (g.pet) { g.pet.x = g.p.x + 0.8; g.pet.z = g.p.z + 0.6; }
    this.update(); g.view.follow(g.p.x, g.p.z, 0, true); g.ui.dirty();
    if (!g.s.visit) g.ui.save();
  }
  get spots(): Spot[] {
    if (!this.size) return [];
    const g = this.g, h = this.hatch!;
    if (!this.below) return [{ x: h.x, z: h.z, r: 0.9, hint: 'E 走下地下室', use: () => this.go(true) }];
    const b = hatchOf(g.s)!, more = !g.s.visit && (b.lv ?? 0) < BUILDS.cellar.storage!.length;
    return [{ x: LADDER.x, z: LADDER.z, r: 0.7, hint: g.s.horde.wave ? 'E 回到地面（屍潮還在上面！）' : 'E 回到地面', use: () => this.go(false) },
      ...(more ? [{ x: CELLAR_X * 2 + this.n * 2 - 0.4, z: this.n * 2 - 0.4, r: 0.8, hint: 'E 擴建地下室', use: () => g.ui.openPanel({ title: '擴建地下室', build: b, x: g.p.x, z: g.p.z }) }] : [])];
  }
  get marks(): Mark[] { const h = this.hatch; return h && this.size && !this.below ? [{ ...h, name: '地下室', color: '#d8c08a' }] : []; }
  get colliders(): Collider[] {
    if (!this.size) return [];
    const x = CELLAR_X * 2, s = this.size * 2, t = 2;
    return [{ x: x + s / 2, z: -t / 2, w: s + t * 2, d: t, tall: true }, { x: x + s / 2, z: s + t / 2, w: s + t * 2, d: t, tall: true }, { x: x - t / 2, z: s / 2, w: t, d: s, tall: true }, { x: x + s + t / 2, z: s / 2, w: t, d: s, tall: true }];
  }
  /** 在地下室時，一般敵人停在原地；屍潮照樣進攻 */
  holds(e: { id: string }) { return this.below && !e.id.startsWith('horde'); }
  /** 地下室的小地圖 */
  map(c: CanvasRenderingContext2D) {
    const s = this.size * 2, k = 118 / s, at = (x: number, z: number) => [16 + (x - CELLAR_X * 2) * k, 16 + z * k] as const, g = this.g;
    c.fillStyle = '#14110e'; c.fillRect(0, 0, 150, 150); c.fillStyle = '#6d6554'; c.fillRect(16, 16, 118, 118); c.strokeStyle = '#a5834f'; c.lineWidth = 3; c.strokeRect(16, 16, 118, 118);
    c.fillStyle = '#c9a06a'; for (const b of g.s.builds) if (underground(b.x * 2) && BUILDS[b.t].kind === 'furniture') { const [x, y] = at(b.x * 2, b.z * 2); c.fillRect(x + 2, y + 2, 2 * k - 4, 2 * k - 4); }
    const dot = (x: number, z: number, r: number, col: string) => { const [a, b] = at(x, z); c.fillStyle = col; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); };
    dot(LADDER.x, LADDER.z, 5, '#6fe08a'); for (const b of g.s.bags) if (b.zone === 'home' && underground(b.x)) dot(b.x, b.z, b.prize === 1 && performance.now() % 1000 < 550 ? 7 : 3, b.prize ? '#ffd23a' : '#d8b878');
    dot(g.p.x, g.p.z, 4, '#fff');
  }
}

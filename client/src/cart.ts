import * as THREE from 'three';
import { CART, cartFoes, cartPower, cartRow, cartSpeed } from '../../shared/modes.ts';
import { sfx } from './audio.ts';
import type { Extra } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { box, CRAFT, cyl, ico, merge, mesh } from './models.ts';
import type { Part } from './models.ts';

const LANE = CART.lane, HALF = LANE * 1.5 + 0.6, SPAN = 8, CHUNKS = 11, FROM = -36;
const rnd = (i: number) => { const v = Math.sin(i * 91.7 + 4.1) * 43758.5; return v - Math.floor(v); };
const cache = new Map<string, THREE.BufferGeometry>();
const make = (k: string, f: () => Part[]) => { let g = cache.get(k); if (!g) cache.set(k, g = merge(f())); return g; };
/** 一段坑道：三條軌道、枕木、兩側岩壁與支架 */
const tunnel = (i: number) => make(`t${i}`, () => [
  box(SPAN + 0.02, 0.06, HALF * 2 + 1, [0, -0.02, 0], '#3b332d'),
  ...[-1, 0, 1].flatMap((l) => [...[-0.5, 0.5].map((z) => box(SPAN, 0.09, 0.09, [0, 0.12, l * LANE + z], '#9aa1a6')), ...Array.from({ length: 5 }, (_, k) => box(0.3, 0.06, 1.5, [-3.2 + k * 1.6, 0.05, l * LANE], '#5a4028'))]),
  ...[-1, 1].flatMap((s) => Array.from({ length: 5 }, (_, k) => ico(1.05 + rnd(i * 20 + k + s) * 0.5, [-3.4 + k * 1.7, s < 0 ? 0.7 : 0.12, s * (HALF + 1.2)], ['#5a5058', '#4c444c', '#655a5c'][(i + k) % 3], s < 0 ? 1.25 : 0.5, [0, rnd(i + k) * 6, 0]))),
  ...(i % 2 ? [box(0.26, 2.6, 0.26, [0, 1.3, -HALF], '#7a5a38'), box(0.26, 0.9, 0.26, [0, 0.45, HALF], '#7a5a38'), box(0.12, 0.12, 0.3, [0, 1.9, -HALF + 0.25], '#4a4a48'), cyl(0.12, 0.16, 0.26, [0, 1.7, -HALF + 0.4], '#ffc27a', 8)] : []),
]);
const cartGeo = () => make('cart', () => [box(1.7, 0.16, 1.05, [0, 0.3, 0], '#3c4046'), ...[-1, 1].flatMap((k) => [box(1.7, 0.42, 0.1, [0, 0.56, k * 0.55], '#8a4a2c'), box(1.76, 0.08, 0.14, [0, 0.78, k * 0.55], '#5a5f64'), box(0.1, 0.42, 1.1, [k * 0.85, 0.56, 0], '#7a4026'), ...[-0.55, 0.55].map((x) => cyl(0.2, 0.2, 0.1, [x, 0.22, k * 0.5], '#2a2d30', 10, [Math.PI / 2, 0, 0]))]), cyl(0.13, 0.17, 0.24, [0.96, 0.66, 0], '#ffd98a', 8, [0, 0, -Math.PI / 2])]);
const rockGeo = (i: number) => make(`r${i}`, () => (i ? [box(0.5, 1.3, 1.7, [0, 0.65, 0], '#7a5a38'), ...[0.3, 0.75, 1.15].map((y) => box(0.56, 0.12, 1.8, [0, y, 0], '#5a4028')), box(0.58, 0.2, 1.2, [0, 0.95, 0], '#d9a52e')] : [ico(0.85, [0, 0.55, 0], '#7c7078', 0.95), ico(0.5, [0.5, 0.35, 0.45], '#6b6068', 0.9), ico(0.42, [-0.5, 0.3, -0.4], '#8a7e86', 0.9)]));
const oreGeo = () => make('ore', () => [ico(0.36, [0, 0.75, 0], '#ffcf4a', 1.1), ico(0.2, [0.28, 0.6, 0.12], '#ffe28a', 1.1), ico(0.18, [-0.24, 0.58, -0.14], '#ffb82e', 1.1)]);

interface Prop { x: number; lane: number; ore: boolean; o: THREE.Mesh }
/** 礦車追逐：切換三條軌道閃避落石，邊跑邊打退追兵 */
export class CartRun implements Extra {
  /** 跑完的段數 */
  score = 0; hp = CART.hp; ore = 0;
  private g: Game; private lane = 0; private z = 0; private run = 0; private gap = 0; private free = 0; private safe = 0; private latch = false; private seq = 0; private wait = 4; private t = 0;
  private props: Prop[] = []; private parts: THREE.Mesh[] = []; private cart: THREE.Mesh | null = null;
  constructor(g: Game) { this.g = g; }
  get on() { return this.g.s.mode === 'cart'; }
  load() {
    if (!this.on) return; const g = this.g;
    this.parts = Array.from({ length: CHUNKS }, (_, i) => { const o = mesh(tunnel(i % 4), CRAFT); o.position.set(FROM + i * SPAN, 0, 0); g.view.world.add(o); return o; });
    this.cart = mesh(cartGeo(), CRAFT); g.view.world.add(this.cart); this.props = []; this.gap = 26;
  }
  power(id: string) { return cartPower(this.score + 1, id.startsWith('cartb')); }
  get stand() { return this.on ? 0.36 : 0; }
  get hud() {
    if (!this.on) return '';
    return `<small>礦車追逐・第 ${this.score + 1} 段</small>車體 ${'🟧'.repeat(this.hp)}${'⬛'.repeat(CART.hp - this.hp)}<div class="meter"><i style="width:${this.run / CART.leg * 100}%;background:#ffb84a"></i></div><div class="quests">金礦 ${this.ore}/${CART.fix}，集滿修 1 格<br>${Math.round(cartSpeed(this.score) * 3.6)} km/h</div>`;
  }
  private hit(p: Prop) {
    const g = this.g; if (this.safe > 0) return;
    this.hp--; this.safe = CART.safe; sfx.break(); g.view.shake = 1; g.ui.float('撞上了！', g.p.x, g.p.z, 'crit'); g.powers.smoke({ x: p.x, z: p.lane * LANE }, '#8a7a6a');
    if (this.hp === 1) { sfx.alarm(); g.ui.toast('礦車快散了！收集金礦修理', 'bad'); }
    if (this.hp <= 0) { sfx.boom(); g.paused = true; g.ui.closePanel(); g.trial.end(); }
  }
  private row() {
    const g = this.g, r = cartRow(this.score, this.free); this.free = r.free;
    const add = (lane: number, ore: boolean, dx = 0) => { const o = mesh(ore ? oreGeo() : rockGeo(Math.random() < 0.45 ? 1 : 0), CRAFT); o.position.set(48 + dx, 0, lane * LANE); if (!ore) o.rotation.y = 0; g.view.world.add(o); this.props.push({ x: 48 + dx, lane, ore, o }); };
    for (const l of r.block) add(l, false);
    if (r.ore !== null) for (let i = 0; i < 3; i++) add(r.ore, true, (i - 1) * 1.8);
  }
  update(dt: number) {
    if (!this.on) return;
    const g = this.g, p = g.p, v = cartSpeed(this.score); this.t += dt; this.safe -= dt;
    p.food = p.water = p.warm = 100; g.s.time = 12 * 60;
    // 上下（或左右）切換軌道，每按一次換一條
    const [mx, mz] = g.keys.move(), way = Math.abs(mz) > 0.35 ? Math.sign(mz) : Math.abs(mx) > 0.35 ? -Math.sign(mx) : 0;
    if (!way) this.latch = false; else if (!this.latch) { const to = Math.max(-1, Math.min(1, this.lane + way)); this.latch = true; if (to !== this.lane) { this.lane = to; sfx.mine(); } }
    this.z += (this.lane * LANE - this.z) * Math.min(1, dt * 11); p.x = 0; p.z = this.z;
    if (this.cart) { this.cart.position.set(0, Math.sin(this.t * 21) * 0.015, this.z); this.cart.rotation.y = (this.lane * LANE - this.z) * -0.16; this.cart.visible = this.safe <= 0 || Math.floor(this.t * 14) % 2 === 0; }
    for (const o of this.parts) { o.position.x -= v * dt; if (o.position.x < FROM - SPAN) o.position.x += CHUNKS * SPAN; }
    const lights = this.parts.filter((_, i) => i % 4 % 2 === 1).sort((a, b) => Math.abs(a.position.x) - Math.abs(b.position.x));
    g.view.lamps.forEach((l, i) => { const o = lights[i]; l.intensity = o ? 20 : 0; if (o) l.position.set(o.position.x, 1.8, -HALF + 0.9); });
    if ((this.gap -= v * dt) <= 0) { this.gap = v * CART.every; this.row(); }
    for (const q of [...this.props]) {
      q.x -= v * dt; q.o.position.x = q.x; if (q.ore) q.o.rotation.y += dt * 3;
      let gone = q.x < -30;
      if (Math.abs(q.x) < 1.15 && Math.abs(q.lane * LANE - this.z) < LANE * 0.45) {
        gone = true;
        if (q.ore) { sfx.coin(); if (++this.ore >= CART.fix) { this.ore = 0; if (this.hp < CART.hp) { this.hp++; sfx.craft(); g.ui.float('修好 1 格', 0, this.z, 'gain'); } else { p.hp = Math.min(p.hp + 15, 999); } } }
        else { this.hit(q); if (g.paused) return; }
      }
      if (gone) { q.o.removeFromParent(); this.props.splice(this.props.indexOf(q), 1); }
    }
    if ((this.wait -= dt) <= 0 && g.enemies.length < CART.alive) {
      this.wait = Math.max(3.2, 7 - this.score * 0.45);
      for (const k of cartFoes(this.score + 1)) { g.spawnFoe(k, -13 - Math.random() * 3, (Math.floor(Math.random() * 3) - 1) * LANE, `cart${k === 'breaker' ? 'b' : ''}${this.seq++}`); const e = g.enemies.at(-1)!; e.mode = 'chase'; e.fast = 1.7; }
    }
    // 追兵跟著軌道跑，掉到太後面就追丟了
    for (const e of [...g.enemies]) { if (e.mode === 'idle') e.mode = 'chase'; e.z = Math.max(-HALF, Math.min(HALF, e.z)); if (e.stun > 0) e.x -= v * 0.4 * dt; if (e.x < -24) g.removeEnemy(e); }
    if ((this.run += v * dt) >= CART.leg) {
      this.run = 0; this.score++; g.trial.at = g.trial.sec; sfx.goal(); g.ui.toast(`跑完第 ${this.score} 段，速度更快了！`, 'good'); g.give('bandage', 1); if (this.score % 2 === 0) g.give('ammo_9mm', 20);
    }
  }
  down(e: Enemy) { if (this.on && e.id.startsWith('cartb')) { this.ore = CART.fix - 1; this.g.ui.float('掉出金礦！', e.x, e.z, 'gain'); } }
}

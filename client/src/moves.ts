import * as THREE from 'three';
import { CONE, inside, usable, WIDTH } from '../../shared/moves.ts';
import { RAID_MOVES, RAID_STAGES } from '../../shared/raid.ts';
import type { Area, Move } from '../../shared/moves.ts';
import { ENEMIES } from '../../shared/zones.ts';
import { BROKEN } from '../../shared/fight.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import { blocked, resolve } from './physics.ts';

type Mat = THREE.MeshBasicMaterial;
interface Hazard extends Area { e: Enemy; t: number; all: number; dmg: number; o: THREE.Group; edge: THREE.Mesh; fill: THREE.Mesh; then?: () => void }
interface Ring { e: Enemy; x: number; z: number; r: number; max: number; wait: number; dmg: number; hit: boolean; o: THREE.Mesh }
const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
/** 扇形與直線以 +z 為前方 */
const GEO = {
  circle: flat(new THREE.CircleGeometry(1, 40)), cone: new THREE.CircleGeometry(1, 24, Math.PI / 2 - CONE, CONE * 2).rotateX(Math.PI / 2),
  line: flat(new THREE.PlaneGeometry(WIDTH * 2, 1)).translate(0, 0, 0.5), ring: flat(new THREE.RingGeometry(0.93, 1, 64)),
};
const mat = (opacity: number, color = '#ff3a2a') => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

/** 首領招式：標示範圍、倒數、判定命中 */
export class Moves {
  private g: Game;
  private list: Hazard[] = [];
  private rings: Ring[] = [];
  constructor(g: Game) { this.g = g; }
  clear() { for (const h of [...this.list]) this.drop(h); for (const r of [...this.rings]) this.dropRing(r); }
  private drop(h: Hazard) { h.o.removeFromParent(); (h.edge.material as Mat).dispose(); (h.fill.material as Mat).dispose(); this.list.splice(this.list.indexOf(h), 1); }
  private dropRing(r: Ring) { r.o.removeFromParent(); (r.o.material as Mat).dispose(); this.rings.splice(this.rings.indexOf(r), 1); }
  private mark(e: Enemy, k: Area['k'], x: number, z: number, a: number, r: number, t: number, dmg: number, then?: () => void) {
    const o = new THREE.Group(), edge = new THREE.Mesh(GEO[k], mat(0.22)), fill = new THREE.Mesh(GEO[k], mat(0.3));
    const size = (m: THREE.Mesh, s: number) => (k === 'line' ? m.scale.set(1, 1, s) : m.scale.setScalar(s));
    size(edge, r); size(fill, 0.01); fill.position.y = 0.02; o.add(edge, fill); o.position.set(x, 0.1, z); o.rotation.y = a;
    this.g.view.world.add(o); this.list.push({ e, k, x, z, a, r, t, all: t, dmg, o, edge, fill, then });
  }
  /** 首領決定是否出招；出招時回傳 true */
  start(e: Enemy, dist: number): boolean {
    if (e.moveCd > 0) return false;
    const can = this.g.raidBoss === e ? usable(e.t, dist, this.g.raidStage ? 0.4 : 1, e.hurt.noArm, e.hurt.noLeg, e.form, RAID_MOVES) : usable(e.t, dist, e.hp / e.max, e.hurt.noArm, e.hurt.noLeg, e.form);
    if (!can.length) return false;
    const m = can[Math.floor(Math.random() * can.length)];
    e.mode = 'windup'; e.skill = 'move'; e.timer = m.wind; e.moveCd = m.wind + m.cd * (this.g.raidBoss === e ? RAID_STAGES[this.g.raidStage].cd : e.hp < e.max / 2 ? 0.7 : 1);
    this.g.ui.float(`${m.name}！`, e.x, e.z, 'crit'); this.cast(e, m);
    return true;
  }
  private cast(e: Enemy, m: Move) {
    const g = this.g, p = g.p, a = Math.atan2(p.x - e.x, p.z - e.z), dmg = Math.round(ENEMIES[e.t].dmg * e.pow * (e.hurt.noArm ? BROKEN.arm : 1) * m.dmg);
    e.dir = a;
    if (m.k === 'slam') this.mark(e, 'circle', e.x, e.z, 0, m.r, m.wind, dmg, () => this.boom(e.x, e.z, m.r));
    else if (m.k === 'cone') this.mark(e, 'cone', e.x, e.z, a, m.r, m.wind, dmg, () => { if (e.t === 'siren') sfx.scream(); else sfx.swing(); e.actor.attack(); g.view.shake = Math.max(g.view.shake, 0.5); });
    else if (m.k === 'rain') {
      // 第一個落在腳下，其餘散在周圍，逼玩家移動
      for (let i = 0; i < m.n!; i++) { const b = i * 2.4 + Math.random(), r = i ? 2 + Math.random() * 3.5 : 0, x = p.x + Math.sin(b) * r, z = p.z + Math.cos(b) * r; this.mark(e, 'circle', x, z, 0, m.r, m.wind + i * 0.16, dmg, () => this.boom(x, z, m.r)); }
    } else if (m.k === 'ring') {
      sfx.groan();
      for (let i = 0; i < (m.n ?? 1); i++) { const o = new THREE.Mesh(GEO.ring, mat(0.95, '#ff6a3a')); o.position.set(e.x, 0.14, e.z); o.visible = false; g.view.world.add(o); this.rings.push({ e, x: e.x, z: e.z, r: 0.5, max: m.r, wait: m.wind + i * 0.75, dmg, hit: false, o }); }
      this.mark(e, 'circle', e.x, e.z, 0, 1.6, m.wind, dmg, () => this.boom(e.x, e.z, 2));
    } else if (m.k === 'line') {
      this.mark(e, 'line', e.x, e.z, a, m.r, m.wind, dmg, () => {
        sfx.swing(); e.actor.attack();
        const lim = g.def.half - 1.5;
        for (let i = 0; i < m.r / 0.3; i++) { const q = resolve(g.cs, e.x + Math.sin(a) * 0.3, e.z + Math.cos(a) * 0.3, 0.4); if (Math.hypot(q.x - e.x, q.z - e.z) < 0.1) break; e.x = Math.max(-lim, Math.min(lim, q.x)); e.z = Math.max(-lim, Math.min(lim, q.z)); }
      });
    } else if (m.k === 'fan') {
      this.mark(e, 'cone', e.x, e.z, a, 3.5, m.wind, 0, () => { sfx.bow(); e.actor.attack(); for (let i = 0; i < m.n!; i++) { const b = a + (i / (m.n! - 1) - 0.5) * 1.1; g.shoot(e.x + Math.sin(b) * 0.6, e.z + Math.cos(b) * 0.6, b, 13, m.r / 13, dmg, false, 'arrow'); } });
    } else {
      // 煙幕：消失後出現在玩家身後，落點先標出來
      const q = resolve(g.cs, p.x - Math.sin(g.face) * 1.8, p.z - Math.cos(g.face) * 1.8, 0.5);
      g.powers.wave('#4a4458', 3, e.x, e.z); sfx.swing(); e.x = q.x; e.z = q.z;
      this.mark(e, 'circle', q.x, q.z, 0, m.r, m.wind, dmg, () => { this.boom(q.x, q.z, m.r); e.actor.attack(); });
    }
  }
  private boom(x: number, z: number, r: number) { const g = this.g; sfx.break(); g.view.shake = Math.max(g.view.shake, 0.6); g.powers.wave('#ff8a4a', r, x, z); }
  update(dt: number) {
    const g = this.g, p = g.p;
    for (const h of [...this.list]) {
      if (!this.list.includes(h)) continue; // 玩家倒下或換區時已清空
      if (h.e.hp <= 0 || h.e.stun > 0) { this.drop(h); continue; } // 暈眩會打斷招式
      h.t -= dt;
      const k = Math.min(1, 1 - h.t / h.all) * h.r;
      if (h.k === 'line') h.fill.scale.z = Math.max(0.01, k); else h.fill.scale.setScalar(Math.max(0.01, k));
      if (h.t > 0) continue;
      const hit = h.dmg > 0 && inside(h, p.x, p.z) && !blocked(g.cs, h.x, h.z, p.x, p.z);
      this.drop(h); h.then?.();
      if (hit) g.strike(h.dmg, h.e);
      if (g.paused) return;
    }
    for (const r of [...this.rings]) {
      if (r.e.hp <= 0 || (r.wait > 0 && r.e.stun > 0)) { this.dropRing(r); continue; }
      if ((r.wait -= dt) > 0) continue;
      const was = r.r, d = Math.hypot(p.x - r.x, p.z - r.z);
      r.r += dt * 8.5; r.o.visible = true; r.o.scale.setScalar(r.r); (r.o.material as Mat).opacity = Math.max(0.15, 0.95 * (1 - r.r / r.max));
      if (!r.hit && d >= was - 0.45 && d <= r.r + 0.25) { r.hit = true; if (!blocked(g.cs, r.x, r.z, p.x, p.z)) g.strike(r.dmg, r.e); if (g.paused) return; }
      if (r.r >= r.max) this.dropRing(r);
    }
  }
}

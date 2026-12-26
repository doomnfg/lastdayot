import { WAKES } from '../../shared/bounty.ts';
import * as THREE from 'three';
import { CONE, inside, usable, WIDTH } from '../../shared/moves.ts';
import { LORD_MOVES, LORD_STAGES } from '../../shared/lord.ts';
import { RAID_MOVES, RAID_STAGES } from '../../shared/raid.ts';
import type { Area, Move } from '../../shared/moves.ts';
import { ENEMIES } from '../../shared/zones.ts';
import { BROKEN } from '../../shared/fight.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import { blocked, resolve } from './physics.ts';
import { PHASES } from '../../shared/phase.ts';
import { lookOf } from '../../shared/movelook.ts';
import type { MoveLook } from '../../shared/movelook.ts';
import { BossFx } from './bossfx.ts';
import type { Handle } from './bossfx.ts';

type Mat = THREE.MeshBasicMaterial;
interface Hazard extends Area { e: Enemy; t: number; all: number; dmg: number; o: THREE.Group; edge: THREE.Mesh; fill: THREE.Mesh; then?: () => void; /** 同一招的多個範圍只會打中一次 */ once?: { hit: boolean }; /** 還在落下的東西，被打斷時一起消失 */ fx?: Handle }
interface Ring { e: Enemy; x: number; z: number; r: number; max: number; wait: number; dmg: number; hit: boolean; o: THREE.Mesh; wall: THREE.Mesh; look: MoveLook }
const flat = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2);
/** 扇形與直線以 +z 為前方 */
const GEO = {
  circle: flat(new THREE.CircleGeometry(1, 40)), cone: new THREE.CircleGeometry(1, 24, Math.PI / 2 - CONE, CONE * 2).rotateX(Math.PI / 2),
  line: flat(new THREE.PlaneGeometry(WIDTH * 2, 1)).translate(0, 0, 0.5), ring: flat(new THREE.RingGeometry(0.93, 1, 64)),
};
const mat = (opacity: number, color = '#ff3a2a') => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

/** 首領招式：標示範圍、倒數、判定命中 */
/** 變身後的招牌技；五星懸賞用新得到的特性 */
const signOf = (e: Enemy) => (e.wake ? WAKES[e.wake].move : PHASES[e.t]!.move);
export class Moves {
  private g: Game;
  private list: Hazard[] = [];
  private rings: Ring[] = [];
  fx: BossFx;
  constructor(g: Game) { this.g = g; this.fx = new BossFx(g); }
  clear() { this.fx.clear(); for (const h of [...this.list]) this.drop(h); for (const r of [...this.rings]) this.dropRing(r); }
  private drop(h: Hazard) { h.fx?.stop(); h.o.removeFromParent(); (h.edge.material as Mat).dispose(); (h.fill.material as Mat).dispose(); this.list.splice(this.list.indexOf(h), 1); }
  private dropRing(r: Ring) { r.o.removeFromParent(); (r.wall.material as Mat).dispose(); (r.o.material as Mat).dispose(); this.rings.splice(this.rings.indexOf(r), 1); }
  private mark(e: Enemy, k: Area['k'], x: number, z: number, a: number, r: number, t: number, dmg: number, then?: () => void, fx?: Handle, once?: { hit: boolean }) {
    const o = new THREE.Group(), edge = new THREE.Mesh(GEO[k], mat(0.22)), fill = new THREE.Mesh(GEO[k], mat(0.3));
    const size = (m: THREE.Mesh, s: number) => (k === 'line' ? m.scale.set(1, 1, s) : m.scale.setScalar(s));
    size(edge, r); size(fill, 0.01); fill.position.y = 0.02; o.add(edge, fill); o.position.set(x, 0.1, z); o.rotation.y = a;
    this.g.view.world.add(o); this.list.push({ e, k, x, z, a, r, t, all: t, dmg, o, edge, fill, then, fx, once });
  }
  /** 首領決定是否出招；出招時回傳 true */
  start(e: Enemy, dist: number): boolean {
    if (e.moveCd > 0) return false;
    // S 級異世界首領一開場就會用半血招式，狂暴後再加絕招
    const lord = e.rage !== undefined && this.g.press;
    const can = lord ? usable(e.t, dist, 0.4, e.hurt.noArm, e.hurt.noLeg, e.form, e.rage ? LORD_MOVES[e.t] : []) : this.g.raidBoss === e ? usable(e.t, dist, this.g.raidStage ? 0.4 : 1, e.hurt.noArm, e.hurt.noLeg, e.form, RAID_MOVES) : usable(e.t, dist, e.hp / e.max, e.hurt.noArm, e.hurt.noLeg, e.form, e.phase && (e.wake || !e.hurt.noHead) ? [signOf(e)] : [], e.hurt.noHead);
    if (!can.length) return false;
    // 剛變身時一定先放招牌技
    const sign = e.phase === 1 ? can.find((x) => x === signOf(e)) : undefined, m = sign ?? can[Math.floor(Math.random() * can.length)]; if (sign) e.phase = 2;
    e.mode = 'windup'; e.skill = 'move'; e.timer = m.wind; e.moveCd = m.wind + m.cd * (lord ? lord.move * LORD_STAGES[e.rage!].cd : this.g.raidBoss === e ? RAID_STAGES[this.g.raidStage].cd : e.hp < e.max / 2 ? 0.7 : 1);
    this.g.ui.float(`${m.name}！`, e.x, e.z, 'crit'); this.cast(e, m);
    return true;
  }
  private cast(e: Enemy, m: Move) {
    const g = this.g, p = g.p, a = Math.atan2(p.x - e.x, p.z - e.z), dmg = Math.round(ENEMIES[e.t].dmg * e.pow * (e.hurt.noArm ? BROKEN.arm : 1) * m.dmg), look = lookOf(m.name), fx = this.fx;
    e.dir = a; if (m.k !== 'blink') fx.charge(e, look, m.wind, 0.9 * ENEMIES[e.t].scale);
    if (m.k === 'slam') this.mark(e, 'circle', e.x, e.z, 0, m.r, m.wind, dmg, () => { this.boom(); e.actor.attack(); fx.burst(e.x, e.z, m.r, look); });
    else if (m.k === 'cone') this.mark(e, 'cone', e.x, e.z, a, m.r, m.wind, dmg, () => { if (e.t === 'siren') sfx.scream(); else sfx.swing(); e.actor.attack(); fx.cone(e.x, e.z, a, m.r, look); g.view.shake = Math.max(g.view.shake, 0.5); });
    else if (m.k === 'rain') {
      // 第一個落在腳下，其餘散在周圍，逼玩家移動
      for (let i = 0; i < m.n!; i++) { const b = i * 2.4 + Math.random(), r = i ? 2 + Math.random() * 3.5 : 0, x = p.x + Math.sin(b) * r, z = p.z + Math.cos(b) * r, t = m.wind + i * 0.16; this.mark(e, 'circle', x, z, 0, m.r, t, dmg, () => { this.boom(); fx.land(x, z, m.r, look); }, fx.drop(x, z, m.r, look, t)); }
    } else if (m.k === 'ring') {
      sfx.groan();
      for (let i = 0; i < (m.n ?? 1); i++) { const o = new THREE.Mesh(GEO.ring, mat(0.95, '#ff6a3a')); o.position.set(e.x, 0.14, e.z); o.visible = false; g.view.world.add(o); this.rings.push({ e, x: e.x, z: e.z, r: 0.5, max: m.r, wait: m.wind + i * 0.75, dmg, hit: false, o, wall: fx.wall(o, look), look }); }
      this.mark(e, 'circle', e.x, e.z, 0, 1.6, m.wind, dmg, () => { this.boom(); fx.burst(e.x, e.z, 2, look); });
    } else if (m.k === 'line') {
      this.mark(e, 'line', e.x, e.z, a, m.r, m.wind, dmg, () => {
        sfx.swing(); e.actor.attack(); const ox = e.x, oz = e.z;
        const lim = g.def.half - 1.5;
        for (let i = 0; i < m.r / 0.3; i++) { const q = resolve(g.cs, e.x + Math.sin(a) * 0.3, e.z + Math.cos(a) * 0.3, 0.4); if (Math.hypot(q.x - e.x, q.z - e.z) < 0.1) break; e.x = Math.max(-lim, Math.min(lim, q.x)); e.z = Math.max(-lim, Math.min(lim, q.z)); }
        // 雷射與吐息打滿整條，其餘畫到實際停下的地方
        if (look === 'laser' || look === 'ice') fx.line(ox, oz, ox + Math.sin(a) * m.r, oz + Math.cos(a) * m.r, look); else fx.line(ox, oz, e.x, e.z, look);
        g.view.shake = Math.max(g.view.shake, 0.4);
      });
    } else if (m.k === 'fan') {
      this.mark(e, 'cone', e.x, e.z, a, 3.5, m.wind, 0, () => { sfx.bow(); e.actor.attack(); for (let i = 0; i < m.n!; i++) { const b = a + (i / (m.n! - 1) - 0.5) * 1.1; fx.tail(g.shoot(e.x + Math.sin(b) * 0.6, e.z + Math.cos(b) * 0.6, b, 13, m.r / 13, dmg, false, 'arrow'), look); } });
    } else if (m.k === 'star') {
      const once = { hit: false };
      for (let i = 0; i < m.n!; i++) { const b = a + i / m.n! * Math.PI * 2; this.mark(e, 'line', e.x, e.z, b, m.r, m.wind, dmg, () => { if (!i) { this.boom(); e.actor.attack(); fx.burst(e.x, e.z, 2.2, look); } fx.line(e.x, e.z, e.x + Math.sin(b) * m.r, e.z + Math.cos(b) * m.r, look); }, undefined, once); }
    } else if (m.k === 'march') {
      const once = { hit: false };
      for (let i = 0; i < m.n!; i++) { const d = 1.8 + i * 2.1, x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d; this.mark(e, 'circle', x, z, 0, m.r, m.wind + i * 0.13, dmg, () => { this.boom(); if (!i) e.actor.attack(); fx.burst(x, z, m.r, look); }, undefined, once); }
    } else if (m.k === 'cage') {
      // 外圈先落下，中間晚一拍：外圈落地後才有路可走
      const { x, z } = p, once = { hit: false };
      for (let i = 0; i < m.n!; i++) { const b = i / m.n! * Math.PI * 2, cx = x + Math.sin(b) * 4, cz = z + Math.cos(b) * 4; this.mark(e, 'circle', cx, cz, 0, m.r, m.wind, dmg, () => { if (!i) this.boom(); fx.land(cx, cz, m.r, look); }, fx.drop(cx, cz, m.r, look, m.wind), once); }
      this.mark(e, 'circle', x, z, 0, 2.7, m.wind + 0.85, Math.round(dmg * 1.3), () => { this.boom(); fx.burst(x, z, 2.7, look); });
    } else {
      // 煙幕：消失後出現在玩家身後，落點先標出來
      const q = resolve(g.cs, p.x - Math.sin(g.face) * 1.8, p.z - Math.cos(g.face) * 1.8, 0.5);
      fx.vanish(e.x, e.z, look); sfx.swing(); e.x = q.x; e.z = q.z; fx.vanish(q.x, q.z, look); fx.charge(e, look, m.wind, 0.9 * ENEMIES[e.t].scale);
      this.mark(e, 'circle', q.x, q.z, 0, m.r, m.wind, dmg, () => { this.boom(); fx.burst(q.x, q.z, m.r, look); e.actor.attack(); });
    }
  }
  private boom() { sfx.boom(); this.g.view.shake = Math.max(this.g.view.shake, 0.6); }
  update(dt: number) {
    const g = this.g, p = g.p;
    this.fx.update(dt);
    for (const h of [...this.list]) {
      if (!this.list.includes(h)) continue; // 玩家倒下或換區時已清空
      if (h.e.hp <= 0 || h.e.stun > 0) { this.drop(h); continue; } // 暈眩會打斷招式
      h.t -= dt;
      const k = Math.min(1, 1 - h.t / h.all) * h.r;
      if (h.k === 'line') h.fill.scale.z = Math.max(0.01, k); else h.fill.scale.setScalar(Math.max(0.01, k));
      if (h.t > 0) continue;
      const hit = h.dmg > 0 && !h.once?.hit && inside(h, p.x, p.z) && !blocked(g.cs, h.x, h.z, p.x, p.z);
      this.drop(h); h.then?.();
      if (hit) { if (h.once) h.once.hit = true; g.strike(h.dmg, h.e); }
      if (g.paused) return;
    }
    for (const r of [...this.rings]) {
      if (r.e.hp <= 0 || (r.wait > 0 && r.e.stun > 0)) { this.dropRing(r); continue; }
      if ((r.wait -= dt) > 0) continue;
      const was = r.r, d = Math.hypot(p.x - r.x, p.z - r.z);
      r.r += dt * 8.5; r.o.visible = true; r.o.scale.setScalar(r.r); (r.o.material as Mat).opacity = Math.max(0.15, 0.95 * (1 - r.r / r.max)); this.fx.roll(r.wall, r.x, r.z, r.r, r.max, dt, r.look);
      if (!r.hit && d >= was - 0.45 && d <= r.r + 0.25) { r.hit = true; if (!blocked(g.cs, r.x, r.z, p.x, p.z)) g.strike(r.dmg, r.e); if (g.paused) return; }
      if (r.r >= r.max) this.dropRing(r);
    }
  }
}

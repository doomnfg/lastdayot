import * as THREE from 'three';
import { HERD, lure, PEN, settle, wildHere } from '../../shared/ranch.ts';
import type { HerdId } from '../../shared/ranch.ts';
import { openSpot } from '../../shared/worldgen.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { Actor } from './models.ts';
import { resolve } from './physics.ts';

export interface Wild { id: string; k: HerdId; x: number; z: number; tx: number; tz: number; wait: number; run: number; fed: number; actor: Actor }
interface Pet { k: HerdId; x: number; z: number; tx: number; tz: number; wait: number; actor: Actor }
const turnTo = (r: THREE.Object3D, a: number, k: number) => { let d = (a - r.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; r.rotation.y += d * Math.min(1, k); };
/** 站著走近會嚇跑的距離；餵過之後較不怕人 */
const SHY = 5.5, CALM = 2.2, SHOWN = 30;

/** 野外可以引誘的動物，以及畜欄裡的牲口 */
export class Ranch {
  private g: Game;
  wild: Wild[] = [];
  private herds = new Map<number, Pet[]>();
  constructor(g: Game) { this.g = g; }
  clear() { for (const w of this.wild) w.actor.dispose(); for (const l of this.herds.values()) for (const a of l) a.actor.dispose(); this.wild = []; this.herds.clear(); }
  /** 進入區域後放出野生動物 */
  load() {
    const g = this.g, z = g.p.zone;
    if (g.s.week !== undefined || g.s.visit) return;
    wildHere(z, g.zone).forEach((w, i) => {
      const at = openSpot(z, g.world, g.zone.seed + i * 97 + 41, 0.8);
      if (!at) return;
      const actor = new Actor(w.k); actor.root.position.set(at.x, 0, at.z); g.view.world.add(actor.root);
      this.wild.push({ ...w, ...at, tx: at.x, tz: at.z, wait: 2, run: 0, fed: 0, actor });
    });
  }
  /** 餵食一次；餵夠了就跟你回家 */
  feed(w: Wild) {
    const g = this.g, d = HERD[w.k], err = lure(g.s);
    if (err) { sfx.error(); g.ui.toast(err, 'bad'); return; }
    sfx.eat(); w.fed++; w.run = 0; w.wait = 3; g.ui.dirty();
    if (w.fed < d.need) { g.ui.toast(`${d.icon} 野生${d.name}吃得很開心（${w.fed}/${d.need}）`); g.ui.save(); return; }
    if (!settle(g.s, w.k)) return;
    g.zone.gone.push(w.id); w.actor.dispose(); this.wild.splice(this.wild.indexOf(w), 1); g.target = null;
    sfx.level(); g.gain(30); g.goals(); g.ui.toast(`${d.icon} ${d.name}跟你回家了，已送進避難所的畜欄`, 'good'); g.ui.save();
  }
  update(dt: number) {
    const g = this.g, p = g.p;
    for (const w of this.wild) {
      const d = HERD[w.k], dx = w.x - p.x, dz = w.z - p.z, far = Math.hypot(dx, dz) || 1, shy = w.fed ? CALM : SHY;
      if (far < shy && !g.sneak && w.run <= 0 && g.moving2) { w.run = 1.6; if (far < 9) g.ui.float('！', w.x, w.z, 'crit'); }
      let a = w.actor.root.rotation.y, v = 0;
      if (w.run > 0) { w.run -= dt; a = Math.atan2(dx, dz); v = 3.6; w.tx = w.x; w.tz = w.z; }
      else if ((w.wait -= dt) <= 0) {
        const mx = w.tx - w.x, mz = w.tz - w.z;
        if (Math.hypot(mx, mz) < 0.3 || w.wait < -5) { w.wait = 2 + Math.random() * 4; const b = Math.random() * 6.28; w.tx = w.x + Math.sin(b) * 3; w.tz = w.z + Math.cos(b) * 3; } else { a = Math.atan2(mx, mz); v = d.speed; }
      }
      if (v) { const lim = g.def.half - 3, q = resolve(g.cs, w.x + Math.sin(a) * v * dt, w.z + Math.cos(a) * v * dt, 0.35); w.x = Math.max(-lim, Math.min(lim, q.x)); w.z = Math.max(-lim, Math.min(lim, q.z)); }
      turnTo(w.actor.root, a, dt * 8); w.actor.root.position.set(w.x, 0, w.z); w.actor.update(dt, v);
    }
    if (p.zone === 'home') this.herd(dt);
  }
  /** 畜欄裡的牲口在欄內走動；幼崽較小隻 */
  private herd(dt: number) {
    const g = this.g, pens = g.s.builds.filter((b) => b.t === 'pen'), live = new Set(pens.map((b) => b.id)); let shown = 0;
    for (const [id, l] of this.herds) if (!live.has(id)) { for (const a of l) a.actor.dispose(); this.herds.delete(id); }
    for (const b of pens) {
      const want = shown < SHOWN ? b.herd ?? [] : [], cx = b.x * 2 + 1, cz = b.z * 2 + 1; shown += want.length;
      let l = this.herds.get(b.id); if (!l) this.herds.set(b.id, l = []);
      for (let i = 0; i < Math.max(l.length, want.length); i++) {
        if (l[i] && l[i].k !== want[i]?.k) { l[i].actor.dispose(); l.splice(i, 1); i--; continue; }
        if (!l[i] && want[i]) { const a = i * 1.05, actor = new Actor(want[i].k); g.view.world.add(actor.root); l.push({ k: want[i].k, x: Math.sin(a) * 0.5, z: Math.cos(a) * 0.5, tx: 0, tz: 0, wait: i, actor }); }
      }
      if (Math.hypot(cx - g.p.x, cz - g.p.z) > 24) continue;
      l.forEach((a, i) => {
        const young = want[i].age < PEN.adult, mx = a.tx - a.x, mz = a.tz - a.z, near = Math.hypot(mx, mz) < 0.06; let v = 0, dir = a.actor.root.rotation.y;
        if ((a.wait -= dt) <= 0) { if (near || a.wait < -4) { a.wait = 1 + Math.random() * 4; a.tx = (Math.random() - 0.5) * 1.15; a.tz = (Math.random() - 0.5) * 1.15; } else { v = 0.45; dir = Math.atan2(mx, mz); a.x += Math.sin(dir) * v * dt; a.z += Math.cos(dir) * v * dt; } }
        const r = a.actor.root; turnTo(r, dir, dt * 6); r.scale.setScalar(young ? 0.34 : a.k === 'hen' ? 0.62 : 0.55); r.position.set(cx + a.x, 0.05, cz + a.z); a.actor.update(dt, v * 2);
      });
    }
  }
}

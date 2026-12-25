import { inert } from '../../shared/dummy.ts';
import type * as THREE from 'three';
import { count } from '../../shared/inventory.ts';
import { GUARD_DMG, GUARD_RANGE, runCrew } from '../../shared/crew.ts';
import type { Worker } from '../../shared/crew.ts';
import { CREW_NAMES } from '../../shared/crew.ts';
import { away, injured } from '../../shared/trips.ts';
import type { Building } from '../../shared/save.ts';
import { ENEMIES, isMeek } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import { Actor, mesh, turretGeo } from './models.ts';
import { blocked, resolve } from './physics.ts';

const TURRET_RANGE = 11, TURRET_DMG = 17, TURRET_CD = 0.45;

/** 最近且沒有被牆或樹擋住的喪屍 */
export function foeNear(g: Game, x: number, z: number, range: number): Enemy | null {
  let best: Enemy | null = null, bd = range;
  for (const e of g.enemies) {
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < bd && !inert(e.id) && !isMeek(e.t) && !blocked(g.cs, x, z, e.x, e.z, false)) { bd = d; best = e; }
  }
  return best;
}
/** 依目標移動預估落點，回傳射擊角度 */
export const aimAt = (x: number, z: number, e: Enemy) => Math.atan2(e.x - x, e.z - z);

/** 在避難所走動的倖存者；採集與烹飪的成果由 shared/crew.ts 計算 */
export class CrewUnit {
  w: Worker;
  x: number;
  z: number;
  actor: Actor;
  private to = { x: 0, z: 3 };
  private wait = 0;
  private cd = 0;
  private aim = 0;
  constructor(g: Game, w: Worker) {
    this.w = w;
    const q = resolve(g.cs, Math.random() * 10 - 5, 4 + Math.random() * 6, 0.4);
    this.x = q.x; this.z = q.z;
    this.actor = new Actor(`crew${w.who % 4}` as 'crew0');
    g.view.world.add(this.actor.root);
  }
  update(g: Game, dt: number) {
    const w = this.w, r = this.actor.root, idle = injured(g.s, w);
    this.cd -= dt; this.aim -= dt; this.wait -= dt;
    this.actor.hold(idle ? '' : w.job === 'guard' ? 'bow' : w.job === 'gather' ? 'hatchet' : '');
    const foe = !idle && w.job === 'guard' && w.food > 0 ? foeNear(g, this.x, this.z, GUARD_RANGE) : null;
    let speed = 0, dir = r.rotation.y;
    if (foe) {
      dir = aimAt(this.x, this.z, foe);
      if (this.cd <= 0) {
        this.cd = 1.3; this.aim = 0.6; sfx.bow();
        g.shoot(this.x + Math.sin(dir) * 0.5, this.z + Math.cos(dir) * 0.5, dir, 24, GUARD_RANGE / 22, GUARD_DMG * (w.sp === 'guard' ? 1.5 : 1), true, 'arrow', false);
      }
    } else if (!g.panel?.crew) {
      const dx = this.to.x - this.x, dz = this.to.z - this.z, d = Math.hypot(dx, dz);
      if (this.wait <= 0 || d < 0.5) {
        if (d < 0.5 && this.wait > 0 && w.job !== 'guard') { /* 到達後稍作停留 */ } else {
          const a = Math.random() * 6.28, far = w.job === 'guard' ? 9 : w.job === 'gather' ? 13 : 5;
          const fire = w.job === 'cook' ? g.s.builds.find((b) => b.t === 'kitchen' || b.t === 'campfire') : undefined;
          this.to = { x: (fire ? fire.x * 2 + 1 : 0) + Math.sin(a) * (fire ? 1.8 : far * Math.random()), z: (fire ? fire.z * 2 + 1 : 4) + Math.cos(a) * (fire ? 1.8 : far * Math.random()) };
          this.wait = 4 + Math.random() * 5;
        }
      } else {
        speed = idle ? 0.8 : 1.6; dir = Math.atan2(dx, dz);
        const q = resolve(g.cs, this.x + dx / d * speed * dt, this.z + dz / d * speed * dt, 0.34);
        this.x = q.x; this.z = q.z;
      }
    }
    let turn = (dir - r.rotation.y) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
    r.rotation.y += turn * Math.min(1, dt * 9);
    r.position.set(this.x, 0, this.z);
    this.actor.update(dt, speed, { aim: this.aim > 0 });
  }
}

/** 避難所的倖存者與自動砲塔 */
export class Defense {
  units: CrewUnit[] = [];
  private guns = new Map<number, { o: THREE.Mesh; cd: number; warn: boolean }>();
  private tick = 0;
  update(g: Game, dt: number) {
    if ((this.tick -= dt) <= 0) {
      this.tick = 0.5;
      const out = g.s.crew.filter(away);
      if (runCrew(g.s)) g.ui.dirty();
      for (const w of out) if (!w.trip) { sfx.craft(); g.ui.toast(`${CREW_NAMES[w.who]}回來了${injured(g.s, w) ? '，但受了傷' : ''}！去找對方收下物資`, injured(g.s, w) ? 'bad' : 'good'); g.checkCodex(); g.ui.save(); }
      const here = (w: Worker) => g.s.crew.includes(w) && !away(w);
      for (const u of this.units) if (!here(u.w)) u.actor.dispose();
      this.units = this.units.filter((u) => here(u.w));
      for (const w of g.s.crew) if (!away(w) && !this.units.some((u) => u.w === w)) this.units.push(new CrewUnit(g, w));
    }
    for (const u of this.units) u.update(g, dt);
    const turrets = g.s.builds.filter((b) => b.t === 'turret');
    for (const [id, t] of this.guns) if (!turrets.some((b) => b.id === id)) { t.o.removeFromParent(); this.guns.delete(id); }
    for (const b of turrets) this.fire(g, b, dt);
  }
  private fire(g: Game, b: Building, dt: number) {
    const x = b.x * 2 + 1, z = b.z * 2 + 1;
    let t = this.guns.get(b.id);
    if (!t) { t = { o: mesh(turretGeo()), cd: 0, warn: false }; g.view.world.add(t.o); this.guns.set(b.id, t); }
    t.o.position.set(x, 1.05, z);
    t.cd -= dt;
    const foe = foeNear(g, x, z, TURRET_RANGE);
    if (!foe) { t.o.rotation.y += dt * 0.4; return; }
    const a = aimAt(x, z, foe);
    t.o.rotation.y = a;
    if (t.cd > 0) return;
    const i = b.box!.findLastIndex((s) => s?.id === 'ammo_9mm');
    if (i < 0) { if (!t.warn) { t.warn = true; g.ui.toast('自動砲塔沒有 9mm 子彈了', 'bad'); } return; }
    t.cd = TURRET_CD; t.warn = false;
    if (--b.box![i]!.n <= 0) b.box![i] = null;
    if (g.panel?.build === b) g.ui.dirty();
    sfx.turret();
    // 緊貼砲塔的敵人直接命中，避免子彈從牠身後生成
    if (Math.hypot(foe.x - x, foe.z - z) < 1.2 + ENEMIES[foe.t].scale * 0.4) g.damage(foe, TURRET_DMG, false);
    else g.shoot(x + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8, a, 42, TURRET_RANGE / 40, TURRET_DMG, true, 'bullet', false);
  }
}
export const turretAmmo = (b: Building) => count(b.box ?? [], 'ammo_9mm');

import { hurtPet, petDamage, petDef, petGuard, petMaxHp } from '../../shared/events.ts';
import { ENEMIES, isAnimal } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import { Actor } from './models.ts';
import { blocked, resolve } from './physics.ts';

/** 場景中的寵物；數值在 save.pet，這裡只負責移動與戰鬥 */
export class PetUnit {
  x: number;
  z: number;
  actor: Actor;
  readonly fly: boolean;
  private dir = 0;
  private cd = 0;
  private far = 0;
  private g: Game;
  constructor(g: Game, x: number, z: number) {
    const p = g.s.pet!; this.actor = new Actor(p.kind ?? 'dog'); this.actor.barding(p.kind ?? 'dog', p.gear); this.fly = p.kind === 'hawk';
    this.g = g; this.x = x; this.z = z;
    g.view.world.add(this.actor.root);
    this.actor.root.position.set(x, 0, z);
  }
  private foe(): Enemy | null {
    const g = this.g, pet = g.s.pet!, guard = pet.mode === 'home';
    let best: Enemy | null = null, bd = 9;
    for (const e of g.enemies) {
      // 不主動驚動還沒發現你的敵人，才不會破壞潛行
      if (e.id === 'mercy' || (isAnimal(e.t) && e.mode !== 'chase' && e.mode !== 'windup') || (e.mode === 'idle' && !guard)) continue;
      const c = guard ? this : g.p;
      if (Math.hypot(e.x - c.x, e.z - c.z) > 9 || (!this.fly && blocked(g.cs, this.x, this.z, e.x, e.z))) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  update(dt: number) {
    const g = this.g, pet = g.s.pet!, foe = pet.food > 0 ? this.foe() : null;
    this.cd -= dt;
    let tx = g.p.x, tz = g.p.z, stop = 2.1, speed = 0;
    if (foe) { tx = foe.x; tz = foe.z; stop = 0.9 + ENEMIES[foe.t].scale * 0.3; }
    else if (pet.mode === 'home') { tx = 1.5; tz = 4.5; stop = 1.2; }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d > stop) {
      const top = petDef(pet).speed; speed = Math.min(foe ? top : Math.max(5.2, top - 0.4), (d - stop) * 3 + 1);
      let a = Math.atan2(dx, dz);
      if (!this.fly && !foe && g.nav && blocked(g.cs, this.x, this.z, tx, tz)) a = g.nav.dir(this.x, this.z) ?? a;
      const nx = this.x + Math.sin(a) * speed * dt, nz = this.z + Math.cos(a) * speed * dt, q = this.fly ? { x: nx, z: nz } : resolve(g.cs, nx, nz, 0.3);
      this.x = q.x; this.z = q.z; this.dir = a;
    } else if (foe) {
      this.dir = Math.atan2(dx, dz);
      if (this.cd <= 0) { this.cd = pet.kind === 'bear' ? 1.3 : 0.9; this.actor.attack(); if (pet.kind === 'hawk') sfx.bow(); else sfx.bark(); g.damage(foe, petDamage(g.s), false, true); }
    }
    // 卡在障礙後面時直接回到身邊
    this.far = pet.mode === 'follow' && Math.hypot(g.p.x - this.x, g.p.z - this.z) > 7 ? this.far + dt : 0;
    if (this.far > 3) { const q = resolve(g.cs, g.p.x + 0.8, g.p.z + 0.8, 0.3); this.x = q.x; this.z = q.z; this.far = 0; }
    const r = this.actor.root;
    let turn = (this.dir - r.rotation.y) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
    r.rotation.y += turn * Math.min(1, dt * 12);
    r.position.set(this.x, 0, this.z);
    this.actor.update(dt, speed); if (this.fly) this.actor.soar(dt, !!foe && d < 2);
  }
  hurt(dmg: number) {
    const g = this.g;
    this.actor.hit(); dmg = petGuard(g.s.pet!, dmg);
    g.ui.float(`-${dmg}`, this.x, this.z, 'hurt');
    if (hurtPet(g.s, dmg)) { g.ui.toast(`${petDef(g.s.pet!).name}受了重傷，回避難所休養 8 小時`, 'bad'); g.syncVisitors(); g.ui.save(); }
  }
  get hpRatio() { const p = this.g.s.pet!; return p.hp / petMaxHp(p); }
}

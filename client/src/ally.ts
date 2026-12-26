import { heroPower, WEARS } from '../../shared/ally.ts';
import type { Ally } from '../../shared/ally.ts';
import { hordeTonight } from '../../shared/events.ts';
import { newStack } from '../../shared/inventory.ts';
import { EQUIP_ORDER } from '../../shared/items.ts';
import { outfitOf } from '../../shared/look.ts';
import { ENEMIES } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import { aimAt, foeNear } from './crew.ts';
import type { Game } from './game.ts';
import { Actor, nameTag } from './models.ts';
import { Walker } from './path.ts';
import { resolve } from './physics.ts';

/** 來幫忙守屍潮的朋友分身 */
class AllyUnit {
  hp: number; x: number; z: number; actor = new Actor('player');
  private cd = 0; private hurt = 0; private rest = 0; private aim = 0; private walk = new Walker();
  readonly a: Ally; private p: ReturnType<typeof heroPower>;
  constructor(g: Game, a: Ally) {
    this.a = a; this.p = heroPower(a.hero); this.hp = this.p.hp;
    const q = resolve(g.cs, g.p.x + 2, g.p.z + 1, 0.4); this.x = q.x; this.z = q.z;
    const equip = EQUIP_ORDER.map((_, i) => { const id = a.hero.wear[WEARS.indexOf(i)]; return id ? newStack(id) : null; });
    this.actor.dress(outfitOf({ equip, look: a.hero.look })); this.actor.hold(this.p.arm);
    const tag = nameTag(`${a.name}・Lv${a.hero.level}`, '#9ff0b8'); tag.position.y = 2.35; this.actor.root.add(tag); g.view.world.add(this.actor.root);
  }
  wake() { this.rest = 0; this.hp = this.p.hp; }
  update(g: Game, dt: number) {
    const r = this.actor.root, p = this.p; this.cd -= dt; this.aim -= dt;
    if (this.rest > 0) { if ((this.rest -= dt) <= 0) { this.wake(); g.ui.toast(`${this.a.name}重新站起來了`, 'good'); } r.rotation.x = -1.2; this.actor.update(dt, 0); return; }
    r.rotation.x = 0;
    // 貼身的敵人會打傷分身；倒下後休息一陣子再起來
    if ((this.hurt -= dt) <= 0) {
      this.hurt = 0.5; let d = 0;
      for (const e of g.enemies) if (e.hp > 0 && e.stun <= 0 && Math.hypot(e.x - this.x, e.z - this.z) < 1.5) d += ENEMIES[e.t].dmg * 0.25;
      if (d) { this.hp -= d; this.actor.hit(); if (this.hp <= 0) { this.rest = 20; g.ui.toast(`${this.a.name}倒下了，20 秒後恢復`, 'bad'); return; } }
    }
    const foe = foeNear(g, this.x, this.z, 13), dx0 = g.p.x - this.x, dz0 = g.p.z - this.z, far = Math.hypot(dx0, dz0);
    let speed = 0, dir = r.rotation.y, dx = 0, dz = 0;
    if (foe) {
      const d = Math.hypot(foe.x - this.x, foe.z - this.z) - ENEMIES[foe.t].scale * 0.35; dir = aimAt(this.x, this.z, foe);
      if (d > p.range) { dx = foe.x - this.x; dz = foe.z - this.z; speed = 4; }
      else if (this.cd <= 0) {
        this.cd = p.cd;
        if (p.shoot && d > 1.2) { this.aim = 0.5; sfx.bow(); g.shoot(this.x + Math.sin(dir) * 0.5, this.z + Math.cos(dir) * 0.5, dir, 26, p.range / 24, p.dmg, true, 'arrow', false); }
        else { this.actor.attack(); g.damage(foe, p.dmg, false); }
      }
    } else if (far > 16) { const q = resolve(g.cs, g.p.x + 1.5, g.p.z + 1.5, 0.4); this.x = q.x; this.z = q.z; }
    else if (far > 3) { dx = dx0; dz = dz0; speed = far > 7 ? 5 : 3; dir = Math.atan2(dx, dz); }
    if (speed) { const a = this.walk.step(g, this, this.x + dx, this.z + dz, speed, dt); if (a === null) speed = 0; else dir = a; }
    const turn = Math.atan2(Math.sin(dir - r.rotation.y), Math.cos(dir - r.rotation.y)); r.rotation.y += turn * Math.min(1, dt * 10);
    r.position.set(this.x, 0, this.z); this.actor.update(dt, speed, { aim: this.aim > 0 });
  }
}
/** 屍潮當天傍晚到場，結束後離開 */
export class Allies {
  unit: AllyUnit | null = null;
  update(g: Game, dt: number) {
    const a = g.s.ally, here = !!a && g.p.zone === 'home' && hordeTonight(g.s);
    if (this.unit && (!here || this.unit.a !== a)) this.clear();
    if (here && !this.unit) { this.unit = new AllyUnit(g, a!); sfx.level(); g.ui.toast(`${a!.name}的分身來幫忙守屍潮了！`, 'good'); }
    this.unit?.update(g, dt);
  }
  clear() { this.unit?.actor.dispose(); this.unit?.actor.root.removeFromParent(); this.unit = null; }
}

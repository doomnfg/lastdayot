import { inert } from '../../shared/dummy.ts';
import type * as THREE from 'three';
import { count } from '../../shared/inventory.ts';
import { GUARD_DMG, GUARD_RANGE, MEND, mendWorst, runCrew } from '../../shared/crew.ts';
import type { Worker } from '../../shared/crew.ts';
import { CREW_NAMES } from '../../shared/crew.ts';
import { away, injured } from '../../shared/trips.ts';
import type { Building } from '../../shared/save.ts';
import { ENEMIES, isMeek } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import { damaged } from '../../shared/rules.ts';
import { LIGHT } from '../../shared/power.ts';
import { below } from '../../shared/cellar.ts';
import { Actor, mesh, turretGeo } from './models.ts';
import { passable, Walker } from './path.ts';
import { blocked, resolve } from './physics.ts';

const TURRET_RANGE = 11, TURRET_DMG = 17, TURRET_CD = 0.45;

/** 最近且沒有被牆或樹擋住的喪屍 */
export function foeNear(g: Game, x: number, z: number, range: number): Enemy | null {
  let best: Enemy | null = null, bd = range;
  for (const e of g.enemies) {
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < (best ? bd : range * (g.grid.lit(e.x, e.z) ? LIGHT.range : 1)) && !inert(e.id) && !isMeek(e.t) && !blocked(g.cs, x, z, e.x, e.z, false)) { bd = d; best = e; }
  }
  return best;
}
/** 守衛主動迎擊的距離；隔著牆也算，會自己繞出去 */
const HUNT = 26;
function prey(g: Game, x: number, z: number): Enemy | null {
  let best: Enemy | null = null, bd = HUNT;
  for (const e of g.enemies) { const d = Math.hypot(e.x - x, e.z - z); if (d < bd && e.hp > 0 && !inert(e.id) && !isMeek(e.t)) { bd = d; best = e; } }
  return best;
}
/** 守衛巡邏的地點：避難所外圍、沒有鋪地板也沒有障礙的地方 */
function post(g: Game): { x: number; z: number } | null {
  const f = g.s.builds.filter((b) => b.t === 'floor' && !below(b.x)), n = f.length || 1, cx = f.reduce((a, b) => a + b.x * 2 + 1, 0) / n, cz = f.length ? f.reduce((a, b) => a + b.z * 2 + 1, 0) / n : 4;
  const rx = Math.max(3, ...f.map((b) => Math.abs(b.x * 2 + 1 - cx) + 1)), rz = Math.max(3, ...f.map((b) => Math.abs(b.z * 2 + 1 - cz) + 1)), lim = g.def.half - 3;
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * 6.28, k = 1.5 + Math.random() * 3.5, x = cx + Math.sin(a) * (rx * 1.2 + k), z = cz + Math.cos(a) * (rz * 1.2 + k);
    if (Math.abs(x) < lim && Math.abs(z) < lim && !f.some((b) => Math.abs(b.x * 2 + 1 - x) < 1.2 && Math.abs(b.z * 2 + 1 - z) < 1.2) && !resolve(passable(g), x, z, 0.5).hit) return { x, z };
  }
  return null;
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
  private walk = new Walker();
  /** 出不去時（四面是牆又沒有門）改在原地附近走動 */
  private shut = false;
  private wait = 0;
  private cd = 0;
  private aim = 0;
  /** 正在修補的建築與花費的時間 */
  private fix: Building | null = null;
  private fixT = 0;
  constructor(g: Game, w: Worker) {
    this.w = w;
    const q = resolve(g.cs, Math.random() * 10 - 5, 4 + Math.random() * 6, 0.4);
    this.x = q.x; this.z = q.z;
    this.actor = new Actor(`crew${w.who % 4}` as 'crew0');
    g.view.world.add(this.actor.root);
  }
  /** 走到受損最重的地方修補；被牆擋住時走一段後就地修好 */
  private repair(g: Game, dt: number): boolean {
    if (this.fix && !g.s.builds.includes(this.fix)) this.fix = null;
    if (!this.fix) { if ((this.fixT -= dt) > 0) return false; const taken = g.defense.units.map((u) => u.fix); this.fix = damaged(g.s).find((b) => !below(b.x) && !taken.includes(b)) ?? null; this.fixT = this.fix ? 0 : 2; if (!this.fix) return false; }
    const b = this.fix, near = Math.hypot(b.x * 2 + 1 - this.x, b.z * 2 + 1 - this.z) < 2.2, was = Math.floor(this.fixT);
    this.fixT += dt * (near ? 1 : 0.5);
    if (near && Math.floor(this.fixT) !== was) { this.actor.attack(); g.ui.float('🔨', b.x * 2 + 1, b.z * 2 + 1, 'gain'); }
    if (this.fixT < MEND.sec) return true;
    if (mendWorst(g.s, b)) { sfx.build(); g.drawBuild(b); g.ui.dirty(); this.fixT = 0; } else { if (!g.fixTold) { g.fixTold = true; g.ui.toast('修繕的倖存者找不到材料：箱子裡要有原木、石塊或鐵錠', 'bad'); } this.fixT = 20; }
    this.fix = null; return false;
  }
  update(g: Game, dt: number) {
    const w = this.w, r = this.actor.root, idle = injured(g.s, w);
    this.cd -= dt; this.aim -= dt; this.wait -= dt;
    this.actor.hold(idle ? '' : w.job === 'guard' ? 'bow' : w.job === 'gather' ? 'hatchet' : w.job === 'mend' ? 'iron_hammer' : '');
    const foe = !idle && w.job === 'guard' && w.food > 0 ? foeNear(g, this.x, this.z, GUARD_RANGE) : null;
    const hunt = !foe && !idle && w.job === 'guard' && w.food > 0 && !this.shut ? prey(g, this.x, this.z) : null;
    let speed = 0, dir = r.rotation.y;
    if (foe) {
      dir = aimAt(this.x, this.z, foe);
      if (this.cd <= 0) {
        this.cd = 1.3; this.aim = 0.6; sfx.bow();
        g.shoot(this.x + Math.sin(dir) * 0.5, this.z + Math.cos(dir) * 0.5, dir, 24, GUARD_RANGE / 22, GUARD_DMG * (w.sp === 'guard' ? 1.5 : 1), true, 'arrow', false);
      }
    } else if (!idle && w.job === 'mend' && w.food > 0 && this.repair(g, dt)) {
      const q0 = this.fix!, dx = q0.x * 2 + 1 - this.x, dz = q0.z * 2 + 1 - this.z, d = Math.hypot(dx, dz);
      dir = Math.atan2(dx, dz);
      if (d > 1.7) { const a = this.walk.step(g, this, q0.x * 2 + 1, q0.z * 2 + 1, 2.2, dt); if (a !== null) { speed = 2.2; dir = a; } }
    } else if (hunt) {
      const a = this.walk.step(g, this, hunt.x, hunt.z, 3.2, dt);
      if (a === null) { this.shut = true; this.wait = 0; } else { speed = 3.2; dir = a; }
    } else if (!g.panel?.crew) {
      const dx = this.to.x - this.x, dz = this.to.z - this.z, d = Math.hypot(dx, dz);
      if (this.wait <= 0 || d < 0.5) {
        if (d < 0.5 && this.wait > 0 && w.job !== 'guard') { /* 到達後稍作停留 */ } else {
          const a = Math.random() * 6.28, far = w.job === 'guard' ? 5 : w.job === 'gather' ? 13 : 5;
          const fire = w.job === 'cook' ? g.s.builds.find((b) => b.t === 'kitchen' || b.t === 'campfire') : undefined;
          const at = w.job === 'guard' && !this.shut && !idle ? post(g) : null; this.shut = false;
          this.to = at ?? { x: (fire ? fire.x * 2 + 1 : 0) + Math.sin(a) * (fire ? 1.8 : far * Math.random()), z: (fire ? fire.z * 2 + 1 : 4) + Math.cos(a) * (fire ? 1.8 : far * Math.random()) };
          this.wait = at ? 14 + Math.random() * 6 : 4 + Math.random() * 5;
        }
      } else {
        const v = idle ? 0.8 : 1.6, a = this.walk.step(g, this, this.to.x, this.to.z, v, dt);
        if (a === null) { this.shut = true; this.wait = Math.min(this.wait, 1); } else { speed = v; dir = a; }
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

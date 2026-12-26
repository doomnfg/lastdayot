import { inert } from '../../shared/dummy.ts';
import type * as THREE from 'three';
import { count } from '../../shared/inventory.ts';
import { GUARD_DMG, GUARD_RANGE, MEND, mendWorst, runCrew } from '../../shared/crew.ts';
import type { Worker } from '../../shared/crew.ts';
import { crewName } from '../../shared/crew.ts';
import { bornArm, bornPace, kinOf } from '../../shared/beast.ts';
import { hopY } from './kin.ts';
import { away, injured } from '../../shared/trips.ts';
import type { Building } from '../../shared/save.ts';
import { ENEMIES, isMeek } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import { damaged, isNight, maxHp } from '../../shared/rules.ts';
import { LIGHT } from '../../shared/power.ts';
import { below } from '../../shared/cellar.ts';
import { crewMul, hasPerk } from '../../shared/crewlv.ts';
import { crewArm, crewGuard, crewHp, gearOf, SHARP, spendAmmo, TOUGH } from '../../shared/crewgear.ts';
import type { Arm } from '../../shared/crewgear.ts';
import { item } from '../../shared/items.ts';
import { outfitOf } from '../../shared/look.ts';
import { stores } from '../../shared/stock.ts';
import type { Actor } from './models.ts';
import { crewActor, crewOutfit, mesh, turretGeo } from './models.ts';
import { passable, Walker } from './path.ts';
import { bedAt, bedSide, shareBeds } from './beds.ts';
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

/** 自備的弓：沒有配發武器或沒有子彈時使用 */
export const ownBow = (w: Worker) => ({ dmg: GUARD_DMG * bornArm(w, true).dmg * (w.sp === 'guard' ? 1.5 : 1) * crewMul(w), range: GUARD_RANGE + bornArm(w, true).range + (hasPerk(w, 'sharp') ? SHARP.range : 0), cd: 1.3 * (hasPerk(w, 'sharp') ? SHARP.cd : 1) });
/** 用自備的武器遠程攻擊：弓箭，或緋月的狐火 */
export function bowShot(g: Game, w: Worker, x: number, z: number, dir: number, b: { range: number; dmg: number }) {
  const fox = kinOf(w) === 'fox'; if (fox) sfx.flame(); else sfx.bow();
  const s = g.shoot(x, z, dir, fox ? 17 : 24, b.range / (fox ? 16 : 22), b.dmg, true, fox ? 'star' : 'arrow', false); s.aid = fox ? ['burn'] : []; s.who = w; if (fox) g.moves.fx.tail(s, 'fire');
}
export const downSec = (w: Worker) => TOUGH.down * (hasPerk(w, 'quick') ? 0.5 : 1);
/** 專長「救護員」：定時替附近的玩家與守衛補血；回傳下次的秒數 */
export function medicTick(g: Game, w: Worker, at: { x: number; z: number }, left: number): number {
  if (left > 0 || !hasPerk(w, 'medic')) return left;
  const p = g.p, max = maxHp(g.s), near = Math.hypot(p.x - at.x, p.z - at.z) < 8; let any = false;
  if (near && p.hp > 0 && p.hp < max) { p.hp = Math.min(max, p.hp + max * 0.04); any = true; }
  if (p.zone === 'home') for (const u of g.defense.units) { const m = crewHp(g.s, u.w); if (u.rest <= 0 && u.hp < m && Math.hypot(u.x - at.x, u.z - at.z) < 8) { u.hp = Math.min(m, u.hp + m * 0.04); any = true; } }
  if (any) { g.powers.wave('#8fe0a0', 2.2, at.x, at.z); g.ui.dirty(); }
  return 8;
}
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
  /** 血量只在現場計算；倒下時 rest 為還要多久站起來 */
  hp: number; rest = 0; hop = 0;
  readonly fly = false;
  /** 今晚睡的床；lie 為已經躺下，stuck 為走不到床邊的秒數 */
  bed: Building | null = null; lie = false; private stuck = 0; private side: { x: number; z: number } | null = null; private sideOf: Building | null = null; private zz = 0;
  /** 夜裡可以去睡：不是站崗的守衛，也沒有倒下 */
  wake() { this.bed = null; this.stuck = 0; }
  get sleepy() { return this.rest <= 0 && this.stuck < 20 && (this.w.job !== 'guard' || injured(this.g.s, this.w)); }
  private calm = 0;
  private dry = false; private dryT = 0; private told = false;
  private bar: THREE.Group;
  private wait = 0;
  private care = 8; private art = 4;
  private cd = 0;
  private aim = 0;
  /** 正在修補的建築與花費的時間 */
  private fix: Building | null = null;
  private fixT = 0;
  private g: Game;
  constructor(g: Game, w: Worker) {
    this.w = w; this.g = g;
    const q = resolve(g.cs, Math.random() * 10 - 5, 4 + Math.random() * 6, 0.4);
    this.x = q.x; this.z = q.z; this.hp = crewHp(g.s, w); this.bar = g.lifeBar('#6fbf6a');
    this.actor = crewActor(w.who);
    g.view.world.add(this.actor.root);
  }
  /** 正在站崗，喪屍會把他當成目標 */
  get onDuty() { return this.w.job === 'guard' && this.w.food > 0 && this.rest <= 0; }
  dispose() { this.actor.dispose(); this.bar.removeFromParent(); ((this.bar.children[1] as THREE.Mesh).material as THREE.Material).dispose(); }
  /** 被喪屍打中；g 由 Defense 提供 */
  hurt(dmg: number) {
    if (this.rest > 0) return;
    const g = this.g, n = Math.max(1, Math.round(dmg * (1 - crewGuard(this.w)) * g.kin.guard));
    this.hp -= n; this.calm = TOUGH.calm; this.actor.hit(); g.ui.float(`-${n}`, this.x, this.z, 'hurt');
    if (this.hp <= 0) { this.hp = 0; this.rest = downSec(this.w); g.ui.toast(`${crewName(this.w.who)}倒下了，${downSec(this.w)} 秒後恢復`, 'bad'); }
  }
  /** 換上配發的防具；沒有配發過就維持原本的打扮 */
  private dress() {
    const now = gearOf(this.w).map((x) => x?.id).join(); if (now === this.worn || (!this.w.gear && !this.dressed)) return;
    this.worn = now;
    this.dressed = true; const { face, color } = crewOutfit(this.w.who);
    this.actor.dress({ ...outfitOf({ equip: gearOf(this.w), look: { dye: {}, face } }), color });
  }
  private dressed = false; private worn = '';
  /** 目前能用的武器；箱子裡沒有子彈時退回自備的弓 */
  private arm(g: Game, dt: number): Arm | null {
    const a = crewArm(this.w); if (!a?.ammo) { this.dry = false; return a; }
    if ((this.dryT -= dt) <= 0) {
      this.dryT = 0.5; this.dry = !stores(g.s).some((x) => count(x.slots, a.ammo!));
      if (!this.dry) this.told = false; else if (!this.told && this.w.job === 'guard') { this.told = true; g.ui.toast(`儲物箱沒有${item(a.ammo).name}，${crewName(this.w.who)}改用自己的弓`, 'bad'); }
    }
    return this.dry ? null : a;
  }
  private strike(g: Game, a: Arm | null, foe: Enemy, dir: number) {
    const x = this.x + Math.sin(dir) * 0.5, z = this.z + Math.cos(dir) * 0.5;
    if (!a) { const b = ownBow(this.w); this.cd = b.cd * g.kin.beat(this.w); this.aim = 0.6; bowShot(g, this.w, x, z, dir, b); return; }
    this.cd = a.cd * g.kin.beat(this.w);
    if (!a.ammo) { this.actor.attack(); sfx.swing(); g.aidHit(foe, a.dmg, a.marks, this.w); return; }
    if (!spendAmmo(g.s, a)) { this.dryT = 0; return; }
    this.aim = 0.6; const arrow = a.ammo === 'arrow', v = arrow ? 24 : 42; if (arrow) sfx.bow(); else sfx.turret();
    for (let k = 0; k < a.pellets; k++) Object.assign(g.shoot(x, z, dir + (a.pellets > 1 ? (k / (a.pellets - 1) - 0.5) * 0.42 : (Math.random() - 0.5) * a.spread), v, a.range / v, a.dmg, true, arrow ? 'arrow' : 'bullet', false), { aid: a.marks, who: this.w });
  }
  private drawBar(g: Game, max: number) {
    const b = this.bar, k = Math.max(0.001, this.hp / max); b.visible = this.hp < max;
    b.position.set(this.x, 2.25, this.z); b.quaternion.copy(g.view.camera.quaternion); b.children[1].scale.x = k; b.children[1].position.x = (k - 1) / 2;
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
  /** 走到床邊躺下；走不到時照平常走動 */
  private turnIn(g: Game, dt: number): boolean {
    const b = this.bed!, r = this.actor.root; if (this.sideOf !== b || !this.side) { this.sideOf = b; this.side = bedSide(g, b); this.lie = false; }
    if (!this.side) { this.stuck = 99; return false; }
    const { x, z } = this.side, d = Math.hypot(x - this.x, z - this.z);
    if (this.lie || d < 0.7) {
      const at = bedAt(b); this.lie = true; this.x = x; this.z = z; this.actor.hold('');
      r.rotation.order = 'YXZ'; r.rotation.set(-Math.PI / 2, at.a, 0); r.position.set(at.x + Math.sin(at.a) * 0.88, 0.68, at.z + Math.cos(at.a) * 0.88);
      if ((this.zz -= dt) <= 0) { this.zz = 5 + Math.random() * 3; if (Math.hypot(at.x - g.p.x, at.z - g.p.z) < 12) g.ui.float('💤', at.x, at.z, 'gain'); }
      this.actor.update(dt, 0); return true;
    }
    const a = this.walk.step(g, this, x, z, 1.8, dt); if (a === null) { this.stuck += dt * 4; return false; }
    this.stuck += dt / 3; const v = a - r.rotation.y; r.rotation.y += Math.atan2(Math.sin(v), Math.cos(v)) * Math.min(1, dt * 9); r.position.set(this.x, 0, this.z); this.actor.update(dt, 1.8); return true;
  }
  update(g: Game, dt: number) {
    const w = this.w, r = this.actor.root, idle = injured(g.s, w);
    this.cd -= dt; this.aim -= dt; this.wait -= dt;
    this.dress(); const max = crewHp(g.s, w); this.drawBar(g, max);
    if (this.rest > 0) {
      if ((this.rest -= dt) <= 0) { this.hp = max; this.calm = 0; g.ui.toast(`${crewName(w.who)}重新站起來了`, 'good'); }
      r.rotation.x = -1.2; r.position.set(this.x, 0.15, this.z); this.actor.update(dt, 0); return;
    }
    r.rotation.x = 0; r.rotation.order = 'XYZ'; if (!this.bed) { this.lie = false; }
    if (this.bed && this.turnIn(g, dt)) return;
    if ((this.calm -= dt) <= 0 && this.hp < max) this.hp = Math.min(max, this.hp + TOUGH.regen * dt);
    const arm = w.job === 'guard' ? this.arm(g, dt) : null, reach = arm ? arm.range + (arm.ammo ? 0 : 0.5) : ownBow(w).range;
    if (!idle && w.job === 'guard') { this.care = medicTick(g, w, this, this.care - dt); if (w.food > 0) this.art = g.kin.tick(w, this, this.art - dt, ownBow(w).dmg); }
    this.actor.hold(idle ? '' : w.job === 'guard' ? arm?.id ?? (kinOf(w) === 'fox' ? 'kin_fox' : 'bow') : w.job === 'gather' ? 'hatchet' : w.job === 'mend' ? 'iron_hammer' : '');
    const foe = !idle && w.job === 'guard' && w.food > 0 ? foeNear(g, this.x, this.z, reach) : null;
    const hunt = !foe && !idle && w.job === 'guard' && w.food > 0 && !this.shut ? prey(g, this.x, this.z) : null;
    let speed = 0, dir = r.rotation.y;
    if (foe) {
      dir = aimAt(this.x, this.z, foe);
      if (this.cd <= 0) this.strike(g, arm, foe, dir);
    } else if (!idle && w.job === 'mend' && w.food > 0 && this.repair(g, dt)) {
      const q0 = this.fix!, dx = q0.x * 2 + 1 - this.x, dz = q0.z * 2 + 1 - this.z, d = Math.hypot(dx, dz);
      dir = Math.atan2(dx, dz);
      if (d > 1.7) { const a = this.walk.step(g, this, q0.x * 2 + 1, q0.z * 2 + 1, 2.2, dt); if (a !== null) { speed = 2.2; dir = a; } }
    } else if (hunt) {
      const a = this.walk.step(g, this, hunt.x, hunt.z, 3.2 * bornPace(w), dt);
      if (a === null) { this.shut = true; this.wait = 0; } else { speed = 3.2 * bornPace(w); dir = a; }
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
    this.hop = Math.max(0, this.hop - dt); r.position.set(this.x, hopY(this), this.z);
    this.actor.update(dt, speed, { aim: this.aim > 0 });
  }
}

/** 避難所的倖存者與自動砲塔 */
export class Defense {
  units: CrewUnit[] = [];
  private guns = new Map<number, { o: THREE.Mesh; cd: number; warn: boolean }>();
  private tick = 0; private night = 0;
  /** 敵人看得到、也比較近的守衛；敵人會改打他 */
  tank(g: Game, x: number, z: number): CrewUnit | null {
    let best: CrewUnit | null = null, bd = 9;
    for (const u of this.units) { if (!u.onDuty || injured(g.s, u.w)) continue; const d = Math.hypot(u.x - x, u.z - z) - (kinOf(u.w) === 'tiger' ? g.kin.pull : 0); if (d < bd && !blocked(g.cs, x, z, u.x, u.z)) { bd = d; best = u; } }
    return best;
  }
  update(g: Game, dt: number) {
    if ((this.tick -= dt) <= 0) {
      this.tick = 0.5;
      const out = g.s.crew.filter(away);
      if (runCrew(g.s)) g.ui.dirty();
      for (const w of out) if (!w.trip) { sfx.craft(); g.ui.toast(`${crewName(w.who)}回來了${injured(g.s, w) ? '，但受了傷' : ''}！去找對方收下物資`, injured(g.s, w) ? 'bad' : 'good'); g.checkCodex(); g.ui.save(); }
      const here = (w: Worker) => g.s.crew.includes(w) && !away(w);
      for (const u of this.units) if (!here(u.w)) u.dispose();
      this.units = this.units.filter((u) => here(u.w));
      for (const w of g.s.crew) if (!away(w) && !this.units.some((u) => u.w === w)) this.units.push(new CrewUnit(g, w));
    }
    if ((this.night -= dt) <= 0) { this.night = 0.5; shareBeds(g, this.units, isNight(g.s.time) && !g.s.horde.wave); }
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

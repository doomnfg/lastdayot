import * as THREE from 'three';
import { count1 } from '../../shared/codex.ts';
import { DASH, DMG, FIELD, firstAid, JOBS4, POWERS, PULSE, ROAR, TRAP, TURRET, VOLLEY } from '../../shared/job.ts';
import type { PowerId } from '../../shared/job.ts';
import { maxHp } from '../../shared/rules.ts';
import { sfx } from './audio.ts';
import { aimAt, foeNear } from './crew.ts';
import type { Enemy, Game } from './game.ts';
import { mesh, trapGeo, turretGeo } from './models.ts';
import { resolve } from './physics.ts';

type Kind = 'trap' | 'field' | 'turret';
interface Placed { k: Kind; x: number; z: number; t: number; cd: number; o: THREE.Object3D }
const ringGeo = new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const flat = (g: THREE.BufferGeometry, color: string, opacity: number) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
/** 體型大的敵人暈眩時間減半 */
const stunOf = (e: Enemy, sec: number) => (['brute', 'boss', 'titan', 'breaker'].includes(e.t) ? sec / 2 : sec);

/** 職業的主動技能：冷卻、衝刺、陷阱、治療圈與臨時砲塔 */
export class Powers {
  cd = [0, 0];
  /** 戰吼剩餘秒數 */
  roar = 0;
  private g: Game;
  private rush: { x: number; z: number; left: number; hit: Set<Enemy> } | null = null;
  private put: Placed[] = [];
  private waves: { o: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; r: number }[] = [];
  private aura = flat(ringGeo, '#ff9a48', 0.7);
  constructor(g: Game) { this.g = g; this.aura.scale.setScalar(0.9); }
  get list(): PowerId[] { return this.g.s.job ? [...JOBS4[this.g.s.job].powers] : []; }
  get dashing() { return !!this.rush; }
  /** 換區時清掉場上的東西，冷卻保留 */
  clear() {
    for (const p of this.put) p.o.removeFromParent();
    for (const w of this.waves) { w.o.removeFromParent(); w.o.material.dispose(); }
    this.put = []; this.waves = []; this.rush = null; this.aura.removeFromParent();
  }
  reset() { this.clear(); this.cd = [0, 0]; this.roar = 0; }
  cast(i: number) {
    const g = this.g, id = this.list[i], no = (m: string) => { sfx.error(); g.ui.toast(m, 'bad'); };
    if (!id) return no('還沒有職業，按 G 選擇');
    if (this.cd[i] > 0) return no(`${POWERS[id].name}還要 ${Math.ceil(this.cd[i])} 秒`);
    if (g.p.zone === 'village' && !g.siege && id !== 'aid' && id !== 'field') return no('村莊裡不能動武');
    const { x, z } = g.p, lv = g.p.level, near = (r: number) => g.enemies.filter((e) => Math.hypot(e.x - x, e.z - z) < r);
    if (id === 'aid') {
      const n = firstAid(g.s);
      if (n < 1) return no('生命已滿');
      sfx.eat(); g.ui.float(`+${n}`, x, z, 'gain'); this.wave('#7dffa0', 1.8);
    } else if (id === 'dash') {
      const d = g.heading();
      this.rush = { x: d.x, z: d.z, left: DASH.range, hit: new Set() }; sfx.swing(); sfx.snort();
    } else if (id === 'roar') {
      this.roar = ROAR.sec; sfx.roar(); g.view.shake = 0.5; this.wave('#ff9a48', ROAR.slow);
      for (const e of near(ROAR.slow)) { e.slow = 4; g.wake(e); }
    } else if (id === 'pulse') {
      sfx.shot(); sfx.mine(); g.view.shake = 0.6; this.wave('#8fd8ff', PULSE.r);
      for (const e of near(PULSE.r)) { e.stun = Math.max(e.stun, stunOf(e, PULSE.stun)); g.damage(e, DMG.pulse(lv), false, false, []); }
    } else if (id === 'volley') {
      const a = g.aimAngle(VOLLEY.range); sfx.bow();
      for (let k = 0; k < VOLLEY.n; k++) { const b = a + (k / (VOLLEY.n - 1) - 0.5) * 0.9; g.shoot(x + Math.sin(b) * 0.5, z + Math.cos(b) * 0.5, b, 24, VOLLEY.range / 24, DMG.volley(lv), true, 'arrow', false, ['slow']); }
    } else if (id === 'trap') {
      const old = this.put.filter((p) => p.k === 'trap');
      if (old.length >= TRAP.max) this.remove(old[0]);
      this.place('trap', x, z, TRAP.sec, mesh(trapGeo())); sfx.build();
    } else if (id === 'field') {
      const o = new THREE.Group(); o.add(flat(discGeo, '#54e08a', 0.16), flat(ringGeo, '#8dffb0', 0.8)); o.scale.set(FIELD.r, 1, FIELD.r); o.position.y = 0.06;
      this.place('field', x, z, FIELD.sec, o); sfx.level();
    } else {
      const d = g.heading(), q = resolve(g.cs, x + d.x * 1.2, z + d.z * 1.2, 0.5), o = mesh(turretGeo());
      for (const p of this.put.filter((p) => p.k === 'turret')) this.remove(p);
      o.position.y = 0.45; this.place('turret', q.x, q.z, TURRET.sec, o); sfx.build();
    }
    this.cd[i] = POWERS[id].cd; count1(g.s, 'power'); g.ui.dirty();
  }
  private place(k: Kind, x: number, z: number, t: number, o: THREE.Object3D) {
    o.position.x = x; o.position.z = z; this.g.view.world.add(o); this.put.push({ k, x, z, t, cd: 0, o });
  }
  private remove(p: Placed) { p.o.removeFromParent(); this.put.splice(this.put.indexOf(p), 1); }
  private wave(color: string, r: number) {
    const o = flat(ringGeo, color, 0.9); o.position.set(this.g.p.x, 0.15, this.g.p.z);
    this.g.view.world.add(o); this.waves.push({ o, t: 0, r });
  }
  update(dt: number) {
    const g = this.g, p = g.p, lv = p.level;
    this.cd = this.cd.map((c) => Math.max(0, c - dt)); this.roar = Math.max(0, this.roar - dt);
    if (this.roar > 0) { if (!this.aura.parent) g.view.world.add(this.aura); this.aura.position.set(p.x, 0.08, p.z); } else if (this.aura.parent) this.aura.removeFromParent();
    if (this.rush) this.dash(this.rush, dt);
    for (const s of [...this.put]) {
      if ((s.t -= dt) <= 0) { this.remove(s); continue; }
      if (s.k === 'trap') {
        const e = g.enemies.find((e) => Math.hypot(e.x - s.x, e.z - s.z) < 1.5); // 比敵人的攻擊距離略大，站在陷阱上也抓得到
        if (e) { this.remove(s); e.stun = Math.max(e.stun, stunOf(e, TRAP.stun)); sfx.break(); g.damage(e, DMG.trap(lv), false, false, []); }
      } else if (s.k === 'field') {
        if (Math.hypot(p.x - s.x, p.z - s.z) < FIELD.r && p.hp > 0) p.hp = Math.min(maxHp(g.s), p.hp + maxHp(g.s) * FIELD.heal * dt);
        for (const e of g.enemies) if (Math.hypot(e.x - s.x, e.z - s.z) < FIELD.r) e.slow = Math.max(e.slow, 0.3);
      } else {
        const foe = foeNear(g, s.x, s.z, TURRET.range); s.cd -= dt;
        if (!foe) { s.o.rotation.y += dt * 0.4; continue; }
        const a = aimAt(s.x, s.z, foe); s.o.rotation.y = a;
        if (s.cd > 0) continue;
        s.cd = TURRET.cd; sfx.turret();
        if (Math.hypot(foe.x - s.x, foe.z - s.z) < 1.6) g.damage(foe, DMG.turret(lv), false, false, []);
        else g.shoot(s.x + Math.sin(a) * 0.7, s.z + Math.cos(a) * 0.7, a, 42, TURRET.range / 40, DMG.turret(lv), true, 'bullet', false, []);
      }
    }
    for (const w of [...this.waves]) {
      w.t += dt * 2.6; w.o.scale.setScalar(Math.max(0.01, w.r * Math.min(1, w.t))); w.o.material.opacity = Math.max(0, 0.9 * (1.3 - w.t));
      if (w.t >= 1.3) { w.o.removeFromParent(); w.o.material.dispose(); this.waves.splice(this.waves.indexOf(w), 1); }
    }
  }
  /** 分小步移動，才不會穿牆；停在地圖邊緣前，避免誤開世界地圖 */
  private dash(r: NonNullable<Powers['rush']>, dt: number) {
    const g = this.g, p = g.p, lim = Math.max(g.def.half - 1.8, Math.abs(p.x), Math.abs(p.z));
    for (let go = Math.min(r.left, 26 * dt); go > 0; go -= 0.2) {
      const step = Math.min(0.2, go), q = resolve(g.cs, p.x + r.x * step, p.z + r.z * step, 0.36), moved = Math.hypot(q.x - p.x, q.z - p.z);
      p.x = Math.max(-lim, Math.min(lim, q.x)); p.z = Math.max(-lim, Math.min(lim, q.z)); r.left -= step;
      if (moved < step * 0.4) r.left = 0;
      for (const e of [...g.enemies]) if (!r.hit.has(e) && Math.hypot(e.x - p.x, e.z - p.z) < 1.3) {
        r.hit.add(e); e.stun = Math.max(e.stun, stunOf(e, DASH.stun)); g.damage(e, DMG.dash(p.level), false, false, ['knock']);
      }
      if (r.left <= 0) break;
    }
    if (r.left <= 0.001) this.rush = null;
  }
}

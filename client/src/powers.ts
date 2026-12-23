import * as THREE from 'three';
import { count1 } from '../../shared/codex.ts';
import { BARRAGE, BASTION, DASH, DMG, DRONE, FIELD, firstAid, GAS, JOBS4, POWERS, PULSE, RESCUE, ROAR, SNIPE, TRAP, TURRET, VANISH, VOLLEY, WHIRL } from '../../shared/job.ts';
import type { PowerId } from '../../shared/job.ts';
import { coolOf, powerMul, practice } from '../../shared/mastery.ts';
import { BRANCHES } from '../../shared/branch.ts';
import { maxHp } from '../../shared/rules.ts';
import { sfx } from './audio.ts';
import { aimAt, foeNear } from './crew.ts';
import { isAnimal, isBig } from '../../shared/zones.ts';
import type { Enemy, Game } from './game.ts';
import { bombGeo, droneGeo, mesh, trapGeo, turretGeo } from './models.ts';
import { resolve } from './physics.ts';

type Kind = 'trap' | 'field' | 'turret' | 'gas' | 'shell' | 'drone' | 'bomb';
interface Placed { k: Kind; x: number; z: number; t: number; cd: number; o: THREE.Object3D; dmg?: number }
const ringGeo = new THREE.RingGeometry(0.94, 1, 48).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
const puffGeo = new THREE.IcosahedronGeometry(0.8, 1);
const flat = (g: THREE.BufferGeometry, color: string, opacity: number) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
/** 體型大的敵人暈眩時間減半 */
const stunOf = (e: Enemy, sec: number) => (isBig(e.t) ? sec / 2 : sec);

/** 職業的主動技能：冷卻、衝刺、陷阱、治療圈與臨時砲塔 */
export class Powers {
  cd = [0, 0, 0];
  /** 戰吼剩餘秒數 */
  roar = 0;
  /** 旋風斬、不動堡壘、隱身、起死回生的剩餘秒數 */
  whirl = 0;
  bastion = 0;
  hidden = 0;
  rescue = 0;
  private spin = 0;
  private haze = 0;
  private g: Game;
  private rush: { x: number; z: number; left: number; hit: Set<Enemy> } | null = null;
  private put: Placed[] = [];
  private waves: { o: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; r: number }[] = [];
  private bolts: { o: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>; t: number }[] = [];
  private aura = flat(ringGeo, '#ff9a48', 0.7);
  private shield = flat(ringGeo, '#8fd8ff', 0.8);
  constructor(g: Game) { this.g = g; this.aura.scale.setScalar(0.9); }
  get list(): PowerId[] { const { job, branch } = this.g.s; return job ? [...JOBS4[job].powers, ...(branch ? [BRANCHES[branch].power] : [])] : []; }
  /** 技能傷害，計入等級與熟練度 */
  private hit(id: keyof typeof DMG) { return Math.round(DMG[id](this.g.p.level) * powerMul(this.g.s, id)); }
  get dashing() { return !!this.rush; }
  /** 換區時清掉場上的東西，冷卻保留 */
  clear() {
    for (const p of this.put) p.o.removeFromParent();
    for (const w of this.waves) { w.o.removeFromParent(); w.o.material.dispose(); }
    this.smoke(null);
    for (const b of this.bolts) this.unbolt(b);
    this.bolts = []; this.put = []; this.waves = []; this.rush = null; this.aura.removeFromParent(); this.shield.removeFromParent(); this.whirl = 0; this.reveal(true);
  }
  reset() { this.clear(); this.cd = [0, 0, 0]; this.roar = this.bastion = this.rescue = 0; }
  /** 出手後現身 */
  reveal(hit: boolean) { if (hit && this.hidden) { this.hidden = 0; this.g.actor.fade(1); } }
  /** 起死回生：倒下時站起來並震退周圍 */
  revive(): boolean {
    const g = this.g;
    if (this.rescue <= 0) return false;
    this.rescue = 0; g.p.hp = Math.round(maxHp(g.s) * RESCUE.hp * powerMul(g.s, 'rescue')); sfx.level(); this.wave('#7dffa0', 5); g.ui.toast('起死回生！', 'good');
    for (const e of g.enemies) if (Math.hypot(e.x - g.p.x, e.z - g.p.z) < 5) e.stun = Math.max(e.stun, 2);
    g.ui.save(); return true;
  }
  cast(i: number) {
    const g = this.g, id = this.list[i], no = (m: string) => { sfx.error(); g.ui.toast(m, 'bad'); };
    if (!id) return no('還沒有職業，按 G 選擇');
    if (this.cd[i] > 0) return no(`${POWERS[id].name}還要 ${Math.ceil(this.cd[i])} 秒`);
    if (g.p.zone === 'village' && !g.siege && id !== 'aid' && id !== 'field' && id !== 'rescue') return no('村莊裡不能動武');
    const { x, z } = g.p, k = powerMul(g.s, id), near = (r: number) => g.enemies.filter((e) => Math.hypot(e.x - x, e.z - z) < r);
    // 附近有敵人才累積熟練度；急救要真的補到血才會走到最後，一律計入
    const fight = id === 'aid' || near(14).some((e) => !isAnimal(e.t));
    if (id === 'aid') {
      const n = firstAid(g.s, k);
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
      for (const e of near(PULSE.r)) { e.stun = Math.max(e.stun, stunOf(e, PULSE.stun)); g.damage(e, this.hit('pulse'), false, false, []); }
    } else if (id === 'volley') {
      const a = g.aimAngle(VOLLEY.range); sfx.bow();
      for (let k = 0; k < VOLLEY.n; k++) { const b = a + (k / (VOLLEY.n - 1) - 0.5) * 0.9; g.shoot(x + Math.sin(b) * 0.5, z + Math.cos(b) * 0.5, b, 24, VOLLEY.range / 24, this.hit('volley'), true, 'arrow', false, ['slow']); }
    } else if (id === 'trap') {
      const old = this.put.filter((p) => p.k === 'trap');
      if (old.length >= TRAP.max) this.remove(old[0]);
      this.place('trap', x, z, TRAP.sec, mesh(trapGeo())); sfx.build();
    } else if (id === 'field') {
      const o = new THREE.Group(); o.add(flat(discGeo, '#54e08a', 0.16), flat(ringGeo, '#8dffb0', 0.8)); o.scale.set(FIELD.r, 1, FIELD.r); o.position.y = 0.06;
      this.place('field', x, z, FIELD.sec, o); sfx.level();
    } else if (id === 'whirl') {
      this.whirl = WHIRL.sec; this.spin = 0; sfx.swing();
    } else if (id === 'bastion') {
      this.bastion = BASTION.sec * k; sfx.build(); this.wave('#8fd8ff', 3);
    } else if (id === 'snipe') {
      const a = g.aimAngle(SNIPE.range); sfx.shot(); g.view.shake = 0.9;
      g.shoot(x + Math.sin(a) * 0.5, z + Math.cos(a) * 0.5, a, 55, SNIPE.range / 55, this.hit('snipe'), true, 'bullet', this.hidden > 0, []).pierce = new Set();
    } else if (id === 'vanish') {
      this.hidden = VANISH.sec * k; g.actor.fade(0.3); sfx.swing(); this.wave('#6a5a8a', 2.5);
    } else if (id === 'rescue') {
      this.rescue = RESCUE.sec; sfx.level(); this.wave('#7dffa0', 2);
    } else if (id === 'gas') {
      const q = g.aimSpot(GAS.range), o = new THREE.Group(); o.add(flat(discGeo, '#9ad83a', 0.3), flat(ringGeo, '#c8f06a', 0.8)); o.scale.set(GAS.r, 1, GAS.r); o.position.y = 0.07;
      this.place('gas', q.x, q.z, GAS.sec, o); sfx.break();
    } else if (id === 'barrage') {
      const q = g.aimSpot(BARRAGE.range); sfx.horn();
      for (let k = 0; k < BARRAGE.n; k++) {
        const a = k * 2.4, r = k ? 1.6 : 0, o = flat(ringGeo, '#ff5a3a', 0.9); o.scale.setScalar(BARRAGE.r); o.position.y = 0.1;
        this.place('shell', q.x + Math.sin(a) * r, q.z + Math.cos(a) * r, 0.8 + k * BARRAGE.gap, o);
      }
    } else if (id === 'drone') {
      for (const p of this.put.filter((p) => p.k === 'drone')) this.remove(p);
      const o = mesh(droneGeo()); o.position.y = 2.3; this.place('drone', x, z, DRONE.sec, o); sfx.build();
    } else {
      const d = g.heading(), q = resolve(g.cs, x + d.x * 1.2, z + d.z * 1.2, 0.5), o = mesh(turretGeo());
      for (const p of this.put.filter((p) => p.k === 'turret')) this.remove(p);
      o.position.y = 0.45; this.place('turret', q.x, q.z, TURRET.sec, o); sfx.build();
    }
    if (id !== 'vanish' && id !== 'aid' && id !== 'field' && id !== 'rescue') this.reveal(true);
    this.cd[i] = coolOf(g.s, id); if (fight) this.train(id); count1(g.s, 'power'); g.ui.dirty();
  }
  private train(id: PowerId) {
    const up = practice(this.g.s, id);
    if (up) { sfx.level(); this.g.ui.toast(`${POWERS[id].name}熟練度升到 ${up} 級！按 G 選擇強化`, 'good'); this.g.ui.save(); }
  }
  private place(k: Kind, x: number, z: number, t: number, o: THREE.Object3D) {
    o.position.x = x; o.position.z = z; this.g.view.world.add(o); this.put.push({ k, x, z, t, cd: 0, o });
  }
  private remove(p: Placed) { p.o.removeFromParent(); this.put.splice(this.put.indexOf(p), 1); }
  private puffs: THREE.Group | null = null;
  /** 事件地點上升的煙霧；傳 null 收掉 */
  smoke(at: { x: number; z: number } | null, color = '#ff4a3a') {
    if (this.puffs) { this.puffs.removeFromParent(); this.puffs.children.forEach((c) => ((c as THREE.Mesh).material as THREE.Material).dispose()); this.puffs = null; }
    if (!at) return;
    this.puffs = new THREE.Group(); this.puffs.position.set(at.x + 1.6, 0, at.z - 1.2);
    for (let i = 0; i < 9; i++) this.puffs.add(new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })));
    this.g.view.world.add(this.puffs);
  }
  private unbolt(b: { o: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial> }) { b.o.removeFromParent(); b.o.geometry.dispose(); b.o.material.dispose(); }
  /** 兩點間一閃而過的電弧 */
  bolt(x1: number, z1: number, x2: number, z2: number) {
    const n = 7, j = (i: number) => (i && i < n ? (Math.random() - 0.5) * 0.6 : 0);
    const o = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(x1 + (x2 - x1) * i / n + j(i), 1.1 + j(i), z1 + (z2 - z1) * i / n + j(i)))), new THREE.LineBasicMaterial({ color: '#bfe6ff', transparent: true }));
    this.g.view.world.add(o); this.bolts.push({ o, t: 0.25 });
  }
  /** 向外擴散的光圈 */
  wave(color: string, r: number, x = this.g.p.x, z = this.g.p.z) {
    const o = flat(ringGeo, color, 0.9); o.position.set(x, 0.15, z);
    this.g.view.world.add(o); this.waves.push({ o, t: 0, r });
  }
  update(dt: number) {
    const g = this.g, p = g.p;
    this.cd = this.cd.map((c) => Math.max(0, c - dt)); this.roar = Math.max(0, this.roar - dt);
    if (this.roar > 0) { if (!this.aura.parent) g.view.world.add(this.aura); this.aura.position.set(p.x, 0.08, p.z); } else if (this.aura.parent) this.aura.removeFromParent();
    if (this.rush) this.dash(this.rush, dt);
    this.states(dt);
    for (const s of [...this.put]) {
      if ((s.t -= dt) <= 0) { this.remove(s); if (s.k === 'shell') this.boom(s.x, s.z); else if (s.k === 'bomb') { sfx.shot(); g.view.shake = Math.max(g.view.shake, 0.6); this.wave('#ff6a8a', 2, s.x, s.z); g.blastMe(s.x, s.z, 1.9, s.dmg ?? 0); if (g.paused) return; } continue; }
      if (s.k === 'shell' || s.k === 'bomb') continue;
      if (s.k === 'gas') {
        s.cd -= dt; const tick = s.cd <= 0; if (tick) s.cd = 0.5;
        for (const e of [...g.enemies]) if (Math.hypot(e.x - s.x, e.z - s.z) < GAS.r) { e.slow = Math.max(e.slow, 0.6); if (tick) g.damage(e, this.hit('gas') / 2, false, false, []); }
        continue;
      }
      if (s.k === 'trap') {
        const e = g.enemies.find((e) => Math.hypot(e.x - s.x, e.z - s.z) < 1.5); // 比敵人的攻擊距離略大，站在陷阱上也抓得到
        if (e) { this.remove(s); e.stun = Math.max(e.stun, stunOf(e, TRAP.stun)); sfx.break(); g.damage(e, this.hit('trap'), false, false, []); }
      } else if (s.k === 'field') {
        if (Math.hypot(p.x - s.x, p.z - s.z) < FIELD.r && p.hp > 0) p.hp = Math.min(maxHp(g.s), p.hp + maxHp(g.s) * FIELD.heal * powerMul(g.s, 'field') * dt);
        for (const e of g.enemies) if (Math.hypot(e.x - s.x, e.z - s.z) < FIELD.r) e.slow = Math.max(e.slow, 0.3);
      } else {
        const fly = s.k === 'drone', def = fly ? DRONE : TURRET, dmg = fly ? this.hit('drone') : this.hit('turret');
        if (fly) { const k = Math.min(1, dt * 4); s.x += (p.x + 1.1 - s.x) * k; s.z += (p.z - 0.8 - s.z) * k; s.o.position.set(s.x, 2.3 + Math.sin(s.t * 4) * 0.1, s.z); }
        const foe = foeNear(g, s.x, s.z, def.range); s.cd -= dt;
        if (!foe) { s.o.rotation.y += dt * 0.4; continue; }
        const a = aimAt(s.x, s.z, foe); s.o.rotation.y = a;
        if (s.cd > 0) continue;
        s.cd = def.cd; sfx.turret();
        if (Math.hypot(foe.x - s.x, foe.z - s.z) < 1.6) g.damage(foe, dmg, false, false, []);
        else g.shoot(s.x + Math.sin(a) * 0.7, s.z + Math.cos(a) * 0.7, a, 42, def.range / 40, dmg, true, 'bullet', false, []);
      }
    }
    this.haze = (this.haze + dt * 0.16) % 1;
    this.puffs?.children.forEach((c, i) => { const k = (this.haze + i / 9) % 1; c.position.set(Math.sin(i * 2 + k * 3) * k * 0.9, 0.2 + k * 6, Math.cos(i * 3) * k * 0.6); c.scale.setScalar(0.3 + k * 1.1); ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - k); });
    for (const b of [...this.bolts]) { b.t -= dt; b.o.material.opacity = Math.max(0, b.t * 4); if (b.t <= 0) { this.unbolt(b); this.bolts.splice(this.bolts.indexOf(b), 1); } }
    for (const w of [...this.waves]) {
      w.t += dt * 2.6; w.o.scale.setScalar(Math.max(0.01, w.r * Math.min(1, w.t))); w.o.material.opacity = Math.max(0, 0.9 * (1.3 - w.t));
      if (w.t >= 1.3) { w.o.removeFromParent(); w.o.material.dispose(); this.waves.splice(this.waves.indexOf(w), 1); }
    }
  }
  /** 進階技能的持續狀態 */
  private states(dt: number) {
    const g = this.g, p = g.p;
    if (this.whirl > 0) {
      this.whirl -= dt; this.spin -= dt; g.face += dt * 16;
      if (this.spin <= 0) { this.spin = WHIRL.tick; sfx.swing(); g.actor.attack(); this.wave('#ffd0a0', WHIRL.r); g.blast(p.x, p.z, WHIRL.r, this.hit('whirl')); }
    }
    this.bastion = Math.max(0, this.bastion - dt);
    if (this.hidden > 0 && (this.hidden -= dt) <= 0) { this.hidden = 0.001; this.reveal(true); }
    if (this.rescue > 0 && (this.rescue -= dt) <= 0) { const n = Math.min(maxHp(g.s) - p.hp, maxHp(g.s) * RESCUE.end * powerMul(g.s, 'rescue')); if (n >= 1 && p.hp > 0) { p.hp += n; g.ui.float(`+${Math.round(n)}`, p.x, p.z, 'gain'); } }
    const on = this.bastion > 0 || this.rescue > 0;
    if (on) {
      if (!this.shield.parent) g.view.world.add(this.shield);
      this.shield.position.set(p.x, 0.1, p.z); this.shield.scale.setScalar(1.1); (this.shield.material as THREE.MeshBasicMaterial).color.set(this.bastion > 0 ? '#8fd8ff' : '#7dffa0');
    } else if (this.shield.parent) this.shield.removeFromParent();
  }
  /** 小丑的炸彈：紅圈提示落點，時間到就爆炸 */
  bomb(x: number, z: number, dmg: number, sec: number) {
    const o = new THREE.Group(), ring = flat(ringGeo, '#ff3a5a', 0.9), disc = flat(discGeo, '#ff3a5a', 0.25), ball = mesh(bombGeo());
    ring.scale.setScalar(1.9); disc.scale.setScalar(1.9); o.add(ring, disc, ball); o.position.y = 0.09; this.place('bomb', x, z, sec, o); this.put.at(-1)!.dmg = dmg;
  }
  private boom(x: number, z: number) {
    const g = this.g;
    sfx.shot(); sfx.break(); g.view.shake = Math.max(g.view.shake, 0.8); this.wave('#ffb04a', BARRAGE.r, x, z); g.blast(x, z, BARRAGE.r, this.hit('barrage'));
  }
  /** 分小步移動，才不會穿牆；停在地圖邊緣前，避免誤開世界地圖 */
  private dash(r: NonNullable<Powers['rush']>, dt: number) {
    const g = this.g, p = g.p, lim = Math.max(g.def.half - 1.8, Math.abs(p.x), Math.abs(p.z));
    for (let go = Math.min(r.left, 26 * dt); go > 0; go -= 0.2) {
      const step = Math.min(0.2, go), q = resolve(g.cs, p.x + r.x * step, p.z + r.z * step, 0.36), moved = Math.hypot(q.x - p.x, q.z - p.z);
      p.x = Math.max(-lim, Math.min(lim, q.x)); p.z = Math.max(-lim, Math.min(lim, q.z)); r.left -= step;
      if (moved < step * 0.4) r.left = 0;
      for (const e of [...g.enemies]) if (!r.hit.has(e) && Math.hypot(e.x - p.x, e.z - p.z) < 1.3) {
        r.hit.add(e); e.stun = Math.max(e.stun, stunOf(e, DASH.stun)); g.damage(e, this.hit('dash'), false, false, ['knock']);
      }
      if (r.left <= 0) break;
    }
    if (r.left <= 0.001) this.rush = null;
  }
}

import * as THREE from 'three';
import { inert } from '../../shared/dummy.ts';
import { ARISE, BONES, SOULS } from '../../shared/job.ts';
import { apart, formation, HOLD, ORDERS, pickSwap, place, spread, SWAP } from '../../shared/orders.ts';
import type { P2, Role } from '../../shared/orders.ts';
import { ENEMIES, isBoss, isMeek } from '../../shared/zones.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import type { Actor } from './models.ts';
import { Nav } from './nav.ts';
import { passable } from './path.ts';
import { blocked, resolve } from './physics.ts';
import { touch } from './touch.ts';

/** 一個召喚物；由 Powers 建立與移除 */
export interface Unit { k: string; x: number; z: number; cd: number; o: THREE.Object3D; actor?: Actor; i?: number; hits?: number; lord?: EnemyType; art?: number; dmg?: number; /** 種類，決定站位 */ kind?: EnemyType; foe?: Enemy | null; stuck?: number; skip?: Enemy; skipT?: number; faded?: number; mood?: number }
export interface Hooks { hit(s: Unit, foe: Enemy): void; art(s: Unit, foe: Enemy): void; column(x: number, z: number): void; wave(color: string, r: number, x: number, z: number): void; quake(x: number, z: number): void }
const FAR: EnemyType[] = ['gunner', 'archer', 'talisman', 'wraith', 'jelly', 'bloater', 'screamer', 'lich'], FLY: EnemyType[] = ['roc'];
const roleOf = (s: Unit): Role => (s.kind && FLY.includes(s.kind) ? 'fly' : s.lord ? 'lord' : s.kind && FAR.includes(s.kind) ? 'far' : 'melee');
const markGeo = new THREE.RingGeometry(0.62, 0.8, 4, 1).rotateX(-Math.PI / 2), flagGeo = new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2);
const ring = (g: THREE.BufferGeometry, color: string) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }));

/** 指揮召喚物：四種指令、分散站位與影子換位 */
export class Legion {
  units: Unit[] = [];
  /** 換位冷卻與換位後的無敵秒數 */
  swapCd = 0; safe = 0;
  private g: Game; private on: Hooks;
  private t = 0; private yaw = 0; private think = 0;
  private hold: P2 | null = null;
  /** 玩家走過的路；狹窄處排成一列時照著走 */
  private trail: P2[] = [];
  private mark = ring(markGeo, '#b48aff'); private flag = ring(flagGeo, '#ffcf6a');
  private pickT = 0; private pick: Unit | null = null;
  private pulls: { x: number; z: number; t: number; foes: Set<Enemy> }[] = [];
  constructor(g: Game, on: Hooks) { this.g = g; this.on = on; }
  get order() { return this.g.s.order ?? 0; }
  get shades() { return this.units.filter((s) => s.k === 'shade'); }
  /** 換地圖或重設：駐守的影子歸隊 */
  clear() { this.units = []; this.trail = []; this.pulls = []; this.hold = null; this.pick = null; this.safe = 0; this.mark.removeFromParent(); this.flag.removeFromParent(); if (this.order === HOLD) delete this.g.s.order; }
  cycle() {
    const g = this.g, n = (this.order + 1) % ORDERS.length; if (n) g.s.order = n; else delete g.s.order;
    this.hold = n === HOLD ? this.spot() : null; this.think = 0; for (const s of this.units) { s.foe = null; s.skipT = 0; }
    const o = ORDERS[n]; sfx.pick(); g.ui.toast(`${o.icon} ${o.name}：${o.text}`); this.on.wave(n === HOLD ? '#ffcf6a' : '#b48aff', 2.2, this.hold?.x ?? g.p.x, this.hold?.z ?? g.p.z); g.ui.dirty();
  }
  /** 駐守的位置：游標處；手機是面前。到不了的地方改為腳下 */
  private spot(): P2 {
    const g = this.g, p = g.p, a = this.facing(), m = touch.on ? { x: p.x + Math.sin(a) * 4, z: p.z + Math.cos(a) * 4 } : g.view.pick(g.mouse.x, g.mouse.y), d = Math.hypot(m.x - p.x, m.z - p.z) || 1, k = Math.min(1, 12 / d);
    const q = resolve(g.cs, p.x + (m.x - p.x) * k, p.z + (m.z - p.z) * k, 0.4); return this.reach(q) ? { x: q.x, z: q.z } : { x: p.x, z: p.z };
  }
  private facing() { const g = this.g; if (touch.on) return g.face; const m = g.view.pick(g.mouse.x, g.mouse.y); return Math.atan2(m.x - g.p.x, m.z - g.p.z); }
  private nav: Nav | null = null; private navCs: unknown = null; private navAt = { x: 1e9, z: 1e9 };
  /** 走得到、站得住，而且不用繞一大圈的位置；鎖住的門、牆外、水域與封鎖區都算走不到 */
  private reach(q: P2): boolean {
    const g = this.g, p = g.p, lim = g.def.half - 1; if (Math.abs(q.x) > lim || Math.abs(q.z) > lim) return false;
    const cs = passable(g), at = resolve(cs, q.x, q.z, 0.36); if (Math.hypot(at.x - q.x, at.z - q.z) > 0.25) return false;
    if (!this.nav || this.navCs !== cs) { this.nav = new Nav(g.def.half, cs); this.navCs = cs; this.navAt = { x: 1e9, z: 1e9 }; }
    if (Math.hypot(p.x - this.navAt.x, p.z - this.navAt.z) > 0.7) { this.nav.update(p.x, p.z); this.navAt = { x: p.x, z: p.z }; }
    const n = this.nav.near(q.x, q.z, 1); return n >= 0 && n <= 10 + 2 * Math.hypot(q.x - p.x, q.z - p.z);
  }
  /** 會換到哪一個影子 */
  target(): Unit | null { const g = this.g, l = this.shades.filter((s) => Math.hypot(s.x - g.p.x, s.z - g.p.z) >= SWAP.min && this.reach(s)), i = pickSwap(g.p, l, this.facing(), g.lock); return l[i] ?? null; }
  /** 影子換位；回傳是否真的換了 */
  swap(): boolean {
    const g = this.g, p = g.p, no = (m: string) => { sfx.error(); g.ui.toast(m, 'bad'); return false; };
    if (p.hp <= 0) return false;
    if (this.swapCd > 0) return no(`影子換位還要 ${Math.ceil(this.swapCd)} 秒`);
    const s = this.target(); if (!s) return no(this.shades.some((o) => Math.hypot(o.x - p.x, o.z - p.z) >= SWAP.min) ? '影子的位置過不去，不能換位' : '影子離你太近，不需要換位');
    const { x, z } = p, q = { x: s.x, z: s.z }; this.swapCd = SWAP.cd; this.safe = SWAP.safe; this.pick = null; this.pickT = 0;
    this.on.column(x, z); this.on.column(q.x, q.z); g.moves.fx.line(x, z, q.x, q.z, 'sword'); p.x = q.x; p.z = q.z; s.x = x; s.z = z; s.foe = null; sfx.warp(); g.view.shake = Math.max(g.view.shake, 0.4);
    this.on.wave('#b48aff', SWAP.r, q.x, q.z); this.on.quake(q.x, q.z);
    const foes = new Set(g.enemies.filter((e) => e.hp > 0 && !inert(e.id) && !isMeek(e.t) && Math.hypot(e.x - x, e.z - z) < SWAP.pull && !blocked(g.cs, x, z, e.x, e.z)));
    if (foes.size) { this.pulls.push({ x, z, t: SWAP.taunt, foes }); this.on.wave('#ff7a9a', SWAP.pull, x, z); g.ui.float('嘲諷！', x, z, 'gain'); }
    return true;
  }
  /** 被留在原地的影子嘲諷的敵人要去哪裡 */
  lure(e: Enemy): P2 | null { return this.pulls.find((l) => l.foes.has(e) && (!isBoss(e.t) || l.t > SWAP.taunt / 2)) ?? null; }
  /** 選目標：依指令決定範圍與分配方式 */
  private aim() {
    const g = this.g, p = g.p, o = this.order, c = o === HOLD && this.hold ? this.hold : p, R = ORDERS[o].r;
    const near = g.enemies.filter((e) => e.hp > 0 && e.seen > 0.3 && !inert(e.id) && !isMeek(e.t) && Math.hypot(e.x - c.x, e.z - c.z) < R).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z)).slice(0, 12);
    const main = o === 2 ? (g.lock && near.includes(g.lock) ? g.lock : near.find((e) => isBoss(e.t) || e.title) ?? null) : null, foes = main ? [main] : near;
    const at = spread(this.units, foes.map((e) => ({ x: e.x, z: e.z, big: isBoss(e.t) || o === 2 })));
    this.units.forEach((s, i) => { let e = at[i] >= 0 ? foes[at[i]] : null; if (e && s.skip === e && (s.skipT ?? 0) > 0) e = foes.find((x) => x !== s.skip) ?? null; if (e !== s.foe) s.stuck = 0; s.foe = e; });
  }
  update(dt: number) {
    const g = this.g, p = g.p; this.t += dt; this.swapCd = Math.max(0, this.swapCd - dt); this.safe = Math.max(0, this.safe - dt);
    for (const l of [...this.pulls]) if ((l.t -= dt) <= 0) this.pulls.splice(this.pulls.indexOf(l), 1);
    const last = this.trail[0]; if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 0.7) { if (last) { const a = Math.atan2(p.x - last.x, p.z - last.z), d = Math.atan2(Math.sin(a - this.yaw), Math.cos(a - this.yaw)); this.yaw += d * 0.3; } this.trail.unshift({ x: p.x, z: p.z }); this.trail.length = Math.min(this.trail.length, 24); }
    this.marks(dt); if (!this.units.length) return;
    if (this.order === HOLD) { this.hold ??= { x: p.x, z: p.z }; if (Math.hypot(this.hold.x - p.x, this.hold.z - p.z) > ORDERS[HOLD].leash) { delete g.s.order; this.hold = null; g.ui.toast('離駐守的位置太遠，召喚物回來護衛你'); g.ui.dirty(); } }
    if ((this.think -= dt) <= 0) { this.think = 0.25; this.aim(); }
    const slots = formation(this.units.map(roleOf), this.t), push = apart(this.units.map((s) => ({ x: s.x, z: s.z, size: s.o.scale.x })));
    this.units.forEach((s, i) => this.step(s, i, slots[i], push[i], dt));
  }
  private step(s: Unit, i: number, slot: { f: number; r: number }, push: P2, dt: number) {
    const g = this.g, p = g.p, role = roleOf(s), size = s.k === 'shade' ? s.o.scale.x : 1, base = this.order === HOLD && this.hold ? this.hold : p, cs = passable(g), def = s.k === 'bone' ? BONES : s.k === 'shade' ? ARISE : SOULS;
    s.cd -= dt; s.skipT = Math.max(0, (s.skipT ?? 0) - dt);
    // 走散了就回到身邊；落點被牆隔開時直接站在玩家旁
    if (Math.hypot(base.x - s.x, base.z - s.z) > ORDERS[this.order].leash || (!s.foe && (s.stuck ?? 0) > 1.6 && blocked(cs, base.x, base.z, s.x, s.z, false))) { const w = place(base, this.yaw, slot), q = resolve(cs, w.x, w.z, 0.4), at = blocked(cs, base.x, base.z, q.x, q.z, false) ? resolve(cs, base.x, base.z, 0.36) : q; s.x = at.x; s.z = at.z; s.foe = null; s.stuck = 0; }
    const foe = s.foe && s.foe.hp > 0 && g.enemies.includes(s.foe) ? s.foe : null, reach = foe ? 1.4 * size + (ENEMIES[foe.t].scale - 1) * 0.5 : 0;
    let to: P2 = foe ?? place(base, this.yaw, slot);
    if (!foe && blocked(cs, base.x, base.z, to.x, to.z, false)) to = base === p ? this.trail[Math.min(this.trail.length - 1, 2 + i * 2)] ?? p : base; // 狹窄處排成一列
    else if (!foe && role !== 'fly') { const m = Math.sin(this.t * 0.35 + i * 1.9); if (m > 0.55) to = { x: to.x + Math.sin(i * 2.3 + Math.floor(this.t / 9)) * 0.9, z: to.z + Math.cos(i * 2.3 + Math.floor(this.t / 9)) * 0.9 }; } // 待命時短距離巡邏
    const dx = to.x - s.x, dz = to.z - s.z, d = Math.hypot(dx, dz), stop = foe ? reach : 0.35; let speed = 0, dir = d > 0.1 ? Math.atan2(dx, dz) : s.o.rotation.y;
    if (s.lord && foe && (s.art! -= dt) <= 0 && d < 9) { this.on.art(s, foe); s.cd = Math.max(s.cd, 0.6); }
    if (d > stop) {
      speed = foe ? 5.6 : Math.min(d > 3 ? 6.4 : 3, d / dt); if (foe && (s.stuck ?? 0) > 0.4) dir += i % 2 ? 1 : -1; // 被擋住時從旁邊繞
      const q = resolve(cs, s.x + Math.sin(dir) * Math.min(d, speed * dt), s.z + Math.cos(dir) * Math.min(d, speed * dt), 0.35), gone = Math.hypot(q.x - s.x, q.z - s.z);
      s.stuck = gone < Math.min(d, speed * dt) * 0.4 ? (s.stuck ?? 0) + dt : Math.max(0, (s.stuck ?? 0) - dt * 0.5); s.x = q.x; s.z = q.z;
      if (foe && s.stuck > 1.6) { s.skip = foe; s.skipT = 4; s.foe = null; s.stuck = 0; } // 過不去就換目標
    } else s.stuck = 0;
    if (push.x || push.z) { const q = resolve(cs, s.x + push.x * Math.min(1, dt * 6), s.z + push.z * Math.min(1, dt * 6), 0.35); s.x = q.x; s.z = q.z; }
    const lim = g.exam.on ? 1e4 : g.def.half - 0.8; /* 考場在村莊範圍外 */ s.x = Math.max(-lim, Math.min(lim, s.x)); s.z = Math.max(-lim, Math.min(lim, s.z));
    // 待命的樣子：張望或單膝跪地
    const calm = !foe && speed < 0.5 && role !== 'fly', mood = calm ? Math.sin(this.t * 0.35 + i * 1.9) : 0;
    s.o.rotation.y = calm ? this.yaw + Math.sin(this.t * 0.8 + i * 2) * 0.7 : dir;
    s.o.position.set(s.x, role === 'fly' ? 1.1 + Math.sin(this.t * 2 + i) * 0.2 : 0, s.z); s.actor!.update(dt, speed, { sneak: calm && mood < -0.55 }); this.see(s, size);
    if (foe && d < reach + 0.45 && s.cd <= 0) { s.cd = def.cd; s.actor!.attack(); this.on.hit(s, foe); }
  }
  /** 擋住玩家或鏡頭時變成半透明 */
  private see(s: Unit, size: number) {
    const p = this.g.p, c = this.g.view.camera.position, dx = c.x - p.x, dz = c.z - p.z, l = Math.hypot(dx, dz) || 1, ox = s.x - p.x, oz = s.z - p.z, along = (ox * dx + oz * dz) / l, side = Math.abs(ox * dz - oz * dx) / l;
    const v = (along > -0.6 && along < 3.2 * size && side < 0.8 * size) ? 0.32 : s.k === 'soul' ? 0.6 : 1; if (v === (s.faded ?? (s.k === 'soul' ? 0.6 : 1))) return; s.faded = v; s.actor!.fade(v);
  }
  private marks(dt: number) {
    const g = this.g, put = (o: THREE.Mesh, on: boolean, x = 0, z = 0, k = 1) => { if (!on) { if (o.parent) o.removeFromParent(); return; } if (o.parent !== g.view.world) { o.renderOrder = 4; g.view.world.add(o); } o.position.set(x, 0.11, z); o.scale.setScalar(k); o.rotation.y = this.t; };
    if ((this.pickT -= dt) <= 0) { this.pickT = 0.2; this.pick = this.shades.length && !g.exam.on ? this.target() : null; }
    const s = this.pick && this.units.includes(this.pick) ? this.pick : null; put(this.mark, !!s, s?.x, s?.z, s ? s.o.scale.x * 1.15 : 1); (this.mark.material as THREE.MeshBasicMaterial).opacity = this.swapCd > 0 ? 0.25 : 0.9;
    put(this.flag, this.order === HOLD && !!this.hold && this.units.length > 0, this.hold?.x, this.hold?.z, 1.2);
  }
}

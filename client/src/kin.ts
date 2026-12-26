import type * as THREE from 'three';
import { artOf, beastOf, BORN, comboPace, HOWL_FX, KIN, kinOf, ROAR_FX } from '../../shared/beast.ts';
import type { Kin } from '../../shared/beast.ts';
import type { Worker } from '../../shared/crew.ts';
import { crewArm } from '../../shared/crewgear.ts';
import { inert } from '../../shared/dummy.ts';
import type { MoveLook } from '../../shared/movelook.ts';
import { isAnimal, isBig, isBoss, isMeek } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Extra, Lure, Mark } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { Actor, mesh, projGeo } from './models.ts';
import { blocked, resolve } from './physics.ts';

type At = { x: number; z: number; /** 跳起的剩餘秒數 */ hop?: number; wound?(n: number): void };
export const HOP = 0.5;
export const hopY = (at: At) => (at.hop && at.hop > 0 ? Math.sin(at.hop / HOP * Math.PI) * 1.25 : 0);

/** 追蹤彈：狐火與元素飛彈共用；目標倒下時改追附近的敵人 */
interface Seeker { x: number; z: number; a: number; v: number; t: number; foe: Enemy | null; mesh: THREE.Mesh; hit(e: Enemy): void }
export class Seekers {
  private g: Game; private list: Seeker[] = [];
  constructor(g: Game) { this.g = g; }
  clear() { for (const s of this.list) s.mesh.removeFromParent(); this.list = []; }
  /** a：出手的方向；先直飛一小段再轉向目標 */
  fire(x: number, z: number, a: number, foe: Enemy | null, look: MoveLook, hit: (e: Enemy) => void, v = 13) {
    const m = mesh(projGeo('star')); m.position.set(x, 1.1, z); this.g.view.world.add(m);
    const s: Seeker = { x, z, a, v, t: 0, foe, mesh: m, hit }; this.list.push(s); this.g.moves.fx.tail(s, look);
  }
  update(dt: number) {
    const g = this.g;
    for (const s of [...this.list]) {
      s.t += dt;
      if (!s.foe || s.foe.hp <= 0) s.foe = targets(g, s, 9)[0] ?? null;
      if (s.foe) { const to = Math.atan2(s.foe.x - s.x, s.foe.z - s.z), d = Math.atan2(Math.sin(to - s.a), Math.cos(to - s.a)), k = dt * (2 + s.t * 16); s.a += Math.max(-k, Math.min(k, d)); }
      s.x += Math.sin(s.a) * s.v * dt; s.z += Math.cos(s.a) * s.v * dt; s.mesh.position.set(s.x, 1.1, s.z); s.mesh.rotation.y = s.a;
      const e = s.foe, near = e && Math.hypot(e.x - s.x, e.z - s.z) < 0.7;
      if (near || s.t > 2.4 || (s.t > 0.1 && blocked(g.cs, s.x, s.z, s.x + Math.sin(s.a) * 0.3, s.z + Math.cos(s.a) * 0.3, false))) { s.mesh.removeFromParent(); this.list.splice(this.list.indexOf(s), 1); if (near) s.hit(e); }
    }
  }
}
/** 可以攻擊的敵人，由近到遠；還沒發現玩家的不算 */
export const targets = (g: Game, at: { x: number; z: number }, r: number, idle = false) => g.enemies.filter((e) => e.hp > 0 && !inert(e.id) && !isMeek(e.t) && (idle || e.mode !== 'idle') && Math.hypot(e.x - at.x, e.z - at.z) < r).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));

interface Ghost { x: number; z: number; t: number; cd: number; dmg: number; w: Worker; actor: Actor }
/** 異界獸人在現場的能力：專屬技能、全隊效果、小地圖標記 */
export class KinRun implements Extra {
  private g: Game; private now = 0; private roar = 0; private howl = 0;
  private later: { t: number; run: () => void }[] = [];
  private wolves: Ghost[] = [];
  private runs = new WeakMap<Worker, { n: number; t: number }>();
  readonly fire: Seekers;
  constructor(g: Game) { this.g = g; this.fire = new Seekers(g); }
  load() {
    this.roar = this.howl = 0; this.later = []; this.fire.clear(); for (const w of this.wolves) this.drop(w); this.wolves = [];
  }
  private drop(w: Ghost) { w.actor.dispose(); w.actor.root.removeFromParent(); }
  /** 全隊攻擊間隔、移動速度與受到傷害的倍率 */
  get quick() { return this.howl > 0 ? 1 / (1 + HOWL_FX.haste) : 1; }
  get pace() { return this.howl > 0 ? 1 + HOWL_FX.pace : 1; }
  get guard() { return this.roar > 0 ? 1 - ROAR_FX.guard : 1; }
  /** 同行的獸人 */
  private out(k: Kin) { return this.g.mates.list.find((b) => b.who && kinOf(b.who) === k) ?? null; }
  /** 每次出手的間隔倍率；狼族連續出手會愈來愈快 */
  beat(w: Worker): number {
    const c = this.runs.get(w), n = c && this.now - c.t < BORN.link ? c.n + 1 : 0; this.runs.set(w, { n, t: this.now });
    return comboPace(w, n) * this.quick;
  }
  /** 命中時的加成 */
  edge(w: Worker, e: Enemy): number {
    const k = kinOf(w); if (k === 'wolf') return e.hp < e.max * BORN.half ? BORN.hurt : 1; if (k !== 'cat') return 1;
    const at = this.where(w); return at && behind(e, at) ? BORN.back : 1;
  }
  private where(w: Worker): At | null { return this.g.mates.list.find((b) => b.who === w) ?? this.g.defense.units.find((u) => u.w === w) ?? null; }
  /** 米菈打倒敵人時多撿到金幣 */
  fell(w: Worker, e: Enemy) {
    if (!w.out || kinOf(w) !== 'cat' || isAnimal(e.t) || Math.random() >= BORN.coin) return;
    const n = BORN.coins[0] + Math.floor(Math.random() * (BORN.coins[1] - BORN.coins[0] + 1)); this.g.give('token', n);
  }
  get marks(): Mark[] {
    const g = this.g, p = g.p, out: Mark[] = [];
    const near = (o: { x: number; z: number }) => Math.hypot(o.x - p.x, o.z - p.z) < BORN.sight;
    if (this.out('hare')) for (const b of g.world.boxes.filter((b) => near(b) && b.t !== 'cellar' && g.boxState(b) === 'closed').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)).slice(0, 2)) out.push({ x: b.x, z: b.z, name: '寶箱', color: '#ffd23a' });
    if (this.out('wolf')) for (const e of g.enemies) if (e.hp > 0 && !inert(e.id) && (isBoss(e.t) || (isAnimal(e.t) && isBig(e.t)))) out.push({ x: e.x, z: e.z, name: isBoss(e.t) ? '首領' : '大型動物', color: '#a8c0e0' });
    return out;
  }
  /** 露娜在身邊時，看得到這個距離內的敵人 */
  get scout() { return this.out('hare') ? BORN.sight : 0; }
  /** 白凜在身邊時，敵人會改打她 */
  goal(e: Enemy, foe: { x: number; z: number }): Lure | null {
    const t = this.out('tiger'); if (!t || isMeek(e.t)) return null;
    const d = Math.hypot(t.x - e.x, t.z - e.z); if (d > (this.roar > 0 ? 11 : 8) || (this.roar <= 0 && d > Math.hypot(foe.x - e.x, foe.z - e.z) + 2) || blocked(this.g.cs, e.x, e.z, t.x, t.z)) return null;
    return { x: t.x, z: t.z, dir: null, hit: (n) => t.wound(n * 0.5) };
  }
  /** 避難所裡，白凜吸引敵人的額外距離 */
  get pull() { return this.roar > 0 ? 12 : 6; }
  /** 身邊有敵人就會自己施展專屬技能；回傳下次的秒數 */
  tick(w: Worker, at: At, left: number, bow: number): number {
    const art = left > 0 ? null : artOf(w), k = kinOf(w); if (!art || !k) return Math.max(0, left);
    const g = this.g, l = targets(g, at, art.r); if (!l.length || (k === 'hare' && l[0] && Math.hypot(l[0].x - at.x, l[0].z - at.z) > art.r * 0.8)) return 0.3;
    const dmg = Math.max(bow, crewArm(w)?.dmg ?? 0) * art.dmg; g.ui.float(`${art.icon} ${art.name}`, at.x, at.z, 'gain'); this[k](w, at, l, dmg, art.r);
    return art.cd;
  }
  private after(t: number, run: () => void) { this.later.push({ t, run }); }
  /** 影爪連舞：每一擊都換到目標背後 */
  private cat(w: Worker, at: At, l: Enemy[], dmg: number) {
    const g = this.g;
    for (let i = 0; i < 4; i++) this.after(i * 0.15, () => {
      const e = l.find((x) => x.hp > 0); if (!e) return; const a = e.dir + Math.PI + (i % 2 ? 0.55 : -0.55), q = resolve(g.cs, e.x + Math.sin(a) * 1.1, e.z + Math.cos(a) * 1.1, 0.35);
      if (Math.hypot(q.x - e.x, q.z - e.z) < 3) { g.moves.fx.line(at.x, at.z, q.x, q.z, 'shade'); at.x = q.x; at.z = q.z; }
      g.powers.wave(KIN.cat.color, 1.1, e.x, e.z); g.moves.fx.spark(e.x, e.z, KIN.cat.color, 7); sfx.slash(); g.aidHit(e, dmg, [], w);
    });
  }
  private hare(w: Worker, at: At, _: Enemy[], dmg: number, r: number) {
    const g = this.g; at.hop = HOP; sfx.dash();
    this.after(HOP, () => { sfx.thud(); g.view.shake = Math.max(g.view.shake, 0.4); g.powers.wave('#fff2f6', r, at.x, at.z); g.moves.fx.burst(at.x, at.z, r * 0.8, 'moon'); for (const e of targets(g, at, r, true)) { e.stun = Math.max(e.stun, isBig(e.t) ? 0.8 : 2); g.aidHit(e, dmg, [], w); } });
  }
  /** 九尾狐火：九團依序飛出，各自追向敵人 */
  private fox(w: Worker, at: At, l: Enemy[], dmg: number) {
    const g = this.g; sfx.magic(); g.powers.wave(KIN.fox.color, 1.8, at.x, at.z);
    for (let i = 0; i < 9; i++) this.after(i * 0.06, () => { const a = (i - 4) * 0.62 + Math.atan2(l[0].x - at.x, l[0].z - at.z); if (i % 3 === 0) sfx.flame(); this.fire.fire(at.x + Math.sin(a) * 0.6, at.z + Math.cos(a) * 0.6, a, l[i % l.length], 'fire', (e) => { g.moves.fx.spark(e.x, e.z, '#ff9a48', 6); e.burn = Math.max(e.burn, 4); e.burnD = Math.max(e.burnD, dmg * 0.12); g.aidHit(e, dmg, [], w); }); });
  }
  private tiger(w: Worker, at: At, l: Enemy[], dmg: number, r: number) {
    const g = this.g; this.roar = ROAR_FX.sec; sfx.roar(); g.view.shake = Math.max(g.view.shake, 0.5);
    for (let i = 0; i < 3; i++) this.after(i * 0.14, () => g.powers.wave(i % 2 ? '#8fd8ff' : KIN.tiger.color, r * (0.6 + i * 0.2), at.x, at.z));
    for (const m of [g.p, ...g.mates.list.filter((b) => b.active), ...g.defense.units]) if (Math.hypot(m.x - at.x, m.z - at.z) < 14) g.powers.wave('#8fd8ff', 1.2, m.x, m.z);
    for (const e of l) g.aidHit(e, dmg, [], w);
  }
  private wolf(w: Worker, at: At, _: Enemy[], dmg: number) {
    const g = this.g; this.howl = HOWL_FX.sec; sfx.howl(); g.powers.wave(KIN.wolf.color, 4, at.x, at.z); g.moves.fx.burst(at.x, at.z, 2.2, 'moon');
    for (const o of this.wolves) this.drop(o); this.wolves = [];
    for (let i = 0; i < HOWL_FX.wolves; i++) { const q = resolve(g.cs, at.x + (i ? -1.5 : 1.5), at.z + 0.8, 0.35), actor = new Actor('wolf'); actor.shade(); actor.mat.color.set('#8fb4ff'); actor.fade(0.6); actor.root.position.set(q.x, 0, q.z); g.view.world.add(actor.root); this.wolves.push({ x: q.x, z: q.z, t: HOWL_FX.stay, cd: 0.3 + i * 0.3, dmg, w, actor }); }
  }
  private hunt(o: Ghost, dt: number) {
    const g = this.g, foe = targets(g, o, 12)[0], to = foe ?? g.p, dx = to.x - o.x, dz = to.z - o.z, d = Math.hypot(dx, dz), stop = foe ? 1.4 : 2.5; let speed = 0; o.cd -= dt;
    if (d > stop) { speed = 6.4; const q = resolve(g.cs, o.x + dx / d * Math.min(d, speed * dt), o.z + dz / d * Math.min(d, speed * dt), 0.35); o.x = q.x; o.z = q.z; }
    if (d > 0.1) o.actor.root.rotation.y = Math.atan2(dx, dz);
    o.actor.root.position.set(o.x, 0, o.z); o.actor.fade(Math.min(0.6, o.t)); o.actor.update(dt, speed);
    if (foe && d < 1.9 && o.cd <= 0) { o.cd = 0.7; o.actor.attack(); g.powers.wave(KIN.wolf.color, 0.8, foe.x, foe.z); g.aidHit(foe, o.dmg, [], o.w); }
  }
  update(dt: number) {
    this.now += dt; this.roar = Math.max(0, this.roar - dt); this.howl = Math.max(0, this.howl - dt);
    const due = this.later.filter((l) => (l.t -= dt) <= 0); if (due.length) { this.later = this.later.filter((l) => l.t > 0); for (const l of due) l.run(); }
    this.fire.update(dt);
    for (const o of this.wolves) { o.t -= dt; if (o.t <= 0) this.drop(o); else this.hunt(o, dt); }
    if (this.wolves.some((o) => o.t <= 0)) this.wolves = this.wolves.filter((o) => o.t > 0);
  }
}
/** 是否站在敵人背後 */
export const behind = (e: { x: number; z: number; dir: number }, at: { x: number; z: number }) => { const d = Math.hypot(at.x - e.x, at.z - e.z) || 1; return (Math.sin(e.dir) * (at.x - e.x) + Math.cos(e.dir) * (at.z - e.z)) / d < -0.25; };
export const kinColor = (who: number, plain: string) => { const b = beastOf(who); return b ? KIN[b.kin].color : plain; };

import { inert } from '../../shared/dummy.ts';
import * as THREE from 'three';
import { count1 } from '../../shared/codex.ts';
import { item } from '../../shared/items.ts';
import { count, removeItem } from '../../shared/inventory.ts';
import { dynamiteDmg, fireDmg, grenadeDmg, isToss, SELF, TOSS, TOSS_CD, TOSS_IDS } from '../../shared/toss.ts';
import type { TossId } from '../../shared/toss.ts';
import { ruleOf } from '../../shared/weekly.ts';
import { isAnimal, isBoss, isHuman } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import { mesh, tossGeo } from './models.ts';
import { blocked } from './physics.ts';
import { touch } from './touch.ts';

const ringGeo = new THREE.RingGeometry(0.93, 1, 44).rotateX(-Math.PI / 2), discGeo = new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), dotGeo = new THREE.SphereGeometry(0.07, 6, 5), flameGeo = new THREE.ConeGeometry(0.32, 1, 6).translate(0, 0.5, 0);
const glow = (g: THREE.BufferGeometry, color: string, opacity: number) => new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
type Spot = { x: number; z: number };
/** 飛行中、引信中的手榴彈、火海或響鈴中的鬧鐘 */
interface Thing { id: TossId; from: Spot; x: number; z: number; /** 飛行進度 0–1，落地後為 1 */ fly: number; dur: number; /** 落地後剩餘秒數 */ t: number; tick: number; o: THREE.Object3D; lured: Set<Enemy> }
/** 按住不到這個毫秒數就視為點一下，自動瞄準 */
const TAP = 190, DOTS = 12;

/** 投擲武器：瞄準、拋物線飛行、爆炸、火海與誘餌 */
export class Toss {
  private g: Game;
  private things: Thing[] = [];
  /** 瞄準中：code 為按住的按鍵；sticky 為點選後等待下一次點擊；pad 為觸控拖曳方向 */
  aim: { id: TossId; code: string; at: number; pad: { x: number; z: number; k: number } | null } | null = null;
  private picked: TossId | null = null;
  private cd = 0;
  private guide = new THREE.Group();
  private ring = glow(ringGeo, '#fff', 0.9);
  private disc = glow(discGeo, '#fff', 0.16);
  private dots = Array.from({ length: DOTS }, () => glow(dotGeo, '#fff', 0.85));
  constructor(g: Game) { this.g = g; this.guide.add(this.ring, this.disc, ...this.dots); }

  /** 目前選用的投擲物；用完就換下一種 */
  get current(): TossId | null {
    const inv = this.g.s.inv;
    if (this.picked && count(inv, this.picked)) return this.picked;
    return TOSS_IDS.find((id) => count(inv, id)) ?? null;
  }
  pick(id: TossId) { this.picked = id; }
  /** 觸控：在身上的投擲物之間切換 */
  next() {
    const own = TOSS_IDS.filter((id) => count(this.g.s.inv, id)), cur = this.current;
    if (own.length > 1 && cur) { this.picked = own[(own.indexOf(cur) + 1) % own.length]; this.g.ui.toast(`改用${item(this.picked).name}`); }
  }
  clear() {
    for (const t of this.things) this.gone(t);
    this.things = []; this.cancel();
  }
  cancel() { this.aim = null; this.guide.removeFromParent(); }

  private refuse(): string | null {
    const g = this.g;
    if (g.s.visit) return '參觀時不能使用';
    if (g.p.zone === 'village' && !g.siege) return '村莊裡不能動武';
    if (g.p.zone === 'pit') return '競技場不准使用投擲武器';
    if (ruleOf(g.s)?.ban === 'ranged') return '本週規則：只能用近戰武器';
    return null;
  }
  /** 開始瞄準；code 放開時丟出，code 為 click 時等下一次點擊 */
  begin(code: string, id = this.current): boolean {
    const g = this.g;
    if (!id || !count(g.s.inv, id)) { sfx.error(); g.ui.toast('背包裡沒有投擲武器', 'bad'); return false; }
    const no = this.refuse();
    if (no) { sfx.error(); g.ui.toast(no, 'bad'); return false; }
    if (this.aim || this.cd > 0 || g.buildTool || g.rolling) return false;
    this.picked = id; this.aim = { id, code, at: performance.now(), pad: null };
    if (g.auto.on) g.auto.stop('自動採集已關閉');
    return true;
  }
  /** 觸控拖曳：k 為 0–1 的力道 */
  drag(x: number, z: number, k: number) {
    if (!this.aim) return;
    const a = this.g.view.yaw, s = Math.sin(a), c = Math.cos(a); // 螢幕方向換成地圖方向
    this.aim.pad = k > 0 ? { x: x * c + z * s, z: z * c - x * s, k } : null;
  }
  /** 放開按鍵；短按時自動瞄準最近的敵人 */
  release(code: string) {
    const a = this.aim;
    if (!a || a.code !== code) return;
    if (this.g.paused) return this.cancel();
    this.go(performance.now() - a.at < TAP && !a.pad);
  }
  /** 牆會擋住投擲物，落在牆前 */
  private land(to: Spot, range: number): Spot {
    const { p, cs, def } = this.g, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz) || 1, far = Math.min(d, range), lim = def.half - 0.5;
    let x = p.x, z = p.z;
    for (let k = 0.25; ; k += 0.25) {
      const m = Math.min(k, far), nx = p.x + dx / d * m, nz = p.z + dz / d * m;
      if (blocked(cs, x, z, nx, nz) || Math.max(Math.abs(nx), Math.abs(nz)) > lim) break;
      x = nx; z = nz;
      if (m >= far) break;
    }
    return { x, z };
  }
  /** 手動瞄準的落點 */
  private spot(): Spot {
    const g = this.g, a = this.aim!, R = TOSS[a.id].range;
    if (a.pad) return this.land({ x: g.p.x + a.pad.x * a.pad.k * R, z: g.p.z + a.pad.z * a.pad.k * R }, R);
    if (touch.on) return this.land({ x: g.p.x + Math.sin(g.face) * R * 0.6, z: g.p.z + Math.cos(g.face) * R * 0.6 }, R);
    return this.land(g.view.pick(g.mouse.x, g.mouse.y), R);
  }
  /** 丟出去 */
  go(auto = false) {
    const g = this.g, a = this.aim;
    if (!a) return;
    // 誘餌要丟得離自己遠一點，自動瞄準時改朝面向
    const R = TOSS[a.id].range, to = !auto ? this.spot() : a.id === 'decoy' ? this.land(touch.on ? { x: g.p.x + Math.sin(g.face) * R * 0.8, z: g.p.z + Math.cos(g.face) * R * 0.8 } : g.view.pick(g.mouse.x, g.mouse.y), R) : this.land(g.aimSpot(R), R);
    this.cancel();
    if (!removeItem(g.s.inv, a.id, 1)) return;
    const d = Math.hypot(to.x - g.p.x, to.z - g.p.z);
    if (d > 0.2) g.face = Math.atan2(to.x - g.p.x, to.z - g.p.z);
    g.actor.attack(); sfx.swing(); this.cd = TOSS_CD; g.powers.reveal(true); g.hush();
    const o = mesh(tossGeo(a.id)); g.view.world.add(o);
    this.things.push({ id: a.id, from: { x: g.p.x, z: g.p.z }, ...to, fly: 0, dur: 0.25 + d * 0.035, t: TOSS[a.id].sec, tick: 0, o, lured: new Set() });
    g.ui.dirty();
  }
  /** 會被鬧鐘引開的目標位置 */
  lure(e: Enemy): Spot | null {
    if (isBoss(e.t) || isHuman(e.t) || isAnimal(e.t) || e.id === 'pit' || inert(e.id) || e.id === 'arena') return null;
    let best: Thing | null = null, bd: number = TOSS.decoy.r;
    for (const t of this.things) if (t.id === 'decoy' && t.fly >= 1) { const d = Math.hypot(t.x - e.x, t.z - e.z); if (d < bd) { best = t; bd = d; } }
    if (best && !best.lured.has(e)) { best.lured.add(e); count1(this.g.s, 'lure'); }
    return best;
  }
  private gone(t: Thing) { t.o.removeFromParent(); t.o.traverse((c) => { const m = (c as THREE.Mesh).material as THREE.Material | undefined; if (m && c !== t.o) m.dispose(); }); }

  update(dt: number) {
    const g = this.g;
    this.cd -= dt;
    if (this.aim) this.draw();
    for (const t of [...this.things]) {
      if (t.fly < 1) {
        t.fly = Math.min(1, t.fly + dt / t.dur);
        const k = t.fly; t.o.position.set(t.from.x + (t.x - t.from.x) * k, 1.4 * (1 - k) + Math.sin(k * Math.PI) * 2.2 + 0.15, t.from.z + (t.z - t.from.z) * k); t.o.rotation.x += dt * 9;
        if (k >= 1) this.landed(t);
        continue;
      }
      t.t -= dt; t.tick -= dt;
      if (t.id === 'molotov') this.burn(t);
      else if (t.id === 'dynamite' && t.tick <= 0) { t.tick = 0.4; g.ui.float(`${Math.max(1, Math.ceil(t.t))}`, t.x, t.z, 'crit'); g.powers.wave('#ff4a2a', 0.9, t.x, t.z); }
      else if (t.id === 'decoy' && t.tick <= 0) { t.tick = 0.55; sfx.alarm(); g.powers.wave(TOSS.decoy.color, 3, t.x, t.z); t.o.position.y = 0.14; } else if (t.id === 'decoy') t.o.rotation.z = Math.sin(t.t * 60) * 0.16;
      if (t.t > 0) continue;
      this.gone(t); this.things.splice(this.things.indexOf(t), 1);
      if (t.id === 'grenade' || t.id === 'dynamite') this.boom(t);
      if (g.paused) return;
    }
  }
  private landed(t: Thing) {
    const g = this.g;
    t.o.rotation.set(0, 0, 0); t.o.position.y = 0.16;
    if (t.id !== 'molotov') { sfx.build(); return; }
    t.o.removeFromParent();
    const o = new THREE.Group(), D = TOSS.molotov, base = glow(discGeo, '#ff5a1a', 0.35), edge = glow(ringGeo, '#ffb04a', 0.7);
    base.scale.setScalar(D.r); edge.scale.setScalar(D.r); base.position.y = 0.07; edge.position.y = 0.08; o.add(base, edge);
    for (let i = 0; i < 15; i++) { const a = i * 2.4, r = D.r * Math.sqrt((i + 0.5) / 15) * 0.92, f = glow(flameGeo, i % 3 ? '#ff8a2a' : '#ffd04a', 0.8); f.position.set(Math.sin(a) * r, 0.05, Math.cos(a) * r); o.add(f); }
    o.position.set(t.x, 0, t.z); g.view.world.add(o); t.o = o;
    sfx.break(); g.powers.wave('#ff8a2a', D.r, t.x, t.z); this.rouse(t, 7); g.shaft.spark(t.x, t.z, D.r);
  }
  /** 驚動落點附近的敵人 */
  private rouse(t: Spot, r: number) { for (const e of this.g.enemies) if (Math.hypot(e.x - t.x, e.z - t.z) < r) this.g.wake(e); }
  private boom(t: Thing) {
    const g = this.g, big = t.id === 'dynamite', r = TOSS[t.id].r;
    sfx.boom(); g.view.shake = Math.max(g.view.shake, 0.9); g.powers.wave('#ffb04a', r, t.x, t.z); g.powers.wave('#fff0c0', r * 0.6, t.x, t.z);
    g.act(() => g.blast(t.x, t.z, r, (big ? dynamiteDmg : grenadeDmg)(g.p.level), ['knock'])); this.rouse(t, big ? 30 : 18); g.blastMe(t.x, t.z, r * 0.8, big ? SELF.dynamite : SELF.grenade);
    if (g.paused) return;
    if (!big) { g.shaft.spark(t.x, t.z, r); return; }
    const n = g.shatter(t.x, t.z, r); if (n) g.ui.toast(`炸開 ${n} 處礦脈`, 'good');
    g.shaft.dynamite(t.x, t.z, r); g.ui.save();
  }
  private burn(t: Thing) {
    const g = this.g, r = TOSS.molotov.r;
    t.o.children.forEach((c, i) => { if (i > 1) { c.scale.y = 0.7 + Math.abs(Math.sin(t.t * 7 + i * 1.7)) * 0.8 * Math.min(1, t.t); } });
    if (t.tick > 0) return;
    t.tick = 0.5;
    for (const e of [...g.enemies]) if (Math.hypot(e.x - t.x, e.z - t.z) < r && !blocked(g.cs, t.x, t.z, e.x, e.z)) g.damage(e, fireDmg(g.p.level), false, false, ['burn']);
    if (Math.hypot(g.p.x - t.x, g.p.z - t.z) < r - 0.2) g.blastMe(t.x, t.z, r, SELF.fire);
  }
  /** 拋物線與落點圓圈 */
  private draw() {
    const g = this.g, a = this.aim!, D = TOSS[a.id], to = this.spot(), r = a.id === 'decoy' ? 1.2 : D.r;
    if (!this.guide.parent) g.view.world.add(this.guide);
    for (const m of [this.ring, this.disc, ...this.dots]) m.material.color.set(D.color);
    this.ring.position.set(to.x, 0.11, to.z); this.disc.position.set(to.x, 0.1, to.z); this.ring.scale.setScalar(r); this.disc.scale.setScalar(r);
    this.dots.forEach((m, i) => { const k = (i + 1) / DOTS; m.position.set(g.p.x + (to.x - g.p.x) * k, 1.4 * (1 - k) + Math.sin(k * Math.PI) * 2.2 + 0.1, g.p.z + (to.z - g.p.z) * k); });
    if (Math.hypot(to.x - g.p.x, to.z - g.p.z) > 0.3) g.aimTo(Math.atan2(to.x - g.p.x, to.z - g.p.z));
  }
}
export { isToss };

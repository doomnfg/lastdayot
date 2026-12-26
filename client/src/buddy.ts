import { CREW_NAMES } from '../../shared/crew.ts';
import { ORDER_IDS, ORDERS } from '../../shared/squad.ts';
import type { Order } from '../../shared/squad.ts';
import type { Worker } from '../../shared/crew.ts';
import { crewArm, crewGuard, crewHp, gearOf, spendAmmo } from '../../shared/crewgear.ts';
import { inert } from '../../shared/dummy.ts';
import { addStack, count, newStack } from '../../shared/inventory.ts';
import type { Slot, Stack } from '../../shared/inventory.ts';
import { outfitOf } from '../../shared/look.ts';
import { hired, mercOf } from '../../shared/rivals.ts';
import { injured } from '../../shared/trips.ts';
import type { GNode } from '../../shared/worldgen.ts';
import { ENEMIES, isAnimal, NODES } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import { aimAt, medicTick, ownBow } from './crew.ts';
import type { Extra } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { Actor, crewOutfit, nameTag } from './models.ts';
import { Walker } from './path.ts';
import { blocked, resolve } from './physics.ts';

/** 同行：看得到的距離、幫忙撿東西的範圍、最多帶幾格、倒下後休養的遊戲分鐘 */
const MATE = { see: 13, fetch: 7, pack: 8, rest: 720 };

/** 帶一位倖存者一起出門：幫忙打已經發現你的敵人，沒事時撿附近的素材，東西帶回避難所再領 */
export class Buddy implements Extra {
  protected g: Game;
  private actor: Actor | null = null;
  protected w: Worker | null = null;
  /** 不撿東西、不耗玩家的彈藥 */
  protected free = false;
  protected side = 1;
  protected find(): Worker | null { return this.g.s.crew.find((x) => x.out && !x.trip) ?? null; }
  protected label(w: Worker) { return CREW_NAMES[w.who]; }
  x = 0; z = 0; hp = 0;
  private cd = 0; private hurtT = 0; private aim = 0; private far = 0; private care = 8;
  private walk = new Walker();
  private want: GNode | null = null; private tries = 0; private skip = new Set<string>(); private full = false;
  constructor(g: Game) { this.g = g; }
  /** 這張地圖能不能同行：避難所、村莊、異世界與挑戰不行 */
  private get open() { const { s, p } = this.g; return !['home', 'village', 'realm', 'abyss'].includes(p.zone) && !s.mode && !s.rush && !s.arena && !s.visit && s.week === undefined; }
  get active() { return !!this.actor; }
  /** 目前的指令；沒有就自己判斷 */
  order: Order | null = null;
  private post = { x: 0, z: 0 }; private mark: Enemy | null = null;
  /** 下指令；再下一次同樣的指令就取消 */
  command(k: Order) {
    const g = this.g, w = this.w; if (!w || !this.actor) { g.ui.toast('沒有夥伴同行。在避難所的倖存者面板可以帶對方出門', 'bad'); return; }
    const who = CREW_NAMES[w.who];
    if (this.order === k && k !== 'focus') { this.order = null; sfx.pick(); g.ui.toast(`${who}：自由行動`); return; }
    if (k === 'focus') { const e = g.lock ?? g.pointed(); if (!e) { sfx.error(); g.ui.toast('先鎖定敵人，或把游標移到敵人身上再下令集火', 'bad'); return; } if (this.order === k && this.mark === e) { this.order = null; this.mark = null; sfx.pick(); g.ui.toast(`${who}：自由行動`); return; } this.mark = e; g.powers.wave('#7fc8ff', 1.4, e.x, e.z); }
    if (k === 'hold') { this.post = { x: this.x, z: this.z }; g.powers.wave('#9ff0b8', 1.2, this.x, this.z); }
    this.order = k; this.want = null; this.skip.clear(); sfx.pick(); g.ui.toast(`${who}：${ORDERS[k].name}（${ORDERS[k].text}）`);
  }
  /** 按鍵：依序切換指令，最後回到自由行動；集火沒有目標時跳過 */
  cycle() {
    const l = ORDER_IDS.filter((k) => k !== 'focus' || this.g.lock || this.g.pointed()), i = this.order ? l.indexOf(this.order) + 1 : 0;
    if (i >= l.length && this.order) this.command(this.order); else this.command(l[i]);
  }
  load() {
    this.clear();
    const g = this.g, w = this.find();
    if (!w || !this.open || (!this.free && injured(g.s, w))) return;
    this.w = w; this.hp = crewHp(g.s, w); this.full = false; this.want = null; this.skip.clear();
    const { face, color } = crewOutfit(w.who), tag = nameTag(this.label(w), this.free ? '#ffd890' : '#9ff0b8'); tag.position.y = 2.35;
    this.actor = new Actor(`crew${w.who % 4}` as 'crew0');
    if (w.gear) this.actor.dress({ ...outfitOf({ equip: gearOf(w), look: { dye: {}, face } }), color });
    this.actor.root.add(tag); g.view.world.add(this.actor.root);
    this.x = g.p.x + this.side; this.z = g.p.z + 0.6; this.far = 99;
  }
  protected clear() { this.order = null; this.mark = null; this.actor?.dispose(); this.actor?.root.removeFromParent(); this.actor = null; this.w = null; }
  private foe(reach: number): Enemy | null {
    const g = this.g, o = this.order; if (o === 'fetch') return null;
    if (o === 'focus') { if (this.mark && this.mark.hp > 0 && g.enemies.includes(this.mark)) return this.mark; this.mark = null; this.order = null; }
    const lim = o === 'hold' ? reach : o === 'follow' ? 6 : MATE.see; let best: Enemy | null = null, bd = lim;
    for (const e of g.enemies) { // 還沒發現你的敵人不主動驚動
      if (e.hp <= 0 || inert(e.id) || e.mode === 'idle' || e.mode === 'flee' || (isAnimal(e.t) && e.mode !== 'chase' && e.mode !== 'windup' && e.mode !== 'charge')) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z); if (d < bd && (o === 'hold' ? !blocked(g.cs, this.x, this.z, e.x, e.z, false) : Math.hypot(e.x - g.p.x, e.z - g.p.z) < lim)) { bd = d; best = e; }
    }
    return best;
  }
  /** 附近徒手就能採的素材 */
  private seek(dt: number): GNode | null {
    if (this.free) return null;
    const g = this.g, o = this.order, r = o === 'fetch' ? 12 : MATE.fetch; if (this.full || g.running || o === 'follow' || o === 'hold') return (this.want = null);
    const ok = (n: GNode) => !NODES[n.t].tool && !this.skip.has(n.id) && Math.hypot(n.x - g.p.x, n.z - g.p.z) < r;
    if (this.want && g.world.nodes.includes(this.want) && ok(this.want)) { if ((this.tries += dt) > 6) { this.skip.add(this.want.id); this.want = null; } return this.want; }
    this.tries = 0; this.want = null; let bd = 99;
    for (const n of g.world.nodes) { const d = Math.hypot(n.x - this.x, n.z - this.z); if (d < bd && ok(n)) { bd = d; this.want = n; } }
    return this.want;
  }
  /** 收進夥伴的背包；回避難所後從倖存者面板領 */
  keep(id: string, n: number): number {
    const box: Slot[] = [...(this.w!.bring ?? [])]; while (box.length < MATE.pack) box.push(null);
    const left = addStack(box, { ...newStack(id), n }); this.w!.bring = box.filter((x): x is Stack => !!x);
    if (left && !this.full) { this.full = true; this.g.ui.toast(`${CREW_NAMES[this.w!.who]}的背包滿了`); }
    return left;
  }
  protected fall() {
    const g = this.g, w = this.w!; delete w.out; w.hurt = Math.round(g.s.time) + MATE.rest;
    this.clear(); g.ui.toast(`${CREW_NAMES[w.who]}受了重傷，先回避難所休養`, 'bad'); g.ui.save();
  }
  update(dt: number) {
    const g = this.g, w = this.w, a = this.actor; if (!w || !a) return;
    const r = a.root; this.cd -= dt; this.aim -= dt; this.care = medicTick(g, w, this, this.care - dt);
    if ((this.hurtT -= dt) <= 0) { // 貼身的敵人會打傷夥伴
      this.hurtT = 0.6; let d = 0;
      for (const e of g.enemies) if (e.hp > 0 && e.stun <= 0 && e.mode !== 'idle' && Math.hypot(e.x - this.x, e.z - this.z) < 1.5) d += ENEMIES[e.t].dmg * 0.25;
      if (d) { d = Math.max(1, Math.round(d * (1 - crewGuard(w)))); this.hp -= d; a.hit(); g.ui.float(`-${d}`, this.x, this.z, 'hurt'); if (this.hp <= 0) return this.fall(); }
      else this.hp = Math.min(crewHp(g.s, w), this.hp + 1.5);
    }
    const own = crewArm(w), arm = own?.ammo && !this.free && !count(g.s.inv, own.ammo) ? null : own, bow = ownBow(w), reach = arm ? arm.range + (arm.ammo ? 0 : 0.5) : bow.range;
    a.hold(arm?.id ?? 'bow');
    const hold = this.order === 'hold', foe = this.foe(reach), pick = foe ? null : this.seek(dt), dp = Math.hypot(g.p.x - this.x, g.p.z - this.z);
    let speed = 0, dir = r.rotation.y, to: { x: number; z: number } | null = null;
    if (foe) {
      const d = Math.hypot(foe.x - this.x, foe.z - this.z), clear = !blocked(g.cs, this.x, this.z, foe.x, foe.z, false); dir = aimAt(this.x, this.z, foe);
      if (d > reach || !clear) to = hold ? null : foe;
      else if (this.cd <= 0) this.strike(arm, foe, dir);
    } else if (pick) {
      const d = Math.hypot(pick.x - this.x, pick.z - this.z), stop = NODES[pick.t].solid ? NODES[pick.t].r * pick.s + 0.6 : 0.8;
      if (d > stop) to = pick; else { a.attack(); this.want = null; g.matePick(pick, (id, n) => this.keep(id, n)); }
    } else if (hold) { if (Math.hypot(this.post.x - this.x, this.post.z - this.z) > 0.6) to = this.post; }
    else if (dp > (this.order === 'follow' ? 1.8 : 2.6)) to = g.p;
    this.far = hold ? 0 : dp > 14 ? this.far + dt * 4 : dp > 9 ? this.far + dt : 0;
    if (this.far > 3) { const q = resolve(g.cs, g.p.x + this.side, g.p.z + 0.8, 0.35); this.x = q.x; this.z = q.z; this.far = 0; to = null; }
    if (to) { speed = foe ? 4.2 : dp > 6 ? 5.4 : 3.6; const k = this.walk.step(g, this, to.x, to.z, speed, dt); if (k === null) { speed = 0; if (pick) this.skip.add(pick.id); } else dir = k; }
    const turn = Math.atan2(Math.sin(dir - r.rotation.y), Math.cos(dir - r.rotation.y)); r.rotation.y += turn * Math.min(1, dt * 10);
    r.position.set(this.x, 0, this.z); a.update(dt, speed, { aim: this.aim > 0 });
  }
  private strike(arm: ReturnType<typeof crewArm>, foe: Enemy, dir: number) {
    const g = this.g, w = this.w!, x = this.x + Math.sin(dir) * 0.5, z = this.z + Math.cos(dir) * 0.5;
    if (!arm) { const b = ownBow(w); this.cd = b.cd; this.aim = 0.6; sfx.bow(); Object.assign(g.shoot(x, z, dir, 24, b.range / 22, b.dmg, true, 'arrow', false), { aid: [], who: w }); return; }
    this.cd = arm.cd;
    if (!arm.ammo) { this.actor!.attack(); sfx.swing(); g.aidHit(foe, arm.dmg, arm.marks, w); return; }
    if (!this.free && !spendAmmo(g.s, arm, Math.random(), true)) return;
    this.aim = 0.6; const arrow = arm.ammo === 'arrow', v = arrow ? 24 : 42; if (arrow) sfx.bow(); else sfx.turret();
    for (let k = 0; k < arm.pellets; k++) Object.assign(g.shoot(x, z, dir + (arm.pellets > 1 ? (k / (arm.pellets - 1) - 0.5) * 0.42 : (Math.random() - 0.5) * arm.spread), v, arm.range / v, arm.dmg, true, arrow ? 'arrow' : 'bullet', false), { aid: arm.marks, who: w });
  }
}
/** 雇來同行的冒險者隊伍：只幫忙戰鬥，彈藥自備；倒下或時間到就離隊 */
export class Merc extends Buddy {
  protected free = true; protected side = -1;
  protected find() { return mercOf(this.g.s); }
  protected label() { const t = hired(this.g.s); return t ? `${t.name}・${t.lead}` : ''; }
  protected fall() { const g = this.g, t = hired(g.s); this.clear(); delete g.s.adv.hire; g.ui.toast(`${t?.lead ?? '同行的冒險者'}受傷撤退了，這次雇用到此結束`, 'bad'); g.ui.save(); }
  update(dt: number) {
    const g = this.g; if (this.active && !hired(g.s)) { this.clear(); delete g.s.adv.hire; g.ui.toast('雇用時間到了，對方向你揮手道別'); return; }
    super.update(dt);
  }
}

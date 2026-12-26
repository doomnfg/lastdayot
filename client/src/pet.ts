import { inert } from '../../shared/dummy.ts';
import { hurtPet, RARE_PET, petDamage, petDef, petGuard, petMaxHp } from '../../shared/events.ts';
import { petSum, PET_CHILL, petWarm, wearOf } from '../../shared/petgear.ts';
import { chillOf } from '../../shared/snow.ts';
import { EVO, evoOf } from '../../shared/petevo.ts';
import { petKnows, PX } from '../../shared/petskill.ts';
import { isItem, item } from '../../shared/items.ts';
import type { GNode } from '../../shared/worldgen.ts';
import { ENEMIES, isAnimal, isBoss, NODES } from '../../shared/zones.ts';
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
    const p = g.s.pet!; this.g = g; this.actor = new Actor(p.kind ?? 'dog'); this.dress(); const evo = evoOf(p); if (evo) this.actor.evolve(p.kind ?? 'dog', evo.color, EVO.size); this.fly = p.kind === 'drone' || p.kind === 'hawk' || p.kind === 'griffin';
    this.x = x; this.z = z;
    g.view.world.add(this.actor.root);
    this.actor.root.position.set(x, 0, z);
  }
  /** 依防具與項圈換上外觀 */
  dress() { const p = this.g.s.pet!; this.actor.barding(p.kind ?? 'dog', wearOf(p.gear), wearOf(p.collar), p.gear, p.collar); }
  private chill = 0;
  private foe(): Enemy | null {
    const g = this.g, pet = g.s.pet!, guard = pet.mode === 'home';
    let best: Enemy | null = null, bd = 9;
    for (const e of g.enemies) {
      // 不主動驚動還沒發現你的敵人，才不會破壞潛行
      if (inert(e.id) || (isAnimal(e.t) && e.mode !== 'chase' && e.mode !== 'windup') || (e.mode === 'idle' && !guard)) continue;
      const c = guard ? this : g.p;
      if (Math.hypot(e.x - c.x, e.z - c.z) > 9 || (!this.fly && blocked(g.cs, this.x, this.z, e.x, e.z))) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  private ult = 5;
  /** 進化後的大招：只波及已經在戰鬥中的敵人，不會驚動其他怪物 */
  private unleash() {
    const g = this.g, pet = g.s.pet!, e = evoOf(pet)!, k = pet.kind ?? 'dog', dmg = petDamage(g.s), { x, z } = this;
    const near = (r: number, n = 99) => g.enemies.filter((o) => o.hp > 0 && !inert(o.id) && o.mode !== 'idle' && Math.hypot(o.x - x, o.z - z) < r && (this.fly || !blocked(g.cs, x, z, o.x, o.z))).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, n);
    const daze = (o: Enemy, s: number) => { o.stun = Math.max(o.stun, s * (isBoss(o.t) ? 0.5 : 1)); };
    this.ult = e.cd; this.actor.attack(); g.ui.float(`${e.icon} ${e.move}！`, x, z, 'gain');
    if (k === 'dog') { sfx.howl(); g.howl = EVO.howlSec; g.powers.wave(e.color, EVO.r, x, z); for (const o of near(EVO.r)) daze(o, 2); }
    else if (k === 'cat') { sfx.dash(); let at = { x, z }; for (const o of near(8, 5)) { g.powers.bolt(at.x, at.z, o.x, o.z, e.color); at = { x: o.x, z: o.z }; g.damage(o, dmg * 2.5, false, true); } const q = resolve(g.cs, at.x + 0.7, at.z + 0.7, 0.3); this.x = q.x; this.z = q.z; }
    else if (k === 'drone') { sfx.thunder(); g.powers.wave(e.color, 6, x, z); for (const o of near(6)) { daze(o, 2); g.damage(o, dmg * 2.5, false, true); } }
    else if (k === 'griffin') { sfx.dash(); g.powers.wave(e.color, 6, x, z); for (const o of near(6)) { daze(o, 1); g.damage(o, dmg * 3, false, true); } }
    else if (k === 'drake') { sfx.flame(); g.powers.wave(e.color, 5, x, z); for (const o of near(9, 6)) { g.powers.bolt(x, z, o.x, o.z, e.color); o.burn = Math.max(o.burn, 4); o.burnD = Math.max(o.burnD, dmg * 0.5); g.damage(o, dmg * 3, false, true); } }
    else if (k === 'hawk') { sfx.thunder(); for (const o of near(10, 3)) { g.powers.wave(e.color, 1.6, o.x, o.z); g.powers.bolt(o.x - 1.4, o.z - 3.4, o.x, o.z, e.color); daze(o, 1); g.damage(o, dmg * 3.5, false, true); } }
    else { sfx.quake(); g.view.shake = Math.max(g.view.shake, 0.9); g.powers.wave(e.color, 5, x, z); for (const o of near(5)) { daze(o, 1.5); g.damage(o, dmg * 2.5, false, true); } }
  }
  /** 撿東西：正要去撿的素材；走太久就放棄 */
  private want: GNode | null = null;
  private tries = 0;
  private skip = new Set<string>();
  private room(n: GNode) { const pack = this.g.s.pet!.pack; return pack.includes(null) || NODES[n.t].drops.every(([id]) => isItem(id) && pack.some((s) => s?.id === id && s.n < item(id).stack)); }
  private seek(dt: number): GNode | null {
    const g = this.g, pet = g.s.pet!, w = this.want;
    if (!petKnows(pet, 'fetch') || pet.mode !== 'follow' || g.running) return (this.want = null);
    const ok = (n: GNode) => !NODES[n.t].tool && !this.skip.has(n.id) && Math.hypot(n.x - g.p.x, n.z - g.p.z) < PX.reach;
    if (w && g.world.nodes.includes(w) && ok(w)) { if ((this.tries += dt) > 5) { this.skip.add(w.id); this.want = null; } return this.want; }
    this.tries = 0; this.want = null; let bd = 99;
    for (const n of g.world.nodes) { const d = Math.hypot(n.x - this.x, n.z - this.z); if (d < bd && ok(n) && this.room(n)) { bd = d; this.want = n; } }
    return this.want;
  }
  update(dt: number) {
    const g = this.g, pet = g.s.pet!, foe = pet.food > 0 ? this.foe() : null;
    this.cd -= dt; this.ult -= dt; this.chill -= dt;
    if (foe && pet.evo && this.ult <= 0 && Math.hypot(foe.x - this.x, foe.z - this.z) < (pet.kind === 'bear' ? 3.5 : 6)) { this.unleash(); return; }
    let tx = g.p.x, tz = g.p.z, stop = 2.1, speed = 0;
    if (foe) { tx = foe.x; tz = foe.z; stop = 0.9 + ENEMIES[foe.t].scale * 0.3; }
    const pick = foe || pet.food <= 0 ? null : this.seek(dt);
    if (pick) { tx = pick.x; tz = pick.z; stop = NODES[pick.t].solid ? NODES[pick.t].r * pick.s + 0.55 : 0.75; }
    else if (foe) { /* 已指定目標 */ }
    else if (pet.mode === 'home') { tx = 1.5; tz = 4.5; stop = 1.2; }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d > stop) {
      const top = petDef(pet).speed * (1 + petSum(pet, 'speed')) * (this.chill > 0 ? 1 - PET_CHILL.slow : 1) + (g.mount.def ? 5 : 0); speed = Math.min(foe || pick ? top : Math.max(5.2, top - 0.4), (d - stop) * 3 + 1);
      let a = Math.atan2(dx, dz);
      if (!this.fly && !foe && g.nav && blocked(g.cs, this.x, this.z, tx, tz)) a = g.nav.dir(this.x, this.z) ?? a;
      const nx = this.x + Math.sin(a) * speed * dt, nz = this.z + Math.cos(a) * speed * dt, q = this.fly ? { x: nx, z: nz } : resolve(g.cs, nx, nz, 0.3);
      this.x = q.x; this.z = q.z; this.dir = a;
    } else if (pick) { this.want = null; this.actor.attack(); g.petPick(pick); }
    else if (foe) {
      this.dir = Math.atan2(dx, dz);
      if (this.cd <= 0) { this.cd = pet.kind === 'bear' ? 1.3 : 0.9; this.actor.attack(); if (pet.kind === 'drone') { sfx.bow(); g.powers.bolt(this.x, this.z, foe.x, foe.z, '#5fe8ff'); foe.stun = Math.max(foe.stun, RARE_PET.zap * (isBoss(foe.t) ? 0.4 : 1)); } else if (pet.kind === 'hawk' || pet.kind === 'griffin') sfx.bow(); else if (pet.kind === 'drake') { sfx.flame(); g.powers.bolt(this.x, this.z, foe.x, foe.z, '#ff8a3a'); foe.burn = Math.max(foe.burn, RARE_PET.burnSec); foe.burnD = Math.max(foe.burnD, petDamage(g.s) * RARE_PET.burn); } else sfx.bark(); if (petKnows(pet, 'pounce') && Math.random() < PX.pounce * (isBoss(foe.t) ? 0.5 : 1)) { foe.stun = Math.max(foe.stun, PX.stun); g.ui.float('撲倒！', foe.x, foe.z, 'gain'); } g.damage(foe, petDamage(g.s), false, true); }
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
  /** 替主人承受的傷害：最低剩 1 點，不會因此倒下 */
  share(dmg: number) { const p = this.g.s.pet!, n = Math.min(p.hp - 1, Math.max(1, Math.round(dmg))); if (n <= 0) return; p.hp -= n; this.actor.hit(); this.g.ui.float(`守護 -${n}`, this.x, this.z, 'hurt'); }
  hurt(dmg: number, from: Enemy) {
    const g = this.g, pet = g.s.pet!, back = petSum(pet, 'thorn');
    if (chillOf(from.t, 0) && !petWarm(pet)) this.chill = PET_CHILL.sec;
    if (back) { g.powers.wave('#ff8a3a', 0.9, from.x, from.z); g.damage(from, Math.max(1, Math.round(dmg * back)), false, true); }
    this.actor.hit(); dmg = petGuard(pet, dmg, from.t);
    g.ui.float(`-${dmg}`, this.x, this.z, 'hurt');
    if (hurtPet(g.s, dmg)) { g.ui.toast(`${petDef(g.s.pet!).name}受了重傷，回避難所休養 8 小時`, 'bad'); g.syncVisitors(); g.ui.save(); }
  }
  get hpRatio() { const p = this.g.s.pet!; return p.hp / petMaxHp(p); }
}

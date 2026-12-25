import { count, removeItem } from '../../shared/inventory.ts';
import { captors, FLAME, FLAME_BOSSES, flameBurn, flamePower, flameWave, helperOf, HELPERS, plantTrees } from '../../shared/modes.ts';
import type { Helper } from '../../shared/modes.ts';
import { maxHp } from '../../shared/rules.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import { aimAt, foeNear } from './crew.ts';
import type { Extra, Lure, Mark, Spot } from './extra.ts';
import type { Enemy, Game } from './game.ts';
import { Actor, blazeGeo, buildGeo, mesh, nameTag, nodeGeo } from './models.ts';
import { Nav } from './nav.ts';
import { resolve } from './physics.ts';

class Mate {
  k: Helper; actor: Actor; x: number; z: number; private cd = Math.random(); private aim = 0;
  constructor(g: Game, k: Helper, i: number) {
    const a = i * 0.785 + 0.4, r = 3; this.k = k; this.x = Math.sin(a) * r; this.z = Math.cos(a) * r;
    this.actor = new Actor(`crew${i % 4}` as 'crew0'); this.actor.root.position.set(this.x, 0, this.z); this.actor.root.rotation.y = a; this.actor.hold(k === 'bow' ? 'bow' : k === 'axe' ? 'hatchet' : '');
    this.actor.root.add(nameTag(HELPERS[k].name, '#ffd9a0')); g.view.world.add(this.actor.root);
  }
  update(g: Game, f: FlameRun, dt: number) {
    this.cd -= dt; this.aim -= dt;
    if (this.k === 'bow') {
      const foe = foeNear(g, this.x, this.z, 13);
      if (foe) { const a = aimAt(this.x, this.z, foe); this.actor.root.rotation.y = a; if (this.cd <= 0) { this.cd = 1.3; this.aim = 0.6; sfx.bow(); g.shoot(this.x + Math.sin(a) * 0.5, this.z + Math.cos(a) * 0.5, a, 24, 0.6, FLAME.bow + f.nights * 3, true, 'arrow', false); } }
    } else if (this.k === 'axe') { f.fuel = Math.min(FLAME.max, f.fuel + FLAME.chop * dt); if (this.cd <= 0) { this.cd = 1.6; this.actor.attack(); } }
    else if (g.p.hp > 0 && g.p.hp < maxHp(g.s) && Math.hypot(g.p.x, g.p.z) < 7) { g.p.hp = Math.min(maxHp(g.s), g.p.hp + FLAME.heal * dt); if (this.cd <= 0) { this.cd = 1.5; g.powers.wave('#8fe0a8', 0.9); } }
    this.actor.update(dt, 0, { aim: this.aim > 0 });
  }
}
/** 守住火種：白天採集救人，夜裡守火 */
export class FlameRun implements Extra {
  fuel = FLAME.start; nights = 0; dark = false;
  private t = 0; private queue: EnemyType[] = []; private wait = 0; private mates: Mate[] = []; private lost: { x: number; z: number; actor: Actor } | null = null; private nav: Nav | null = null; private seq = 0; private low = false; private fire = -1; private g: Game;
  constructor(g: Game) { this.g = g; }
  get on() { return this.g.s.mode === 'flame'; }
  load() { if (!this.on) return; this.g.put('hearth', mesh(buildGeo('campfire')), 0, 0); this.begin(); }
  get colliders() { return this.on ? [{ x: 0, z: 0, r: 0.75, tall: false }] : []; }
  get spots(): Spot[] {
    if (!this.on) return [];
    const n = count(this.g.s.inv, 'wood'), out: Spot[] = [{ x: 0, z: 0, r: 1.9, hint: n ? `E 添柴（身上原木 ${n}）` : '沒有原木了，去砍樹', use: () => this.feed() }];
    if (this.lost) { const l = this.lost, busy = this.g.enemies.some((e) => e.id.startsWith('cap')); out.push({ x: l.x, z: l.z, r: 1.3, hint: busy ? '先清掉附近的喪屍' : 'E 救出倖存者', use: () => (busy ? sfx.error() : this.save()) }); }
    return out;
  }
  get marks(): Mark[] { return !this.on ? [] : [{ x: 0, z: 0, name: '火種', color: '#ffb04a' }, ...(this.lost ? [{ x: this.lost.x, z: this.lost.z, name: '求救', color: '#c89aff' }] : [])]; }
  get hud() {
    if (!this.on) return '';
    const left = Math.ceil((this.dark ? FLAME.dark : FLAME.light) - this.t), f = Math.round(this.fuel), list = (['bow', 'axe', 'med'] as const).map((k) => [HELPERS[k].icon, this.mates.filter((m) => m.k === k).length] as const).filter(([, n]) => n).map(([i, n]) => `${i}×${n}`).join(' ');
    return `<small>守住火種・已撐過 ${this.nights} 夜</small>${this.dark ? `第 ${this.nights + 1} 夜，天亮還有 ${left} 秒` : `白天，入夜還有 ${left} 秒`}<div class="meter"><i style="width:${f}%;background:${f < FLAME.low ? '#ff5a48' : '#ffa63a'}"></i></div><div class="quests">火勢 ${f}${f < FLAME.low ? '<b class="no">　快添柴！</b>' : ''}${list ? `<br>夥伴 ${list}` : ''}${this.lost ? '<br>有人在求救，看小地圖' : ''}</div>`;
  }
  power(id: string) { return id.startsWith('cap') ? { hp: 0.6 + this.nights * 0.08, dmg: 0.6 + this.nights * 0.05 } : flamePower(this.nights + 1, id.startsWith('night_big')); }
  private feed() {
    const g = this.g, have = count(g.s.inv, 'wood'), n = Math.min(have, 5, Math.ceil((FLAME.max - this.fuel) / FLAME.log));
    if (n <= 0) { sfx.error(); if (have) g.ui.toast('火勢已經最旺了'); return; }
    removeItem(g.s.inv, 'wood', n); this.fuel = Math.min(FLAME.max, this.fuel + n * FLAME.log); sfx.flame(); g.powers.wave('#ffa63a', 1.6, 0, 0); g.ui.float(`火勢 +${n * FLAME.log}`, 0, 0, 'gain'); g.ui.dirty();
  }
  /** 天亮：樹木重新長出、補給送到、有人求救 */
  private begin() {
    const g = this.g, w = g.world; this.dark = false; this.t = 0; this.queue = [];
    if (this.nights) {
      const need = FLAME.trees - w.nodes.filter((n) => n.t === 'tree').length;
      for (const n of plantTrees(w, need, this.nights)) { w.nodes.push(n); g.put(`n${n.id}`, mesh(nodeGeo('tree')), n.x, n.z, n.rot, n.s); }
      g.give('ammo_9mm', 40); g.give('bandage', 2);
    }
    for (const b of w.boxes) g.drop(`x${b.id}`);
    w.boxes = [];
    for (let i = 0; i < FLAME.crates; i++) { const a = Math.random() * 6.28, r = 13 + Math.random() * 14, q = resolve(g.cs, Math.sin(a) * r, Math.cos(a) * r, 1.2), b = { id: `fb${this.nights}_${i}`, t: i === 0 && this.nights % 2 ? 'military' as const : 'crate' as const, x: q.x, z: q.z, rot: 0 }; w.boxes.push(b); g.drawBox(b); }
    g.rebuild(); this.nav = new Nav(g.def.half, g.cs); this.nav.update(0, 1.4);
    this.lost?.actor.dispose(); this.lost = null; for (const e of [...g.enemies]) if (e.id.startsWith('cap')) g.removeEnemy(e);
    if (this.mates.length < FLAME.helpers) {
      const a = Math.random() * 6.28, r = 20 + Math.random() * 8, q = resolve(g.cs, Math.sin(a) * r, Math.cos(a) * r, 0.8), actor = new Actor(`crew${this.mates.length % 4}` as 'crew0');
      actor.root.position.set(q.x, 0, q.z); actor.root.add(nameTag('倖存者', '#c89aff')); g.view.world.add(actor.root); this.lost = { ...q, actor };
      captors(this.nights + 1).forEach((k, i) => { const c = resolve(g.cs, q.x + Math.sin(i * 2) * 2.4, q.z + Math.cos(i * 2) * 2.4, 0.5); g.spawnFoe(k, c.x, c.z, `cap${this.seq++}`); g.enemies.at(-1)!.mode = 'idle'; });
    }
  }
  private save() {
    const g = this.g, k = helperOf(this.mates.length); this.lost!.actor.dispose(); this.lost = null; this.mates.push(new Mate(g, k, this.mates.length));
    sfx.goal(); g.ui.toast(`${HELPERS[k].icon} 救回一位${HELPERS[k].name}：${HELPERS[k].text}`, 'good');
  }
  goal(e: Enemy, foe: { x: number; z: number }): Lure | null {
    if (!this.on || e.id.startsWith('cap') || Math.hypot(foe.x - e.x, foe.z - e.z) < (e.id.startsWith('night_big') ? 9 : 4.5)) return null;
    const d = Math.hypot(e.x, e.z) || 1;
    return { x: e.x / d * 0.7, z: e.z / d * 0.7, dir: d < 4 ? null : this.nav?.dir(e.x, e.z) ?? null, hit: (n) => { this.fuel -= n * FLAME.hit; sfx.fizzle(); this.g.ui.float('火勢減弱！', 0, 0, 'hurt'); } };
  }
  update(dt: number) {
    if (!this.on) return;
    const g = this.g; this.t += dt; g.p.food = g.p.water = 100; g.p.warm = 100;
    g.s.time = this.nights * 1440 + (this.dark ? 1200 + this.t / FLAME.dark * 660 : 420 + this.t / FLAME.light * 780);
    this.fuel -= flameBurn(this.nights, this.dark) * dt;
    for (const m of this.mates) m.update(g, this, dt);
    if (this.lost) this.lost.actor.update(dt, 0);
    const size = Math.max(1, Math.ceil(this.fuel / 20)); if (size !== this.fire) { this.fire = size; g.put('blaze', mesh(blazeGeo()), 0, 0, 0, 0.45 + size * 0.22); }
    if (this.fuel < FLAME.low !== this.low) { this.low = !this.low; if (this.low) { sfx.alarm(); g.ui.toast('火快熄了！快回去添柴', 'bad'); } }
    if (this.fuel <= 0) { this.fuel = 0; g.paused = true; sfx.fizzle(); g.ui.closePanel(); g.trial.end(); return; }
    if (!this.dark) { if (this.t >= FLAME.light) this.dusk(); return; }
    if (this.t >= FLAME.dark) return this.dawn();
    if ((this.wait -= dt) > 0 || !this.queue.length || g.enemies.length >= FLAME.alive) return;
    this.wait = FLAME.dark * 0.7 / (8 + (this.nights + 1) * 3);
    const t = this.queue.shift()!, big = !this.queue.length && (this.nights + 1) % FLAME.boss === 0, a = Math.random() * 6.28, r = 24 + Math.random() * 5, q = resolve(g.cs, Math.sin(a) * r, Math.cos(a) * r, 0.6);
    g.spawnFoe(t, q.x, q.z, `${big ? 'night_big' : 'night_f'}${this.seq++}`); if (big) { sfx.boss(); g.view.shake = 0.8; }
  }
  private dusk() {
    this.dark = true; this.t = 0; this.wait = 1.5; this.queue = flameWave(this.nights + 1); sfx.horn();
    this.g.ui.toast(`第 ${this.nights + 1} 夜來臨${(this.nights + 1) % FLAME.boss ? '' : `，${'首領會在今晚出現'}`}！守住營火`, 'bad'); this.g.view.shake = 0.5;
  }
  private dawn() {
    const g = this.g; this.nights++; g.trial.at = g.trial.sec;
    for (const e of [...g.enemies]) if (!FLAME_BOSSES.includes(e.t)) { g.powers.smoke({ x: e.x, z: e.z }, '#8a7a6a'); g.removeEnemy(e); }
    sfx.victory(); g.ui.toast(`撐過第 ${this.nights} 夜！新的補給送到了`, 'good'); this.begin();
  }
}

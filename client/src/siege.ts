import { archers, prepared, climbers, GATE_HP, GATE_PLUS, houseHp, RAID_WAVES, SIEGE, siegeGrade, siegeWave } from '../../shared/siege.ts';
import { BOUND } from '../../shared/townmap.ts';
import { shopName } from '../../shared/village.ts';
import type { ShopId } from '../../shared/village.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import { aimAt, foeNear } from './crew.ts';
import type { Enemy, Game } from './game.ts';
import { Actor } from './models.ts';
import { Nav } from './nav.ts';
import { blocked, resolve } from './physics.ts';
import type { Collider } from './physics.ts';

/** 大門或房屋；喪屍會攻擊最近的一個 */
export interface Part { id: ShopId | 'gate'; name: string; x: number; z: number; w: number; d: number; hp: number; max: number }
export const GATE = { x: 0, z: BOUND.s, w: BOUND.gate, d: 0.5 };
/** 是否在村莊圍牆與大門以內 */
export const inVillage = (x: number, z: number) => Math.abs(x) < BOUND.x - 0.5 && z > BOUND.n + 0.5 && z < GATE.z - 0.6;
/** 大門兩側的落點 */
export const gateSide = (inside: boolean) => ({ x: 0, z: GATE.z + (inside ? -1.5 : 1.5) });
const POSTS = [[-2.4, 32.4], [2.4, 32.4], [-8.6, 31], [8.6, 31], [0, 29.4], [-1.9, 14.6], [1.9, 14.6], [-8.4, 17.2], [8.4, 17.2], [0, 11.6], [0, -17]];
/** 同時在場的敵人上限，避免畫面卡頓 */
const ALIVE = 14, BOW_RANGE = 12, BOW_DMG = 12, NOTICE = 6.5;
/** 房屋比大門耐打，讓玩家來得及趕過去 */
const HOUSE_HURT = 0.6;

class Archer {
  actor: Actor;
  x: number;
  z: number;
  private cd = Math.random();
  private aim = 0;
  constructor(g: Game, i: number) {
    [this.x, this.z] = POSTS[i % POSTS.length];
    this.actor = new Actor(`crew${i % 4}` as 'crew0');
    this.actor.root.position.set(this.x, 0, this.z);
    this.actor.hold('bow'); g.view.world.add(this.actor.root);
  }
  update(g: Game, dt: number) {
    this.cd -= dt; this.aim -= dt;
    const foe = foeNear(g, this.x, this.z, BOW_RANGE);
    if (foe) {
      const a = aimAt(this.x, this.z, foe);
      this.actor.root.rotation.y = a;
      if (this.cd <= 0) { this.cd = 1.4; this.aim = 0.6; sfx.bow(); g.shoot(this.x + Math.sin(a) * 0.5, this.z + Math.cos(a) * 0.5, a, 24, BOW_RANGE / 22, BOW_DMG + g.siege!.diff * 4, true, 'arrow', false); }
    }
    this.actor.update(dt, 0, { aim: this.aim > 0 });
  }
}

/** 進行中的村莊防衛戰；不寫入存檔，中途離開遊戲即結束 */
export class Siege {
  diff: number;
  /** 村莊遇襲：波數較少，獎勵另計 */
  raid: boolean;
  wave = 0;
  gate: Part;
  houses: Part[];
  archers: Archer[];
  private g: Game;
  private queue: EnemyType[];
  private wait = 10;
  private seq = 0;
  private navs = new Map<string, Nav>();
  constructor(g: Game, diff: number, raid = false) {
    this.g = g; this.diff = diff; this.raid = raid;
    const hp = GATE_HP + prepared(g.s, 'gate') * GATE_PLUS;
    this.gate = { id: 'gate', name: '大門', ...GATE, hp, max: hp };
    this.houses = g.world.houses!.map((h) => ({ ...h, name: shopName(g.s, h.id), hp: houseHp(g.s, h.id), max: houseHp(g.s, h.id) }));
    this.queue = siegeWave(diff, 0);
    this.archers = Array.from({ length: archers(g.s) }, (_, i) => new Archer(g, i));
  }
  get waves() { return this.raid ? RAID_WAVES : SIEGE[this.diff].waves; }
  get left() { return this.queue.length + this.g.enemies.length; }
  /** 距離這一波開始的秒數，0 代表交戰中 */
  get rest() { return this.wait > 0 && !this.g.enemies.length ? Math.ceil(this.wait) : 0; }
  get health() { return this.houses.reduce((a, h) => a + h.hp, 0) / this.houses.reduce((a, h) => a + h.max, 0); }
  get grade() { return siegeGrade(this.health); }
  /** 碰撞改變後重算通往各房屋的路線 */
  renav(cs: Collider[]) {
    this.navs.clear();
    for (const h of this.houses) { const n = new Nav(this.g.def.half, cs); n.update(h.x, h.z + h.d / 2 + 1); this.navs.set(h.id, n); }
  }
  /** 敵人該攻擊的建築；玩家或寵物就在附近時回傳 null，改為攻擊他們 */
  goal(e: Enemy, foe: { x: number; z: number }): { x: number; z: number; part: Part; dir: number | null } | null {
    // 門還在時，門外的敵人先破門，只攻擊伸手可及的人
    const outside = this.gate.hp > 0 && e.z > GATE.z, notice = outside && foe.z < GATE.z ? 1.4 : NOTICE;
    if (Math.hypot(foe.x - e.x, foe.z - e.z) < notice && !blocked(this.g.cs, e.x, e.z, foe.x, foe.z)) return null;
    let best: { x: number; z: number; part: Part; dir: number | null } | null = null, bd = Infinity;
    for (const p of outside ? [this.gate] : this.houses) {
      if (p.hp <= 0) continue;
      // 攻門時要站到門的正前方，避免躲在圍牆外打不到
      const hw = p.id === 'gate' ? 1.4 : p.w / 2, x = Math.max(p.x - hw, Math.min(p.x + hw, e.x)), z = Math.max(p.z - p.d / 2, Math.min(p.z + p.d / 2, e.z)), d = Math.hypot(x - e.x, z - e.z);
      if (d < bd) { bd = d; best = { x, z, part: p, dir: null }; }
    }
    if (best && !outside) best.dir = this.navs.get(best.part.id)?.dir(e.x, e.z) ?? null;
    return best;
  }
  hit(p: Part, power: number, x: number, z: number) {
    if (p.hp <= 0) return;
    const dmg = p.id === 'gate' ? power : Math.round(power * HOUSE_HURT);
    const was = p.hp / p.max;
    p.hp = Math.max(0, p.hp - dmg); sfx.chop(); this.g.ui.float(`-${dmg}`, x, z, 'hurt');
    if (p.hp <= 0) { sfx.break(); this.g.view.shake = 0.8; this.g.siegeFall(p); }
    else if (was >= 0.5 && p.hp / p.max < 0.5) this.g.ui.toast(`${p.name}快撐不住了！`, 'bad');
  }
  update(dt: number) {
    const g = this.g;
    for (const a of this.archers) a.update(g, dt);
    if (this.houses[0].hp <= 0) return g.endSiege(false);
    if (!this.left) {
      if (this.wave >= this.waves - 1) return g.endSiege(true);
      this.wave++; this.queue = siegeWave(this.diff, this.wave); this.wait = 9;
      sfx.horn(); g.ui.toast(`第 ${this.wave + 1}/${this.waves} 波即將到來${climbers(this.diff, this.wave) ? '，小心有喪屍翻過兩側圍牆' : ''}`, 'bad');
      return;
    }
    if ((this.wait -= dt) > 0 || !this.queue.length || g.enemies.length >= ALIVE) return;
    this.wait = 0.8;
    const t = this.queue.shift()!, climb = t !== 'brute' && t !== 'bloater' && t !== 'breaker' && Math.random() < climbers(this.diff, this.wave);
    const at = climb ? { x: (Math.random() < 0.5 ? -1 : 1) * (BOUND.x - 0.9), z: Math.random() * 26 - 2 } : { x: Math.random() * 16 - 8, z: GATE.z + 5.5 };
    const q = resolve(g.cs, at.x, at.z, 0.5);
    g.spawnFoe(t, q.x, q.z, `siege${this.seq++}`);
  }
  dispose() { for (const a of this.archers) a.actor.dispose(); }
}

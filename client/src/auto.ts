import { inert } from '../../shared/dummy.ts';
import { gatherText, wants } from '../../shared/gather.ts';
import { GAS } from '../../shared/shaft.ts';
import { bagMul, count, maxStack, moveSlot } from '../../shared/inventory.ts';
import type { Stack } from '../../shared/inventory.ts';
import { item, RIGHT } from '../../shared/items.ts';
import { weaponOf } from '../../shared/mods.ts';
import { healSlot, maxHp } from '../../shared/rules.ts';
import { cureSlot, WOUNDS, woundsOf } from '../../shared/wounds.ts';
import { ENEMIES, isMeek, NODES } from '../../shared/zones.ts';
import type { GNode } from '../../shared/worldgen.ts';
import type { Enemy, Game } from './game.ts';
import { Nav } from './nav.ts';
import { blocked } from './physics.ts';
import type { Collider } from './physics.ts';

/** 喪屍進入這個距離就主動迎擊；已經盯上玩家的不限種類 */
const GUARD = 5, CHASED = 11;
/** 離地圖邊緣保留的距離，避免觸發離開區域 */
const MARGIN = 1.9;
/** 對同一個敵人 GIVE_UP 秒沒有傷到也沒有更靠近，就在 IGNORE 秒內不理會 */
const GIVE_UP = 4, IGNORE = 6;
/** 低於 HEAL_HP 自動補血；沒有補品且低於 LOW_HP 時停止 */
const HEAL_HP = 0.5, LOW_HP = 0.3, HEAL_CD = 1.2;

/** 門會自動打開，找路時不當成障礙 */
const walls = (cs: Collider[]) => cs.filter((c) => c.build?.t !== 'door');
/** 自動採集：找最近可採的資源走過去採，有敵人靠近時先反擊 */
export class Auto {
  on = false;
  private g: Game;
  private node: GNode | null = null;
  private nav: Nav | null = null;
  private navCs: unknown = null;
  /** 目前路線的終點；換目標時要重算，否則會被舊路線拉回去 */
  private navTo: GNode | Enemy | null = null;
  private navT = 0;
  private skip = new Set<string>();
  private stuck = 0;
  private duel: { e: Enemy; hp: number; d: number; t: number } | null = null;
  private ignore = new Map<Enemy, number>();
  private healT = 0;
  private lastX = 0;
  private lastZ = 0;
  constructor(g: Game) { this.g = g; }

  toggle() {
    if (this.on) return this.stop('自動採集已關閉');
    this.skip.clear(); this.ignore.clear(); this.duel = null; this.reset(); this.stuck = 0;
    this.on = true;
    this.g.ui.toast(`自動採集中（${gatherText(this.g.s.gather)}），移動即可停止`, 'good');
  }
  stop(msg = '', kind: 'info' | 'bad' = 'info') {
    if (!this.on) return;
    this.on = false; this.reset();
    if (msg) this.g.ui.toast(msg, kind);
  }
  /** 改變指定的素材後重新找目標 */
  retarget() { this.skip.clear(); this.reset(); }
  private reset() { this.node = null; this.nav = null; this.navTo = null; this.navT = 0; }

  /** 決定這一格的移動方向，並在到位時採集或攻擊 */
  step(dt: number): [number, number] {
    for (const [e, t] of this.ignore) if (t <= dt) this.ignore.delete(e); else this.ignore.set(e, t - dt);
    const g = this.g, p = g.p, foe = this.engage(this.threat(), dt), healed = this.heal(dt);
    let go: [number, number] = [0, 0];
    if (foe) { this.node = null; go = this.fight(foe, dt); }
    else if (!healed && p.hp < maxHp(g.s) * LOW_HP) this.stop('生命偏低且沒有補血物品，自動採集已停止', 'bad');
    else go = this.work(dt);
    // 走不動時放棄目前的目標
    const moved = Math.hypot(p.x - this.lastX, p.z - this.lastZ);
    this.lastX = p.x; this.lastZ = p.z;
    this.stuck = (go[0] || go[1]) && moved < dt * 0.8 ? this.stuck + dt : 0;
    if (this.stuck > 1.2) { this.stuck = 0; if (this.node) this.skip.add(this.node.id); this.reset(); }
    return go;
  }
  /** 生命低於一半時使用背包裡的補血物品，戰鬥中也會用；回傳 false 代表沒有可用的 */
  private heal(dt: number): boolean {
    const g = this.g, p = g.p;
    this.healT -= dt;
    // 有對應的醫療品就順便治療傷勢
    const w = this.healT > 0 ? undefined : woundsOf(g.s).find((k) => cureSlot(g.s, k) >= 0);
    if (w) { this.healT = HEAL_CD; g.consume(cureSlot(g.s, w)); g.ui.float(`${WOUNDS[w].name}治好了`, p.x, p.z, 'gain'); return true; }
    if (p.hp >= maxHp(g.s) * HEAL_HP) return true;
    const i = healSlot(g.s);
    if (i < 0) return false;
    if (this.healT > 0) return true;
    this.healT = HEAL_CD;
    const { id } = g.s.inv[i]!, was = p.hp;
    g.consume(i);
    g.ui.float(`${item(id).name} +${Math.round(p.hp - was)}`, p.x, p.z, 'gain');
    if (healSlot(g.s) < 0) g.ui.toast('補血物品用完了', 'bad');
    return true;
  }
  /** 自動移動可到的最遠座標 */
  get limit() { return this.g.def.half - MARGIN; }

  // ---------- 反擊 ----------
  /** 追蹤與目前敵人的進展；一直沒有進展（例如隔著障礙打不到）就先放棄，回去採集 */
  private engage(e: Enemy | null, dt: number): Enemy | null {
    if (!e) return this.duel = null;
    const d = Math.hypot(e.x - this.g.p.x, e.z - this.g.p.z), was = this.duel;
    if (!was || was.e !== e || e.hp < was.hp || d < was.d - 0.5) { this.duel = { e, hp: e.hp, d, t: 0 }; return e; }
    if ((was.t += dt) < GIVE_UP) return e;
    this.ignore.set(e, IGNORE); this.duel = null; this.reset();
    return null;
  }
  private threat(): Enemy | null {
    const g = this.g, { x, z } = g.p;
    let best: Enemy | null = null, bd = Infinity;
    for (const e of g.enemies) {
      if (this.ignore.has(e) || inert(e.id)) continue;
      const d = Math.hypot(e.x - x, e.z - z), angry = e.mode === 'chase' || e.mode === 'windup';
      if (d >= bd || d > (angry ? CHASED : GUARD) || (!angry && isMeek(e.t))) continue;
      if (Math.max(Math.abs(e.x), Math.abs(e.z)) > this.limit + 1.5) continue;
      if (blocked(g.cs, x, z, e.x, e.z) && !(g.nav && angry)) continue; // 隔著牆的不理會
      best = e; bd = d;
    }
    return best;
  }
  private usable(st: Stack | null) {
    const w = st && weaponOf(st);
    return w && (!w.ammo || count(this.g.s.inv, w.ammo)) ? w : null;
  }
  /** 手上的東西不能打時，換成背包裡最強的武器 */
  private arm() {
    const g = this.g;
    if (this.usable(g.handItem)) return;
    let best = -1, power = 0;
    g.s.inv.forEach((st, i) => { const w = this.usable(st), v = w ? w.dmg * (w.pellets ?? 1) / w.cd : 0; if (v > power) { best = i; power = v; } });
    if (best >= 0) { moveSlot(g.s, null, { c: 'inv', i: best }, { c: 'equip', i: RIGHT }); g.ui.dirty(); }
  }
  private fight(e: Enemy, dt: number): [number, number] {
    const g = this.g, p = g.p, d = Math.hypot(e.x - p.x, e.z - p.z), wall = !!blocked(g.cs, p.x, p.z, e.x, e.z);
    this.arm();
    // 沒彈藥又沒有其他武器時，槍只會空響，必須由玩家處理
    const w = g.handItem ? weaponOf(g.handItem) : undefined;
    if (w?.ammo && !this.usable(g.handItem)) { this.stop('沒有彈藥也沒有其他武器，自動採集已停止', 'bad'); return [0, 0]; }
    const range = w?.range ?? 1.6;
    if (!wall && d <= range) { g.act(() => g.attack(true)); if (w?.ammo || d < Math.min(range * 0.8, ENEMIES[e.t].range)) return [0, 0]; }
    if (!wall && d < 2.5) return [e.x - p.x, e.z - p.z];
    return this.path(e, dt, null) ?? [e.x - p.x, e.z - p.z];
  }

  // ---------- 採集 ----------
  private fits(n: GNode) {
    return NODES[n.t].drops.every(([id]) => this.g.s.inv.some((s) => !s || (s.id === id && s.n < maxStack(id, bagMul(this.g.s)))));
  }
  private pick(): GNode | null {
    const g = this.g;
    let full = false, tool = false, other = false, best: GNode | null = null, bd = Infinity;
    const all = new Nav(g.def.half, walls(g.cs));
    all.update(g.p.x, g.p.z);
    for (const n of g.world.nodes) {
      const def = NODES[n.t];
      if (n.t === 'rubble' || g.shaft.clouds.some((c) => Math.hypot(c.x - n.x, c.z - n.z) < GAS.r + 1)) continue; // 救人與瓦斯區要自己決定
      if (this.skip.has(n.id) || Math.max(Math.abs(n.x), Math.abs(n.z)) > this.limit + def.r * n.s + 0.3) continue;
      if (!wants(g.s.gather, n.t)) { other = true; continue; }
      if (def.tool && !g.toolFor(def.tool, def.need)) { tool = true; continue; }
      if (!this.fits(n)) { full = true; continue; }
      const d = all.near(n.x, n.z, def.r * n.s + 1.4);
      if (d >= 0 && d < bd) { best = n; bd = d; }
    }
    if (!best) this.stop(full ? '背包已滿，自動採集已停止' : tool ? '剩下的資源需要斧頭、鎬子或更好的工具，自動採集已停止' : other ? `這裡沒有你指定的素材了（${gatherText(g.s.gather)}），自動採集已停止` : '附近沒有可採集的資源了', full || tool ? 'bad' : 'info');
    return best;
  }
  private work(dt: number): [number, number] {
    const g = this.g, p = g.p;
    if (this.node && !g.world.nodes.includes(this.node)) this.node = null;
    if (this.node && (!this.fits(this.node) || (NODES[this.node.t].tool && !g.toolFor(NODES[this.node.t].tool!, NODES[this.node.t].need)))) this.node = null;
    if (!this.node) {
      this.nav = null; this.node = this.pick();
      if (!this.node) return [0, 0];
    }
    const n = this.node, r = NODES[n.t].solid ? NODES[n.t].r * n.s : 0, dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz);
    if (d < r + 0.85 && !blocked(g.cs, p.x, p.z, n.x, n.z)) { g.gather(n); return [0, 0]; }
    return this.path(n, dt, n) ?? [dx, dz];
  }
  /** 沿距離場走向目標；目標本身的障礙不算，才能走到它旁邊 */
  private path(to: GNode | Enemy, dt: number, n: GNode | null): [number, number] | null {
    const g = this.g;
    if (!this.nav || this.navTo !== to || this.navCs !== g.cs || (this.navT -= dt) <= 0) {
      this.navTo = to; this.navCs = g.cs; this.navT = n ? 5 : 0.4;
      this.nav = new Nav(g.def.half, walls(n ? g.cs.filter((c) => c.x !== n.x || c.z !== n.z) : g.cs));
      this.nav.update(to.x, to.z);
    }
    const a = this.nav.dir(g.p.x, g.p.z);
    return a === null ? null : [Math.sin(a), Math.cos(a)];
  }
}

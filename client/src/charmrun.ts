import { bulky } from './bulk.ts';
import { FX } from '../../shared/affix.ts';
import { isDummy } from '../../shared/dummy.ts';
import { CHARMS, CV, featherRise, goldUp, isCharm } from '../../shared/charms.ts';
import type { CharmId } from '../../shared/charms.ts';
import { AMULET, item } from '../../shared/items.ts';
import { maxHp, maxStamina } from '../../shared/rules.ts';
import { ELEMENTS, weakOf } from '../../shared/weak.ts';
import type { Element } from '../../shared/weak.ts';
import { isBoss, isMeek } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Enemy, Game } from './game.ts';
import { blocked } from './physics.ts';

const ELEMS = { flame: ['fire', '#ff8a3a'], frost: ['ice', '#9fe6ff'], thunder: ['shock', '#ffe04a'] } as const;
type Chaos = keyof typeof ELEMS;
/** 附在這一擊上的標記，讓弱點判定認得屬性 */
const TAG: Record<Chaos, string> = { flame: 'burn', frost: 'slow', thunder: 'shock' };
/** 特殊護身符的現場效果。只有玩家親手的攻擊會觸發；護符造成的傷害不會再觸發任何護符 */
export class CharmRun {
  private g: Game;
  /** 各護符的剩餘冷卻；換戴別的護符也繼續計時 */
  private cd: Partial<Record<CharmId, number>> = {};
  private armed = false; private full = false; private free = 0; private flash = 0;
  private later: { t: number; run: () => void }[] = [];
  constructor(g: Game) { this.g = g; }
  /** 目前戴著的特殊護身符 */
  get id(): CharmId | null { const id = this.g.s.equip[AMULET]?.id; return isCharm(id) ? id : null; }
  private ready(id: CharmId) { return this.id === id && !(this.cd[id]! > 0); }
  private fire(id: CharmId, x = this.g.p.x, z = this.g.p.z, label = CHARMS[id].name) { this.cd[id] = CHARMS[id].cd; this.flash = 0.9; this.g.ui.float(`${label}！`, x, z, 'gain'); this.g.powers.wave(CHARMS[id].color, 1.6, x, z); }
  /** 護符自己造成的傷害：標明來源，也不算玩家親手 */
  private deal(id: CharmId, list: Enemy[], dmg: number) {
    const g = this.g, src = g.src, own = g.owning; g.src = CHARMS[id].name; g.owning = false;
    try { for (const e of list) if (e.hp > 0 && g.enemies.includes(e)) g.damage(e, dmg, false); } finally { g.src = src; g.owning = own; }
  }
  private around(x: number, z: number, r: number) { const g = this.g; return g.enemies.filter((e) => e.hp > 0 && !isMeek(e.t) && Math.hypot(e.x - x, e.z - z) <= r && !blocked(g.cs, x, z, e.x, e.z)); }

  /** 武器命中前：回傳傷害倍率與附帶的屬性 */
  swing(e: Enemy): { mul: number; elem?: Element; tag?: string } {
    if (this.id === 'gill_charm' && this.armed) { this.armed = false; this.fire('gill_charm', e.x, e.z); sfx.heavy(); this.g.moves.fx.burst(e.x, e.z, 1.2, 'water'); return { mul: 1 + CV.gill.dmg }; }
    if (!this.ready('chaos_charm')) return { mul: 1 };
    const k = (Object.keys(ELEMS) as Chaos[])[Math.floor(Math.random() * 3)], [look, color] = ELEMS[k];
    this.fire('chaos_charm', e.x, e.z, `混沌・${ELEMENTS[k].name}`); this.g.moves.fx.burst(e.x, e.z, 1.3, look); this.g.moves.fx.spark(e.x, e.z, color, 10); if (k === 'flame') sfx.flame(); else if (k === 'frost') sfx.frost(); else sfx.zap();
    return { mul: 1, elem: k, tag: TAG[k] };
  }
  /** 屬性是否打中弱點 */
  weak(e: Enemy, elem?: Element) { return !!elem && weakOf(e.t).elem === elem; }
  /** 武器命中後；real 為這一擊的傷害 */
  landed(e: Enemy, real: number, elem?: Element) {
    if (elem === 'flame') { e.burn = FX.burnT; e.burnD = Math.max(e.burnD, real * FX.burn / FX.burnT); }
    else if (elem === 'frost') e.slow = Math.max(e.slow, FX.slowT);
    else if (elem === 'thunder') e.stun = Math.max(e.stun, CV.chaos.stun * (bulky(e) ? 0.5 : 1));
    if (!this.ready('twin_charm') || (e.hp <= real && !isDummy(e.id))) return;
    const g = this.g, p = g.p, a = Math.atan2(e.x - p.x, e.z - p.z) + 0.7, d = Math.hypot(e.x - p.x, e.z - p.z), x = e.x - Math.sin(a) * d, z = e.z - Math.cos(a) * d;
    this.fire('twin_charm', p.x, p.z, '鏡影'); sfx.magic();
    this.later.push({ t: CV.twin.delay, run: () => { if (e.hp <= 0 || !g.enemies.includes(e)) return; g.powers.wave('#ffffff', 1, x, z); g.moves.fx.line(x, z, e.x, e.z, 'ghost'); g.moves.fx.arc(x, z, e.x, e.z, CHARMS.twin_charm.color); sfx.slash(); this.deal('twin_charm', [e], real * CV.twin.dmg); } });
  }
  /** 重擊命中：以第一個目標為中心放出震波 */
  heavy(at: Enemy | undefined, dmg: number) {
    if (!at || !this.ready('gear_charm')) return;
    const g = this.g, { x, z } = at; this.fire('gear_charm', x, z); sfx.quake(); g.view.shake = Math.max(g.view.shake, 0.6); g.powers.wave('#ffd27a', CV.gear.r, x, z); g.moves.fx.burst(x, z, CV.gear.r, 'rock');
    this.deal('gear_charm', this.around(x, z, CV.gear.r), dmg * CV.gear.dmg);
  }
  /** 受傷之後；from 為近身攻擊的敵人 */
  hurt(from?: Enemy) {
    const g = this.g, p = g.p; if (p.hp <= 0) return;
    if (from && from.hp > 0 && this.ready('ice_charm') && Math.random() < CV.ice.p) {
      this.fire('ice_charm', from.x, from.z); sfx.frost(); g.moves.fx.burst(from.x, from.z, 1.3, 'ice'); g.powers.bolt(p.x, p.z, from.x, from.z, '#bfeaff');
      if (isBoss(from.t)) from.slow = Math.max(from.slow, CV.ice.slow); else from.stun = Math.max(from.stun, CV.ice.sec);
    }
    if (this.ready('lock_charm') && p.hp < maxHp(g.s) * CV.lock.below) {
      this.fire('lock_charm', p.x, p.z, '掙脫'); sfx.break(); this.free = CV.lock.sec; g.perks.boost(CV.lock.haste, CV.lock.sec, CV.lock.guard); g.powers.wave('#ffffff', 2.6); g.moves.fx.burst(p.x, p.z, 1.6, 'steel');
    }
  }
  /** 親手擊倒敵人 */
  kill(e: Enemy) {
    const g = this.g, p = g.p; if (p.hp <= 0 || p.hp >= maxHp(g.s) || !this.ready('moon_charm')) return;
    const n = Math.min(maxHp(g.s) - p.hp, maxHp(g.s) * CV.moon.heal); p.hp += n; this.fire('moon_charm', p.x, p.z, `血月 +${Math.ceil(n)}`); sfx.goal(); g.moves.fx.arc(e.x, e.z, p.x, p.z, CHARMS.moon_charm.color, true);
  }
  /** 倒下時；回傳 true 表示重新站起 */
  rise(): boolean {
    const g = this.g, p = g.p; if (!featherRise(g.s, this.id)) return false;
    p.hp = Math.round(maxHp(g.s) * CV.phoenix.hp); this.fire('phoenix_charm'); sfx.revive(); sfx.flame(); g.view.shake = 1; g.ui.toast('🔥 不死鳥之羽燃起，你重新站了起來！', 'good');
    g.moves.fx.burst(p.x, p.z, CV.phoenix.r, 'fire'); g.powers.wave('#ff8a3a', CV.phoenix.r); g.powers.wave('#ffe08a', CV.phoenix.r * 0.6);
    for (const e of this.around(p.x, p.z, CV.phoenix.r)) { e.stun = Math.max(e.stun, CV.phoenix.stun); e.burn = CV.phoenix.burn; e.burnD = Math.max(e.burnD, 10 + p.level * 2); }
    g.ui.save(); return true;
  }
  /** 放完職業技能：回傳 true 表示不進入冷卻 */
  spin(): boolean {
    if (this.id !== 'hourglass_charm' || Math.random() >= CV.glass.p) return false;
    this.fire('hourglass_charm', this.g.p.x, this.g.p.z, '時光倒流'); sfx.stopclock(); this.g.powers.wave('#ffe08a', 2.4); return true;
  }
  /** 擊倒敵人的金幣；item 以外的東西不變 */
  gold(id: string, n: number) { if (id !== 'token' || this.id !== 'scarab_charm') return n; const m = goldUp(n); if (m > n) { this.flash = 0.9; this.g.moves.fx.spark(this.g.p.x, this.g.p.z, '#ffd24a', 6); } return m; }
  get score() { return this.id === 'scarab_charm' ? CV.scarab.score : 0; }
  get breath() { return this.id === 'gill_charm' ? 1 + CV.gill.regen : 1; }
  /** 掙脫期間不受地形減速 */
  pace(k: number) { return this.free > 0 ? Math.max(1, k) : k; }
  update(dt: number) {
    for (const k of Object.keys(this.cd) as CharmId[]) this.cd[k] = Math.max(0, this.cd[k]! - dt);
    this.free = Math.max(0, this.free - dt); this.flash = Math.max(0, this.flash - dt);
    const g = this.g, full = g.stamina >= maxStamina(g.s) - 0.01;
    if (full && !this.full && this.id === 'gill_charm') { this.armed = true; sfx.charged(); g.powers.wave(CHARMS.gill_charm.color, 1.2); }
    if (this.id === 'gill_charm') this.full = full; else if (!full) this.full = false;
    const due = this.later.filter((l) => (l.t -= dt) <= 0); if (due.length) { this.later = this.later.filter((l) => l.t > 0); for (const l of due) l.run(); }
  }
  /** 左上角狀態列的標示：圖示、狀態；沒有戴特殊護身符時為空 */
  get chip(): string {
    const id = this.id; if (!id) return ''; const left = this.cd[id] ?? 0, d = CHARMS[id], day = Math.floor(this.g.s.time / 1440);
    const [text, on] = id === 'phoenix_charm' ? (this.g.s.charm?.rose === day ? ['明天恢復', false] : ['就緒', true]) : id === 'gill_charm' ? (this.armed ? ['蓄滿', true] : ['等體力回滿', false]) : left > 0 ? [`${Math.ceil(left)} 秒`, false] : [d.cd ? '就緒' : '生效中', true];
    return `<div class="charmchip ${on ? 'on' : ''} ${this.flash > 0 ? 'go' : ''}" style="--c:${d.color};--f:${d.cd ? 1 - left / d.cd : 1}" title="${d.name}"><i>${item(id).icon}</i><b>${d.name}</b><small>${text}</small></div>`;
  }
}

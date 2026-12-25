import { feedMount, fedOf, MOUNT_IDS, MOUNTS, RIDE, rideable, riding, toggleRide, wildMount } from '../../shared/mount.ts';
import type { MountKind } from '../../shared/mount.ts';
import type { SaveData } from '../../shared/save.ts';
import { ZONES } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { Actor, mesh, saddleGeo } from './models.ts';
import { resolve } from './physics.ts';

const SCALE: Record<MountKind, number> = { horse: 1.12, dire: 1.5 };
const actorOf = (k: MountKind, saddle: boolean) => { const a = new Actor(k === 'horse' ? 'horse' : 'dire'); a.root.scale.setScalar(SCALE[k]); if (saddle) a.wear(mesh(saddleGeo(k), a.mat)); return a; };
/** 坐騎：野外等著被馴服的那一匹，以及目前騎著的 */
export class Riding {
  /** 這張地圖上還沒馴服的坐騎 */
  wild: { k: MountKind; x: number; z: number; actor: Actor } | null = null;
  private unit: { k: MountKind; actor: Actor } | null = null; private step = 0; private g: Game;
  constructor(g: Game) { this.g = g; }
  get def() { return riding(this.g.s); }
  load() {
    const g = this.g, k = wildMount(g.s, g.p.zone);
    this.wild?.actor.dispose(); this.wild = null; this.drop();
    if (g.s.stable?.on && !rideable(g.s)) delete g.s.stable.on;
    if (k) { const d = MOUNTS[k], q = resolve(g.cs, d.at.x, d.at.z, 1.1), actor = actorOf(k, false); actor.root.position.set(q.x, 0, q.z); actor.root.rotation.y = 2.2; g.view.world.add(actor.root); this.wild = { k, ...q, actor }; }
  }
  private drop() { this.unit?.actor.dispose(); this.unit = null; }
  feed() {
    const g = this.g, w = this.wild!, d = MOUNTS[w.k], err = feedMount(g.s, w.k);
    if (err) { sfx.error(); g.ui.toast(err, 'bad'); return; }
    sfx.eat();
    if (g.s.stable!.have.includes(w.k)) { w.actor.dispose(); this.wild = null; (w.k === 'horse' ? sfx.neigh : sfx.howl)(); g.powers.wave('#ffd76a', 2.4, w.x, w.z); g.ui.toast(`馴服了${d.name}！按 P 騎乘`, 'good'); }
    else g.ui.toast(`${d.wild}吃得很開心（${fedOf(g.s, w.k)}/${d.need}）`);
    g.ui.dirty(); g.ui.save();
  }
  toggle() {
    const g = this.g, was = !!this.def, err = toggleRide(g.s);
    if (err) { sfx.error(); g.ui.toast(err, 'bad'); return; }
    const d = MOUNTS[g.s.stable!.sel!];
    if (was) { this.drop(); sfx.dismount(); } else { g.sneak = false; (g.s.stable!.sel === 'horse' ? sfx.neigh : sfx.snort)(); g.ui.toast(`騎上${d.name}（按 P 下來）`); }
    g.ui.dirty(); g.ui.save();
  }
  /** 受到重擊或翻滾時下來 */
  off(say = '') { if (!this.def) return; delete this.g.s.stable!.on; this.drop(); sfx.dismount(); if (say) this.g.ui.toast(say, 'bad'); }
  /** 坐騎跟著玩家移動；回傳鞍的高度 */
  update(dt: number, speed: number): number {
    const g = this.g, d = this.def, k = g.s.stable?.sel;
    this.wild?.actor.update(dt, 0);
    if (!d || !k) { if (this.unit) this.drop(); return 0; }
    if (this.unit?.k !== k) { this.drop(); this.unit = { k, actor: actorOf(k, true) }; g.view.world.add(this.unit.actor.root); }
    const r = this.unit.actor.root;
    r.position.set(g.p.x, 0, g.p.z); r.rotation.y = g.actor.root.rotation.y;
    this.unit.actor.update(dt, speed * 0.62);
    if (speed > 1 && (this.step -= dt) <= 0) { this.step = Math.max(0.16, 2.1 / speed); sfx.gallop(); }
    return d.seat + (speed > 1 ? Math.abs(Math.sin(performance.now() / 95)) * 0.09 : 0);
  }
  hint() { const w = this.wild!, d = MOUNTS[w.k]; return `E 餵食${d.wild}（${d.eats}，${fedOf(this.g.s, w.k)}/${d.need}）`; }
}
/** 寵物面板裡的坐騎區 */
export function mountPanel(s: SaveData): string {
  const st = s.stable;
  return `<h3>坐騎</h3><p class="note">在戶外按 P 騎乘。騎乘時不耗體力、不能潛行；翻滾會自動下來，單次受到生命 ${RIDE.fall * 100}% 以上的傷害會被打落。</p>${MOUNT_IDS.map((k) => {
    const d = MOUNTS[k], own = st?.have.includes(k), sel = st?.sel === k;
    return `<div class="recipe ${own ? '' : 'locked'}"><div class="ic">${d.icon}</div><div>${own ? d.name : d.wild}<small>移動速度 ×${d.speed}・${d.trait}</small>${own ? '' : `<small>在${ZONES[d.zone].name}，餵${d.eats} ${d.need} 次（已餵 ${fedOf(s, k)}），等級 ${d.lv}</small>`}</div>${own ? `<button data-act="mountsel" data-v="${k}" ${sel ? 'disabled' : ''}>${sel ? '使用中' : '選用'}</button>` : ''}</div>`;
  }).join('')}`;
}

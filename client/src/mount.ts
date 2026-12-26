import { burnGas, CAR_IDS, type CarKind, carOf, CARS, driving, FUEL, hasKit, isCar, ramDmg } from '../../shared/garage.ts';
import { feedMount, fedOf, MOUNT_IDS, MOUNTS, RIDE, rideable, rideDef, riding, toggleRide, wildMount } from '../../shared/mount.ts';
import type { MountKind } from '../../shared/mount.ts';
import type { SaveData } from '../../shared/save.ts';
import { ZONES } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import { carMesh, carRow, wheelR } from './cars.ts';
import type { Enemy, Game } from './game.ts';
import { Actor, mesh, saddleGeo } from './models.ts';
import { resolve } from './physics.ts';

const SCALE: Record<MountKind, number> = { horse: 1.12, dire: 1.5 };
const actorOf = (k: MountKind, saddle: boolean) => { const a = new Actor(k === 'horse' ? 'horse' : 'dire'); a.root.scale.setScalar(SCALE[k]); if (saddle) a.wear(mesh(saddleGeo(k), a.mat)); return a; };
/** 坐騎：野外等著被馴服的那一匹，以及目前騎著的 */
export class Riding {
  /** 這張地圖上還沒馴服的坐騎 */
  wild: { k: MountKind; x: number; z: number; actor: Actor } | null = null;
  private unit: { k: MountKind; actor: Actor } | null = null;
  private car: { k: CarKind; key: string; m: ReturnType<typeof carMesh> } | null = null; private bumped = new Map<Enemy, number>(); private loud = 0; private warned = false; private was = { x: 0, z: 0 }; private step = 0; private g: Game;
  constructor(g: Game) { this.g = g; }
  get def() { return riding(this.g.s); }
  load() {
    const g = this.g, k = wildMount(g.s, g.p.zone);
    this.wild?.actor.dispose(); this.wild = null; this.drop();
    if (g.s.stable?.on && !rideable(g.s)) delete g.s.stable.on;
    if (k) { const d = MOUNTS[k], q = resolve(g.cs, d.at.x, d.at.z, 1.1), actor = actorOf(k, false); actor.root.position.set(q.x, 0, q.z); actor.root.rotation.y = 2.2; g.view.world.add(actor.root); this.wild = { k, ...q, actor }; }
  }
  private drop() { this.unit?.actor.dispose(); this.unit = null; this.car?.m.root.removeFromParent(); this.car = null; this.bumped.clear(); }
  feed() {
    const g = this.g, w = this.wild!, d = MOUNTS[w.k], err = feedMount(g.s, w.k);
    if (err) { sfx.error(); g.ui.toast(err, 'bad'); return; }
    sfx.eat();
    if (g.s.stable!.have.includes(w.k)) { w.actor.dispose(); this.wild = null; (w.k === 'horse' ? sfx.neigh : sfx.howl)(); g.powers.wave('#ffd76a', 2.4, w.x, w.z); g.ui.toast(`馴服了${d.name}！按 R 騎乘`, 'good'); }
    else g.ui.toast(`${d.wild}吃得很開心（${fedOf(g.s, w.k)}/${d.need}）`);
    g.ui.dirty(); g.ui.save();
  }
  toggle() {
    const g = this.g, was = !!this.def, err = toggleRide(g.s);
    if (err) { sfx.error(); g.ui.toast(err, 'bad'); return; }
    const k = g.s.stable!.sel!, d = rideDef(k);
    if (was) { this.drop(); sfx.dismount(); } else { g.sneak = false; this.was = { x: g.p.x, z: g.p.z }; (isCar(k) ? sfx.ignite : k === 'horse' ? sfx.neigh : sfx.snort)(); g.ui.toast(isCar(k) ? `發動${d.name}（按 R 下車）` : `騎上${d.name}（按 R 下來）`); }
    g.ui.dirty(); g.ui.save();
  }
  /** 開車時受到傷害的倍率 */
  get guard() { const k = driving(this.g.s); return k && hasKit(this.g.s, k, 'armor') ? 1 - FUEL.guard : 1; }
  /** 重擊：有裝甲板就不會被打落 */
  jolt() { const k = driving(this.g.s); if (k && hasKit(this.g.s, k, 'armor')) return; this.off(k ? '重擊把你從車上撞了下來！' : '重擊把你從坐騎上打落！'); }
  /** 開車：耗油、引擎聲、撞開前面的敵人 */
  private drive(k: CarKind, dt: number, speed: number): number {
    const g = this.g, c = carOf(g.s, k)!, key = `${k}:${[...c.kit].sort().join()}`, now = performance.now() / 1000;
    if (this.car?.key !== key) { this.drop(); this.car = { k, key, m: carMesh(k, c.kit) }; g.view.world.add(this.car.m.root); }
    const { root, wheels } = this.car.m, moved = Math.min(3, Math.hypot(g.p.x - this.was.x, g.p.z - this.was.z)); this.was = { x: g.p.x, z: g.p.z };
    const shake = speed > 1 ? Math.sin(now * 40) * 0.012 : Math.sin(now * 26) * 0.006;
    root.position.set(g.p.x, shake, g.p.z); root.rotation.y = g.actor.root.rotation.y; for (const w of wheels) w.rotation.x += moved / wheelR(k);
    if ((this.step -= dt) <= 0) { this.step = speed > 1 ? 0.13 : 0.3; sfx.engine(speed > 1 ? (k === 'moto' ? 92 : 64) : 44); }
    if (speed > 1 && (this.loud -= dt) <= 0) { this.loud = 1; g.noise(13); }
    if (moved > 0) {
      const left = burnGas(g.s, k, moved);
      if (left === 'can') g.ui.toast('⛽ 用掉背包裡的一桶汽油');
      if (!left) { this.off('沒有油了！帶汽油在身上，或回車庫加油'); return 0; }
      const low = c.gas < 10; if (low && !this.warned) g.ui.toast('⛽ 油快用完了', 'bad'); this.warned = low;
    }
    if (moved > speed * dt * 0.5 && speed > 5) {
      const { r } = CARS[k].hit, dx = Math.sin(root.rotation.y), dz = Math.cos(root.rotation.y);
      for (const e of [...g.enemies]) {
        const x = e.x - g.p.x, z = e.z - g.p.z; if (e.hp <= 0 || x * x + z * z > r * r || x * dx + z * dz < -0.2 || now - (this.bumped.get(e) ?? -9) < FUEL.gap) continue;
        this.bumped.set(e, now); g.bump(e, ramDmg(g.s, k));
      }
    }
    return CARS[k].seat + shake;
  }
  /** 受到重擊或翻滾時下來 */
  off(say = '') { if (!this.def) return; delete this.g.s.stable!.on; this.drop(); sfx.dismount(); if (say) this.g.ui.toast(say, 'bad'); }
  /** 坐騎跟著玩家移動；回傳鞍的高度 */
  update(dt: number, speed: number): number {
    const g = this.g, d = this.def, k = g.s.stable?.sel;
    this.wild?.actor.update(dt, 0);
    if (!d || !k) { if (this.unit || this.car) this.drop(); return 0; }
    if (isCar(k)) return this.drive(k, dt, speed);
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
  return `<h3>坐騎與載具</h3><p class="note">在戶外按 R 騎乘或開車。這時不耗體力、不能潛行；翻滾會自動下來，單次受到生命 ${RIDE.fall * 100}% 以上的傷害會被打落。</p>${CAR_IDS.filter((k) => carOf(s, k)).map((k) => carRow(s, k, false)).join('')}${MOUNT_IDS.map((k) => {
    const d = MOUNTS[k], own = st?.have.includes(k), sel = st?.sel === k;
    return `<div class="recipe ${own ? '' : 'locked'}"><div class="ic">${d.icon}</div><div>${own ? d.name : d.wild}<small>移動速度 ×${d.speed}・${d.trait}</small>${own ? '' : `<small>在${ZONES[d.zone].name}，餵${d.eats} ${d.need} 次（已餵 ${fedOf(s, k)}），等級 ${d.lv}</small>`}</div>${own ? `<button data-act="mountsel" data-v="${k}" ${sel ? 'disabled' : ''}>${sel ? '使用中' : '選用'}</button>` : ''}</div>`;
  }).join('')}`;
}

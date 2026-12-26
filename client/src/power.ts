import * as THREE from 'three';
import { item } from '../../shared/items.ts';
import { burn, demand, DRAW, FENCE, FUEL, HEAT, heatLeft, LIGHT, POWER, powered, refuel, running, SIREN, supply, warmUp } from '../../shared/power.ts';
import { BUILDS } from '../../shared/recipes.ts';
import { isNight, MINUTES_PER_SEC } from '../../shared/rules.ts';
import type { Building } from '../../shared/save.ts';
import { CROP_BOOST } from '../../shared/crops.ts';
import { CARE_RANGE } from '../../shared/yard.ts';
import { stock } from '../../shared/stock.ts';
import { NAMES } from '../../shared/war.ts';
import { isAnimal } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Extra } from './extra.ts';
import type { Enemy, Game } from './game.ts';

const DISC = new THREE.CircleGeometry(LIGHT.r, 40).rotateX(-Math.PI / 2), RING = new THREE.RingGeometry(LIGHT.r - 0.12, LIGHT.r, 48).rotateX(-Math.PI / 2);
const GLOW = new THREE.MeshBasicMaterial({ color: '#ffe6a6', transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending }), EDGE = new THREE.MeshBasicMaterial({ color: '#ffe6a6', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
const at = (b: Building) => ({ x: b.x * 2 + 1, z: b.z * 2 + 1 });

/** 電力設施的現場效果：燈光、電擊與警報 */
export class Grid implements Extra {
  private g: Game; private on = new Set<number>(); private glass = new Set<number>(); private t = 0; private wait = 0; private beams = new Map<number, THREE.Group>(); private lights: { x: number; z: number }[] = [];
  constructor(g: Game) { this.g = g; }
  load() { for (const o of this.beams.values()) o.removeFromParent(); this.beams.clear(); this.on = new Set(); this.glass = new Set(this.g.s.builds.filter((b) => (b.warm ?? 0) > this.g.s.time).map((b) => b.id)); this.lights = []; this.wait = 0; this.t = 0; }
  /** 這個位置被探照燈照到 */
  lit(x: number, z: number) { return this.lights.some((l) => Math.hypot(l.x - x, l.z - z) < LIGHT.r); }
  active(b: Building) { return this.on.has(b.id); }
  update(dt: number) {
    const g = this.g, s = g.s; if (g.p.zone !== 'home' || s.visit) return;
    this.wait -= dt;
    if ((this.t -= dt) > 0) return;
    this.t = 0.5;
    if (burn(s, 0.5 * MINUTES_PER_SEC)) { sfx.warn(); g.ui.toast('發電機的燃料用完了，電力設施停擺', 'bad'); }
    this.on = powered(s);
    for (const b of s.builds) if (b.t === 'greenhouse' && this.on.has(b.id)) warmUp(s, b, 0.5 * MINUTES_PER_SEC);
    // 保溫開始或結束時，重畫菜圃的玻璃罩
    for (const b of s.builds) if (b.t === 'garden') { const hot = (b.warm ?? 0) > s.time; if (hot !== this.glass.has(b.id)) { if (hot) this.glass.add(b.id); else this.glass.delete(b.id); g.drawBuild(b); } }
    this.lights = s.builds.filter((b) => b.t === 'spotlight' && this.on.has(b.id)).map(at);
    for (const [id, o] of this.beams) if (!this.on.has(id) || !s.builds.some((b) => b.id === id)) { o.removeFromParent(); this.beams.delete(id); }
    for (const b of s.builds) {
      if (!this.on.has(b.id)) continue;
      const p = at(b);
      if (b.t === 'spotlight') {
        let o = this.beams.get(b.id);
        if (!o) { o = new THREE.Group(); o.add(new THREE.Mesh(DISC, GLOW), new THREE.Mesh(RING, EDGE)); g.view.world.add(o); this.beams.set(b.id, o); }
        o.position.set(p.x, 0.13, p.z);
      } else if (b.t === 'fence') {
        for (const e of [...g.enemies]) if (this.foe(e) && Math.abs(e.x - p.x) < 1.25 && Math.abs(e.z - p.z) < 1.25) {
          if (Math.random() < FENCE.odds) e.stun = Math.max(e.stun, FENCE.stun);
          g.powers.bolt(p.x - 0.5, p.z, e.x, e.z, '#9ff0ff'); g.damage(e, FENCE.dmg, false);
        }
      } else if (b.t === 'siren') this.watch(b);
    }
  }
  private foe(e: Enemy) { return !isAnimal(e.t) && e.hp > 0; }
  private watch(b: Building) {
    const g = this.g, s = g.s, p = at(b), left = s.horde.next;
    if (!s.horde.wave && g.hordeSoon(SIREN.warn) && s.siren !== left) { s.siren = left; sfx.horn(); g.ui.toast(`警報：一小時內有屍潮，從${NAMES[g.hordeSide()]}側過來`, 'bad'); g.ui.save(); return; }
    if (s.horde.wave || this.wait > 0 || !isNight(s.time)) return;
    const near = g.enemies.filter((e) => this.foe(e) && Math.hypot(e.x - p.x, e.z - p.z) < SIREN.r); if (!near.length) return;
    this.wait = 45; const e = near[0], dx = e.x - p.x, dz = e.z - p.z;
    sfx.warn(); g.ui.toast(`警報器：${NAMES[Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz < 0 ? 0 : 2]}側有 ${near.length} 個敵人靠近`, 'bad');
  }
}
const hours = (m: number) => (m >= 60 ? `${(m / 60).toFixed(m < 600 ? 1 : 0)} 小時` : `${Math.ceil(m)} 分鐘`);
export function powerPanel(g: Game, b: Building): string {
  const s = g.s, have = supply(s), need = demand(s), gens = s.builds.filter((x) => x.t === 'generator').length, cap = gens * POWER.supply;
  const total = `<div class="job">全避難所：可供電 <b>${cap}</b>・設施共需 <b class="${need > cap ? 'no' : ''}">${need}</b><p class="note">${!gens ? '還沒有發電機。' : have ? need > have ? '電力不足，先蓋的設施優先供電。' : '供電正常。' : s.builds.some((x) => x.t === 'generator' && x.fuel) ? '待機中，入夜或屍潮來時自動啟動。' : '發電機沒有燃料。'}</p></div>`;
  if (b.t !== 'generator') {
    const text = b.t === 'greenhouse' ? `替 ${CARE_RANGE} 格內的 ${s.builds.filter((x) => x.t === 'garden' && Math.max(Math.abs(x.x - b.x), Math.abs(x.z - b.z)) <= CARE_RANGE).length} 塊菜圃保溫：任何作物都當成當季來長（×${CROP_BOOST}），冬天與壞天氣不減速。目前還能保溫 ${heatLeft(s, b) ? hours(heatLeft(s, b)) : '0 分鐘'}。每通電 1 小時存 ${HEAT.gain} 小時的熱，最多 ${HEAT.max / 60} 小時，出門時也繼續保溫。` : b.t === 'spotlight' ? `照亮半徑 ${LIGHT.r / 2} 格。燈下的敵人，自動砲塔與守衛從 ${LIGHT.range} 倍遠就能射擊。` : b.t === 'fence' ? `踩上去的敵人每半秒受到 ${FENCE.dmg} 點傷害，還可能被電得動彈不得。不會傷到你和倖存者。` : '夜裡有敵人靠近時示警並說出方向；屍潮前一小時會預告從哪一側來。';
    return `<h2>${BUILDS[b.t].name}</h2><div class="job">${g.grid.active(b) ? '<b class="good">⚡ 運作中</b>' : heatLeft(s, b) ? '<b class="good">🌡️ 餘熱保溫中</b>' : '<b class="no">沒有通電</b>'}・用電 ${DRAW[b.t]}<p class="note">${text}</p></div>${total}`;
  }
  const fuel = b.fuel ?? 0;
  return `<h2>發電機</h2><div class="job">${running(s, b) ? '<b class="good">⚡ 運轉中</b>' : fuel ? '待機中' : '<b class="no">沒有燃料</b>'}・燃料 <b>${hours(fuel)}</b><div class="bar" style="--c:var(--accent)"><i style="width:${fuel / POWER.tank * 100}%"></i></div></div>
    <div class="crops">${Object.entries(FUEL).map(([id, n]) => `<button data-act="fuel" data-v="${id}" ${stock(s, id) ? '' : 'disabled'}>${item(id).icon} ${item(id).name}（${stock(s, id)}）<small>每個 ${n} 分鐘</small></button>`).join('')}</div>
    <div class="row"><button data-act="genday" class="${b.day ? '' : 'on'}">只在夜間與屍潮運轉</button><button data-act="genday" data-v="1" class="${b.day ? 'on' : ''}">全天運轉</button></div>${total}<p class="note">每台供電 ${POWER.supply}，不必拉線。你離開避難所時暫停，不耗燃料。</p>`;
}
export function powerAct(g: Game, act: string, v: string): boolean {
  const b = g.panel?.build; if ((act !== 'fuel' && act !== 'genday') || b?.t !== 'generator') return false;
  if (act === 'genday') { if (v) b.day = true; else delete b.day; sfx.pick(); }
  else { const n = refuel(g.s, b, v, 10); if (typeof n === 'string') { sfx.error(); g.ui.toast(n, 'bad'); } else { sfx.build(); g.ui.toast(`加入${item(v).name} ×${n}`, 'good'); } }
  g.ui.dirty(); g.ui.save(); return true;
}

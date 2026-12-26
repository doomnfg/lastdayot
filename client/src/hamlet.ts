import * as THREE from 'three';
import { BOONS, boonRank, boonText } from '../../shared/boon.ts';
import type { BoonId } from '../../shared/boon.ts';
import { gearName } from '../../shared/forge.ts';
import * as H from '../../shared/hamlet.ts';
import type { HallId } from '../../shared/hamlet.ts';
import type { Slot } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { putOf } from '../../shared/put.ts';
import type { SaveData } from '../../shared/save.ts';
import { canPay, stock } from '../../shared/stock.ts';
import { sfx } from './audio.ts';
import type { Extra, Mark, Spot } from './extra.ts';
import type { Game } from './game.ts';
import { Actor, box, buildGeo, CRAFT, cyl, geo, ico, mesh, nameTag } from './models.ts';
import type { Part } from './models.ts';
import type { Collider } from './physics.ts';

const FOLK: Record<HallId, `crew${number}`> = { store: 'crew2', smith: 'crew4', inn: 'crew5', shop: 'crew1', altar: 'crew8', guild: 'crew7' };
const ROOF: Record<HallId, string> = { store: '#8a6a3a', smith: '#5a3a34', inn: '#8f4a35', shop: '#4f7a45', altar: '#6a4aa8', guild: '#3f6a8a' };
/** 各級的寬、深、牆高 */
const SIZE = [[5, 4, 0], [5.2, 4, 2.3], [6, 4.6, 2.7], [6.6, 5, 4.3]] as const;
const front = (lv: number) => SIZE[lv][1] / 2;
const glow = (p: Part): Part => ({ ...p, m: 5 }), metal = (p: Part): Part => ({ ...p, m: 3 });

/** 門口的招牌擺設，一眼看出是什麼店 */
function props(id: HallId, lv: number, z: number): Part[] {
  const x = -SIZE[lv][0] / 2 + 0.7;
  switch (id) {
    case 'store': return Array.from({ length: 2 + lv }, (_, i) => box(0.72, 0.62, 0.72, [x + (i % 3) * 0.8, 0.31 + Math.floor(i / 3) * 0.64, z + 0.7], i % 2 ? '#9a6d3c' : '#b98a52', [0, i * 0.3, 0]));
    case 'smith': return [box(0.5, 0.5, 0.5, [x, 0.25, z + 0.8], '#6b4a2f'), metal(box(0.86, 0.22, 0.34, [x, 0.62, z + 0.8], '#3a4147')), cyl(0.5, 0.6, 0.7, [x + 1.3, 0.35, z + 0.8], '#6f6c66', 8), glow(cyl(0.38, 0.38, 0.08, [x + 1.3, 0.72, z + 0.8], '#ff7a2a', 10))];
    case 'inn': return [box(1.4, 0.1, 0.44, [x + 0.3, 0.46, z + 0.7], '#a27847'), ...[-0.55, 0.55].map((k) => box(0.1, 0.44, 0.4, [x + 0.3 + k, 0.22, z + 0.7], '#6b4a2f')), glow(box(0.24, 0.32, 0.24, [x + 1.4, 1.7, z + 0.3], '#ffcf6a'))];
    case 'shop': return [box(1.9, 0.7, 0.7, [x + 0.5, 0.35, z + 0.8], '#8a6236'), ...['#e0584a', '#7ac46a', '#e8b84a', '#c88adf'].map((c, i) => ico(0.17, [x - 0.2 + i * 0.44, 0.82, z + 0.8], c)), box(2.2, 0.08, 1.1, [x + 0.5, 1.9, z + 0.7], ROOF.shop, [0.28, 0, 0])];
    case 'guild': return [box(1.5, 1, 0.08, [x + 0.4, 1.25, z + 0.5], '#8a6236'), box(1.3, 0.8, 0.1, [x + 0.4, 1.25, z + 0.52], '#e4d6ac'), box(0.7, 0.06, 0.12, [x + 0.4, 1.3, z + 0.53], '#c4483a', [0, 0, 0.5]), ...[-0.65, 0.65].map((k) => box(0.1, 1.8, 0.1, [x + 0.4 + k, 0.9, z + 0.5], '#5a4028'))];
    default: return [];
  }
}
/** 地基：還沒蓋時只有殘柱、碎石與一面褪色的旗子 */
const ruin = (id: HallId): Part[] => [box(5, 0.08, 4, [0, 0.04, 0], '#5f5648'), ...[[-2.2, -1.7, 1.5], [2.2, -1.7, 0.9], [-2.2, 1.7, 0.7], [2.2, 1.7, 1.2]].map(([x, z, h], i) => box(0.26, h, 0.26, [x, h / 2, z], '#6b4a2f', [0, i, 0.08 * (i % 2 ? 1 : -1)])), box(3.4, 0.2, 0.24, [-0.3, 0.2, -1.4], '#7a5733', [0, 0.2, 0.05]), ...Array.from({ length: 9 }, (_, i) => ico(0.18 + (i % 3) * 0.09, [Math.sin(i * 2.3) * 1.9, 0.14, Math.cos(i * 1.7) * 1.4], i % 2 ? '#7c766c' : '#8f887c')), box(0.05, 1.9, 0.05, [1.2, 0.95, 0.9], '#8a6236'), box(0.7, 0.42, 0.03, [1.55, 1.6, 0.9], ROOF[id], [0, 0.2, 0])];
function house(id: HallId, lv: number): Part[] {
  const [w, d, h] = SIZE[lv], z = d / 2, wall = ['', '#a07a4c', '#b89a6c', '#dccfae'][lv], trim = lv > 2 ? '#e8dcc0' : '#5a4028', rise = 1.1 + lv * 0.22, a = Math.atan2(rise, z), len = Math.hypot(rise, z) + 0.4, out: Part[] = [box(w, h, d, [0, h / 2, 0], wall)];
  if (lv === 1) for (let y = 0.4; y < h; y += 0.42) out.push(box(w + 0.08, 0.07, d + 0.08, [0, y, 0], '#83613a'));
  else { out.push(box(w + 0.2, 1, d + 0.2, [0, 0.5, 0], '#7f7a70')); for (let i = 0; i < 16; i++) out.push(box(0.7, 0.26, 0.06, [-w / 2 + 0.5 + (i % 8) * (w - 1) / 7, 0.28 + Math.floor(i / 8) * 0.42, z + 0.12], i % 3 ? '#8f897d' : '#6d685f')); }
  for (const x of [-1, 1]) for (const k of [-1, 1]) out.push(box(0.24, h, 0.24, [x * (w / 2), h / 2, k * z], trim));
  if (lv > 2) { out.push(box(w + 0.2, 0.18, d + 0.2, [0, 2.4, 0], '#6b4a2f')); for (const x of [-1.9, 0, 1.9]) out.push(glow(box(0.8, 0.86, 0.06, [x, 3.3, z + 0.02], '#ffdf8a')), box(0.06, 0.86, 0.09, [x, 3.3, z + 0.03], '#6b4a2f'), box(1, 0.1, 0.16, [x, 2.82, z + 0.06], '#6b4a2f')); }
  // 屋頂：屋脊沿 x 方向，兩側補上山牆
  for (const k of [-1, 1]) out.push(box(w + 0.7, 0.17, len, [0, h + rise / 2 - 0.02, k * (z / 2 + 0.12)], ROOF[id], [k * a, 0, 0]), ...[0.25, 0.6].map((t) => box(w + 0.74, 0.06, 0.12, [0, h + rise * (1 - t) + 0.12, k * z * t], '#3a2c24', [k * a, 0, 0])));
  for (let i = 0; i < 5; i++) out.push(box(w - 0.06, rise / 5 + 0.01, d * (1 - (i + 0.5) / 5), [0, h + rise * (i + 0.5) / 5, 0], wall));
  out.push(box(w + 0.8, 0.2, 0.24, [0, h + rise + 0.05, 0], '#3a2c24'));
  // 門窗與燈
  out.push(box(1.3, 2, 0.1, [0.5, 1, z + 0.04], '#2a1c14'), box(1.6, 0.18, 0.2, [0.5, 2.05, z + 0.08], trim), ...[-0.72, 0.72].map((x) => box(0.16, 2.05, 0.18, [0.5 + x, 1.02, z + 0.08], trim)), glow(box(0.9, 0.8, 0.06, [w / 2 - 1.1, 1.4, z + 0.03], '#ffd98a')), box(0.06, 0.8, 0.1, [w / 2 - 1.1, 1.4, z + 0.04], trim), box(0.9, 0.06, 0.1, [w / 2 - 1.1, 1.4, z + 0.04], trim), glow(box(0.2, 0.28, 0.2, [1.5, 2.2, z + 0.25], '#ffcf6a')), box(0.28, 0.06, 0.28, [1.5, 2.38, z + 0.25], '#33302c'));
  if (lv > 1) out.push(box(0.6, 1.5, 0.6, [w / 2 - 1, h + rise * 0.75, -z / 2], '#7f7a70'));
  if (lv > 2) for (const x of [-1, 1]) out.push(box(0.08, 2.2, 0.08, [x * (w / 2 + 0.5), 1.1, z + 0.5], '#5a4028'), box(0.06, 1, 0.62, [x * (w / 2 + 0.5), 1.7, z + 0.2], ROOF[id]), glow(ico(0.12, [x * (w / 2 + 0.5), 2.3, z + 0.5], '#ffe07a')));
  return [...out, ...props(id, lv, z)];
}
/** 祭壇：石台愈來愈完整，最後浮起一圈水晶 */
const altar = (lv: number): Part[] => [cyl(1.7, 1.9, 0.24, [0, 0.12, 0], '#6d6878', 14), ...(lv ? [cyl(1.3, 1.5, 0.22, [0, 0.34, 0], '#857f94', 12), cyl(0.36, 0.5, 0.8, [0, 0.84, 0], '#9a94a8', 8), glow(ico(0.3 + lv * 0.05, [0, 1.6, 0], '#c79bff', 1.4))] : [cyl(0.36, 0.5, 0.4, [0.2, 0.42, 0], '#857f94', 8, [0.3, 0, 0.4]), ico(0.24, [-0.7, 0.36, 0.5], '#7a6a94')]), ...Array.from({ length: 6 }, (_, i): Part[] => { const a = i * 1.047 + 0.52, x = Math.sin(a) * 1.55, z = Math.cos(a) * 1.55, tall = lv > 1 ? 2 : lv ? 1.2 : 0.3 + (i % 3) * 0.22; return [cyl(0.13, 0.17, tall, [x, 0.2 + tall / 2, z], '#8f889e', 7), ...(lv > 1 ? [glow(ico(0.12, [x, 2.35, z], lv > 2 ? '#ffd98a' : '#c79bff'))] : [])]; }).flat(), ...(lv > 2 ? Array.from({ length: 8 }, (_, i): Part => { const a = i * 0.785; return glow(ico(0.11, [Math.sin(a) * 0.95, 2.6 + (i % 2) * 0.22, Math.cos(a) * 0.95], '#e0b8ff', 1.7)); }) : [])];
const hallGeo = (id: HallId, lv: number) => geo(`hamlet:${id}:${lv}`, () => (id === 'altar' ? altar(lv) : lv ? house(id, lv) : ruin(id)), true);

const FIRE = { x: -0.6, z: 7.4 };
/** 掛著燈籠的木柱 */
const POSTS: [number, number][] = [[-3.6, -5.6], [3.6, -5.6], [-9, 6.6], [9, 6.6], [-3.6, 12.4], [3.6, 12.4]];
/** 石板路、燈籠柱、木桶與發光蘑菇 */
const streetGeo = () => geo('hamlet:street', () => {
  const out: Part[] = [], r = (i: number) => ((Math.sin(i * 91.7) * 4375.5) % 1 + 1) % 1; let n = 0;
  const road = (x0: number, z0: number, x1: number, z1: number, w: number) => { const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), k = Math.round(len / 0.95), m = Math.round(w / 0.95); for (let i = 0; i < k; i++) for (let j = 0; j < m; j++) { if (r(++n) < 0.12) continue; const u = (i + 0.5) / k * len, v = (j + 0.5) / m * w - w / 2; out.push(box(0.84 - r(n + 3) * 0.12, 0.05, 0.84 - r(n + 5) * 0.12, [x0 + Math.sin(a) * u + Math.cos(a) * v, 0.025 + r(n) * 0.012, z0 + Math.cos(a) * u - Math.sin(a) * v], ['#8d8272', '#9c907e', '#7d7364', '#a3977f'][Math.floor(r(n + 9) * 4)], [0, a + (r(n + 7) - 0.5) * 0.12, 0])); } };
  road(-13, -7.4, 13, -7.4, 2.8); road(0, -6, 0, 14.4, 2.8); road(-14, 7, 14, 7, 2.8); road(-14, 7, -14, 10.4, 1.9); road(14, 7, 14, 10.4, 1.9);
  for (const [x, z] of POSTS) out.push(cyl(0.07, 0.1, 2.5, [x, 1.25, z], '#5a4028'), box(0.7, 0.07, 0.07, [x + 0.25, 2.4, z], '#5a4028'), glow(box(0.28, 0.36, 0.28, [x + 0.52, 2.08, z], '#ffcf6a')), box(0.36, 0.07, 0.36, [x + 0.52, 2.29, z], '#33302c'));
  for (const [x, z] of [[-16, -6], [16.2, -5.4], [-16.4, 5.4], [16.4, 5.6], [-7.6, 14.6], [7.8, 14.4]]) { out.push(cyl(0.36, 0.36, 0.8, [x, 0.4, z], '#8a5f33', 10), cyl(0.38, 0.38, 0.07, [x, 0.6, z], '#4a4d50', 10)); for (let i = 0; i < 4; i++) { const a = i * 1.7 + x, q = [x + Math.sin(a) * 0.9, z + Math.cos(a) * 0.9]; out.push(cyl(0.05, 0.07, 0.3, [q[0], 0.15, q[1]], '#d8d0bc', 6), glow(ico(0.17, [q[0], 0.36, q[1]], '#7fe0d0', 0.6))); } }
  return out;
}, true);
/** 村民散步的路線，前後兩點之間沒有障礙 */
const RING: [number, number][] = [[-6.4, -6.8], [6.4, -6.8], [8.4, 2], [7.4, 11.6], [-7.4, 11.6], [-8.4, 2]];
const TALK = ['聽說下面還有更深的地方', '這裡總算有燈了', '今天的蘑菇湯不錯', '你從上面來的嗎？', '多虧有你', '小心第 18 層', '敲打聲真讓人安心', '晚一點去旅店坐坐'];
interface Walker { a: Actor; i: number; dir: number; rest: number; talk: THREE.Object3D | null; hush: number }

/** 第 15 層的微光小村，以及第 4～14 層受困的店主 */
export class HamletRun implements Extra {
  private g: Game; private on = false; private objs = new Map<HallId, THREE.Object3D[]>(); private folk: { a: Actor; x: number; z: number }[] = []; private walkers: Walker[] = []; private guest: { id: HallId; x: number; z: number; a: Actor } | null = null;
  constructor(g: Game) { this.g = g; }
  load() {
    for (const q of [...this.folk, ...this.walkers]) q.a.dispose(); this.guest?.a.dispose();
    this.on = H.inHamlet(this.g.s); this.objs.clear(); this.folk = []; this.walkers = []; this.guest = null;
    if (this.on) this.fill(); else if (this.g.p.zone === 'maze') this.strand();
  }
  private person(kind: string, name: string, color: string, x: number, z: number) {
    const a = new Actor(kind as 'crew0'), tag = nameTag(name, color); tag.position.y = 2.5; a.root.position.set(x, 0, z); a.root.add(tag); this.g.view.world.add(a.root); return a;
  }
  private fill() {
    const g = this.g, s = g.s, fire = mesh(buildGeo('campfire'), CRAFT); fire.position.set(FIRE.x, 0, FIRE.z); g.view.world.add(fire, mesh(streetGeo(), CRAFT));
    for (const id of H.HALL_IDS) this.draw(id);
    this.folk.push({ a: this.person('giver', H.ELDER.name, '#ffe07a', H.ELDER.x, H.ELDER.z), x: H.ELDER.x, z: H.ELDER.z });
    for (const id of H.HALL_IDS) if (H.hasKeeper(s, id)) this.welcome(id);
    this.crowd();
  }
  private welcome(id: HallId) { const d = H.HALLS[id], x = d.x + (id === 'altar' ? 2.6 : 2.4), z = d.z + (id === 'altar' ? 0.8 : front(H.hallLv(this.g.s, id)) + 1.2); this.folk.push({ a: this.person(FOLK[id], d.keeper, d.color, x, z), x, z }); }
  /** 規模愈大，街上的人愈多 */
  private crowd() {
    const want = Math.min(8, Math.ceil(H.hamletRank(this.g.s) / 2));
    while (this.walkers.length < want) { const i = this.walkers.length, a = new Actor(`crew${(i * 3 + 3) % 10}` as 'crew0', true), at = RING[i % RING.length]; a.root.position.set(at[0], 0, at[1]); this.g.view.world.add(a.root); this.walkers.push({ a, i: i % RING.length, dir: i % 2 ? -1 : 1, rest: i * 1.3, talk: null, hush: 3 + i * 4 }); }
  }
  private draw(id: HallId) {
    const g = this.g, d = H.HALLS[id], lv = H.hallLv(g.s, id); for (const o of this.objs.get(id) ?? []) o.removeFromParent();
    const o = mesh(hallGeo(id, lv), CRAFT), tag = nameTag(`${d.icon} ${d.name}${lv ? ` ${'★'.repeat(lv)}` : '（待建）'}`, d.color);
    o.position.set(d.x, 0, d.z); tag.position.set(d.x, id === 'altar' ? 3.4 : lv ? SIZE[lv][2] + 2.5 : 2.6, d.z + (id === 'altar' ? 0 : 1)); g.view.world.add(o, tag); this.objs.set(id, [o, tag]);
  }
  /** 受困的店主：站在離樓梯最遠的火把旁 */
  private strand() {
    const g = this.g, id = H.guestAt(g.s, g.zone.seed, g.zone.gone), at = id && H.guestSpot(g.world); if (!id || !at) return;
    const a = this.person(FOLK[id], H.HALLS[id].keeper, '#e6b0ff', at.x, at.z); a.root.rotation.y = at.rot; this.guest = { id, ...at, a }; g.ui.toast('這一層有人在求救！位置是小地圖上的紫點', 'good');
  }
  get colliders(): Collider[] {
    if (this.guest) return [{ x: this.guest.x, z: this.guest.z, r: 0.5, tall: false }]; if (!this.on) return [];
    return [{ ...FIRE, r: 0.8, tall: false }, ...POSTS.map(([x, z]) => ({ x, z, r: 0.2, tall: false })), ...this.folk.map((f) => ({ x: f.x, z: f.z, r: 0.5, tall: false })), ...H.HALL_IDS.flatMap((id): Collider[] => { const d = H.HALLS[id], lv = H.hallLv(this.g.s, id); return id === 'altar' ? [{ x: d.x, z: d.z, r: 1.8, tall: false }] : lv ? [{ x: d.x, z: d.z, w: SIZE[lv][0] + 0.2, d: SIZE[lv][1] + 0.2, tall: true }] : []; })];
  }
  get marks(): Mark[] {
    if (this.guest) return [{ x: this.guest.x, z: this.guest.z, name: '求救', color: '#d08aff' }];
    return this.on ? [...H.HALL_IDS.map((id) => ({ x: H.HALLS[id].x, z: H.HALLS[id].z, name: H.HALLS[id].icon, color: H.HALLS[id].color })), { x: H.ELDER.x, z: H.ELDER.z, name: '🏮', color: '#ffe07a' }] : [];
  }
  get spots(): Spot[] {
    const v = this.guest; if (v) return [{ x: v.x, z: v.z, r: 1.7, hint: `E 救援${H.HALLS[v.id].keeper}`, use: () => this.rescue() }]; if (!this.on) return [];
    return [{ x: H.ELDER.x, z: H.ELDER.z, r: 1.7, hint: `E 與${H.ELDER.name}交談`, use: () => this.elder() }, ...H.HALL_IDS.map((id) => { const d = H.HALLS[id], lv = H.hallLv(this.g.s, id); return { x: d.x, z: d.z + (id === 'altar' ? 0 : lv ? front(lv) + 0.6 : 0), r: id === 'altar' ? 2.9 : lv ? 1.9 : 3, hint: `E ${lv ? '使用' : '重建'}${d.name}`, use: () => this.open(id) }; })];
  }
  update(dt: number) {
    const p = this.g.p;
    if (this.guest) this.guest.a.update(dt, 0);
    for (const f of this.folk) { if (Math.hypot(p.x - f.x, p.z - f.z) < 6) f.a.root.rotation.y = Math.atan2(p.x - f.x, p.z - f.z); f.a.update(dt, 0); }
    for (const w of this.walkers) {
      const o = w.a.root.position, near = Math.hypot(p.x - o.x, p.z - o.z); w.hush -= dt;
      if (w.talk && w.hush < 0) { w.talk.removeFromParent(); w.talk = null; w.hush = 14 + Math.random() * 14; }
      else if (!w.talk && w.hush < 0 && near < 7) { w.talk = nameTag(TALK[Math.floor(Math.random() * TALK.length)], '#fffdf2'); w.talk.position.y = 2.4; w.a.root.add(w.talk); w.hush = 3; }
      if ((w.rest -= dt) > 0 || near < 1.1) { w.a.update(dt, 0); continue; }
      const to = RING[(w.i + w.dir + RING.length) % RING.length], dx = to[0] - o.x, dz = to[1] - o.z, d = Math.hypot(dx, dz);
      if (d < 0.2) { w.i = (w.i + w.dir + RING.length) % RING.length; if (Math.random() < 0.45) w.rest = 2 + Math.random() * 6; if (Math.random() < 0.2) w.dir *= -1; w.a.update(dt, 0); continue; }
      const v = Math.min(d, 1.5 * dt); o.x += dx / d * v; o.z += dz / d * v; w.a.root.rotation.y = Math.atan2(dx, dz); w.a.update(dt, 1.5);
    }
  }
  // ---------- 對話與設施 ----------
  private rescue() {
    const g = this.g, v = this.guest!, d = H.HALLS[v.id];
    if (g.enemies.some((e) => Math.hypot(e.x - v.x, e.z - v.z) < H.GUEST.near)) { sfx.error(); return g.ui.toast('附近還有敵人，先清乾淨再救人', 'bad'); }
    g.ui.dialog(`<div class="card meet elder"><small class="tagline">受困的旅人</small><h2><em>${d.icon}</em> ${d.keeper}</h2><p>「我是跟著商隊下來的，隊伍散了……我聽說更下面有一個點著燈的地方。」</p><div class="etask"><strong>需要</strong>${need(g.s, H.GUEST.cost)}</div><div class="etask gift"><strong>救下後</strong><span>前往第 15 層的${H.HAMLET_NAME}，擔任${d.name}的店主；${d.name}可以擴建到第 3 級</span></div><div class="row"><button data-ask="no">先等等</button><button class="main" data-ask="go" ${canPay(g.s, H.GUEST.cost) ? '' : 'disabled'}>包紮並分水</button></div></div>`, {
      go: () => { const err = H.saveGuest(g.s, v.id, g.zone.gone); if (err) return this.bad(err); v.a.dispose(); this.guest = null; g.ui.closeMap(); g.rebuild(); sfx.quest(); g.ui.toast(`${d.keeper}脫困了！${H.isHamlet(g.s, 15) && g.s.maze.best >= 15 ? '在微光小村等你' : '會先到第 15 層等你'}`, 'good'); g.ui.save(); },
    });
  }
  private bad(msg: string) { sfx.error(); this.g.ui.toast(msg, 'bad'); }
  private done(msg: string) { sfx.craft(); this.g.ui.toast(msg, 'good'); this.g.ui.dirty(); this.g.ui.save(); }
  /** 顯示面板；重畫時保留捲動位置 */
  private show(html: string, acts: Record<string, () => void>) { const top = document.querySelector('#modal .scroll')?.scrollTop ?? 0; this.g.ui.dialog(html, acts); const el = document.querySelector('#modal .scroll'); if (el) el.scrollTop = top; }
  private elder() {
    const s = this.g.s, rank = H.hamletRank(s), miss = H.HALL_IDS.filter((id) => !H.hasKeeper(s, id));
    sfx.pick(); this.show(`<div class="card meet elder hamlet"><small class="tagline">無盡地下迷宮・第 15 層</small><h2><em>🏮</em> ${H.ELDER.name}</h2><p>「${rank ? rank >= 18 ? '點了這麼多燈，在上面都看得見了吧。' : '每多蓋一間，就有人敢多留一天。' : '怪物不靠近這裡的光。只剩我一個人守著，你願意幫忙重建嗎？'}」</p><div class="scroll">${H.HALL_IDS.map((id) => { const d = H.HALLS[id], lv = H.hallLv(s, id); return `<div class="hrow"><b>${d.icon}</b><span><strong>${d.name}</strong><small>${lv ? d.text[lv - 1] : `待建：${d.text[0]}`}</small></span><i>${lv ? '★'.repeat(lv) : '—'}</i></div>`; }).join('')}<p class="lead">${miss.length ? `還沒找到的店主：${miss.map((id) => H.HALLS[id].keeper).join('、')}。他們可能困在第 ${H.GUEST.from}～${H.GUEST.to} 層，救回來後那棟設施才能擴建到第 3 級。` : '六位店主都到齊了。'}從世界地圖可以直接回到這一層。</p></div><div class="row"><button class="main" data-ask="no">我去看看</button></div></div>`, {});
  }
  private open(id: HallId) { sfx.pick(); this.render(id); }
  private render(id: HallId) {
    const g = this.g, s = g.s, d = H.HALLS[id], lv = H.hallLv(s, id), acts: Record<string, () => void> = {}, again = () => this.render(id);
    const cost = H.nextCost(s, id), lock = H.hallLock(s, id), key = H.hallKey(id); let grow = '';
    if (cost) {
      const put = putOf(s, key);
      grow = `<h3>${lv ? `擴建到 ${lv + 1} 級` : '重建'}：${d.text[lv]}</h3>${lock ? `<p class="lead no">${lock}</p>` : `<div class="hneed">${Object.entries(cost).map(([k, n]) => { const got = put[k] ?? 0, have = stock(s, k), left = n! - got; acts[`put-${k}`] = () => this.build(id, k); return `<button data-ask="put-${k}" class="${left ? have ? 'has' : 'lack' : 'full'}" ${left && have ? '' : 'disabled'}><b>${item(k).icon}</b><span>${item(k).name}<small>${got}/${n}${left ? `・身上 ${have}` : '・已放滿'}</small></span></button>`; }).join('')}</div><div class="row"><button class="main" data-ask="all">全部放入</button></div>`}`;
      acts.all = () => this.build(id);
    } else grow = '<p class="lead ok">已經是最高級</p>';
    this.show(`<div class="card meet elder hamlet"><small class="tagline">${H.HAMLET_NAME}・${H.hasKeeper(s, id) ? d.keeper : '守村人代管'}</small><h2><em>${d.icon}</em> ${d.name} ${'★'.repeat(lv)}</h2><div class="purse">身上的金幣 🪙 <b>${stock(s, 'token')}</b></div><div class="scroll">${lv ? this.service(id, acts, again) : '<p class="lead">這裡只剩地基，補齊材料就能重建。材料可以分次放入。</p>'}${grow}</div><div class="row"><button data-ask="no">離開</button></div></div>`, acts);
  }
  private build(id: HallId, only?: string) {
    const g = this.g, r = H.buildHall(g.s, id, only); if (typeof r === 'string') return this.bad(r);
    if (!r.up) { sfx.chop(); g.ui.dirty(); g.ui.save(); return this.render(id); }
    const d = H.HALLS[id], lv = H.hallLv(g.s, id); this.draw(id); this.crowd();
    if (H.hasKeeper(g.s, id)) { for (const f of this.folk) f.a.dispose(); this.folk = [{ a: this.person('giver', H.ELDER.name, '#ffe07a', H.ELDER.x, H.ELDER.z), x: H.ELDER.x, z: H.ELDER.z }]; for (const k of H.HALL_IDS) if (H.hasKeeper(g.s, k)) this.welcome(k); }
    if (id !== 'altar' && Math.abs(g.p.x - d.x) < SIZE[lv][0] / 2 + 0.6 && Math.abs(g.p.z - d.z) < front(lv) + 0.6) { g.p.x = d.x; g.p.z = d.z + front(lv) + 1; }
    g.rebuild(); sfx.fanfare(); g.powers.wave(d.color, 5, d.x, d.z); g.ui.dirty(); g.ui.save(); g.ui.closeMap(); g.ui.toast(lv === 1 ? `${d.name}重建完成！${d.text[0]}` : `${d.name}擴建到 ${lv} 級：${d.text[lv - 1]}`, 'good');
  }
  private service(id: HallId, acts: Record<string, () => void>, again: () => void): string {
    const g = this.g, s = g.s, lv = H.hallLv(s, id), run = (f: () => string | null, ok: string, back = true) => () => { const err = f(); if (err) return this.bad(err); this.done(ok); if (back) again(); else g.ui.closeMap(); };
    const row = (icon: string, name: string, sub: string, key: string, label: string, ok: boolean) => `<div class="hrow"><b>${icon}</b><span><strong>${name}</strong><small>${sub}</small></span><button data-ask="${key}" ${ok ? '' : 'disabled'}>${label}</button></div>`;
    const price = (n: number) => `<em class="${stock(s, 'token') < n ? 'no' : ''}">🪙 ${n}</em>`;
    if (id === 'store') { const box = s.maze.town!.box!; acts.box = () => { g.ui.closeMap(); g.ui.openPanel({ title: `小村倉庫`, slots: box, x: g.p.x, z: g.p.z }); sfx.open(); }; return `<h3>保管</h3>${row('📦', '打開倉庫', `已使用 ${box.filter(Boolean).length}/${box.length} 格。裡面的材料在村裡可以直接使用`, 'box', '打開', true)}`; }
    if (id === 'smith') {
      const gear: [Slot, string][] = [...s.equip.map((x) => [x, '穿戴中'] as [Slot, string]), ...s.inv.map((x) => [x, '背包'] as [Slot, string])], fix = gear.filter(([x]) => H.fixPrice(s, x)), up = gear.filter(([x]) => x && !/^(背包|已達)/.test(H.honeLock(s, x) ?? '') && H.honeLock(s, x) !== '這件物品不能強化');
      return `<h3>修理</h3>${fix.map(([x, at], i) => { const n = H.fixPrice(s, x); acts[`fix-${i}`] = run(() => H.fixGear(s, x), `${item(x!.id).name}修好了`); return row(item(x!.id).icon, gearName(x!), `${at}・${price(n)}`, `fix-${i}`, '修理', stock(s, 'token') >= n); }).join('') || '<p class="lead">沒有需要修理的裝備。</p>'}<h3>強化（不會失敗）</h3>${up.map(([x, at], i) => { const why = H.honeLock(s, x), c = H.honeCost(s, x!); acts[`up-${i}`] = run(() => H.hone(s, x), '強化成功'); return row(item(x!.id).icon, gearName(x!), `${at}・${why ?? need(s, c)}`, `up-${i}`, '強化', !why && canPay(s, c)); }).join('') || '<p class="lead">沒有可以強化的裝備。</p>'}`;
    }
    if (id === 'inn') { acts.rest = run(() => H.restInn(s), lv > 2 ? '睡得很好！第 16～21 層傷害 +12%、受到的傷害 −6%' : '休息了一小時，精神飽滿', false); return `<h3>休息</h3>${row('🛏️', '休息 1 小時', `${H.HALLS.inn.text[lv - 1]}・${price(H.INN.price)}`, 'rest', '休息', stock(s, 'token') >= H.INN.price)}`; }
    if (id === 'shop') return `<h3>今天的貨</h3>${H.GOODS.map((x, i) => { const left = H.goodsLeft(s, i); if (lv < x[4]) return ''; acts[`buy-${i}`] = run(() => H.buyGoods(s, i), `買了${item(x[0]).name} ×${x[1]}`); return row(item(x[0]).icon, `${item(x[0]).name} ×${x[1]}`, `${price(x[2])}・${left ? `剩 ${left} 份` : '今天賣完了'}`, `buy-${i}`, '購買', left > 0 && stock(s, 'token') >= x[2]); }).join('')}`;
    if (id === 'altar') {
      const left = H.prayLeft(s), own = Object.keys(s.maze.run?.boons ?? {}) as BoonId[], ask = (drop: BoonId | null) => () => { const err = H.pray(s, drop); if (err) return this.bad(err); sfx.magic(); g.powers.wave('#c79bff', 4, H.HALLS.altar.x, H.HALLS.altar.z); g.ui.closeMap(); g.ui.dirty(); g.ui.save(); };
      if (lv > 1) acts.more = ask(null); for (const k of own) acts[`swap-${k}`] = ask(k);
      return `<h3>這一趟還能祈願 ${left} 次</h3>${lv > 1 ? row('✨', '多得一個祝福', `三選一・${price(H.prayCost(s, 'more'))}`, 'more', '祈願', left > 0 && stock(s, 'token') >= H.prayCost(s, 'more')) : ''}${own.map((k) => row(BOONS[k].icon, `換掉「${BOONS[k].name}」`, `${boonText(k, boonRank(s, k))}・${price(H.prayCost(s, 'swap'))}`, `swap-${k}`, '更換', left > 0 && stock(s, 'token') >= H.prayCost(s, 'swap') && !(k === 'phoenix' && s.maze.run!.used))).join('') || '<p class="lead">身上還沒有祝福。走樓梯抵達傳送門樓層就會得到。</p>'}`;
    }
    const t = H.townOf(s); return `<h3>起始道具（從第 1 層或小村出發時領取，每天一次）</h3>${H.KIT_IDS.map((k) => { acts[`kit-${k}`] = run(() => H.pickKit(s, k), `下次出發帶「${H.KITS[k].name}」`); return row(H.KITS[k].icon, H.KITS[k].name, H.kitItems(k, lv).map(([i, n]) => `${item(i).name} ×${n}`).join('、'), `kit-${k}`, t.kit === k ? '已選' : '選擇', t.kit !== k); }).join('')}${t.kitDay === H.dayNo(s) ? '<p class="lead">今天已經領過，明天再出發就有。</p>' : ''}`;
  }
  /** 出發時領取起始道具 */
  depart() { const got = H.startKit(this.g.s); if (!got) return; for (const [id, n] of got) this.g.give(id as ItemId, n); this.g.ui.toast(`探險公所的${H.KITS[this.g.s.maze.town!.kit!].name}：${got.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}`, 'good'); }
}
const need = (s: SaveData, c: Record<string, number>) => `<span>${Object.entries(c).map(([k, n]) => `<em class="${stock(s, k) < n ? 'no' : ''}">${item(k).icon} ${item(k).name} ${stock(s, k)}/${n}</em>`).join('　')}</span>`;

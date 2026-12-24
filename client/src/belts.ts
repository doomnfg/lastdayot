import * as THREE from 'three';
import { BELT_FOE, BELT_SPEED, beltAt, HALLS, inPress, PRESS } from '../../shared/hall.ts';
import type { World } from '../../shared/worldgen.ts';
import { beltGeo, beltRowGeo, goodsGeo, mesh, pressGeo, ramGeo } from './models.ts';

const UP = 1.45, GAP = 1.9;
/** 節慶會場的輸送帶與壓床：把站在上面的人推向盡頭 */
export class Belts {
  private rows: { o: THREE.Object3D; x: number; from: number; len: number; dir: number }[] = [];
  private rams: THREE.Object3D[] = [];
  private t = 0;
  private w: World;
  constructor(root: THREE.Object3D, w: World) {
    this.w = w;
    const goods = HALLS[w.fest!].goods;
    w.belts!.forEach((b, k) => {
      const base = mesh(beltGeo(b.w, b.d)), end = b.x + b.dir * (b.w / 2 - PRESS.w / 2), press = mesh(pressGeo(b.d)), ram = mesh(ramGeo(b.d));
      base.position.set(b.x, 0, b.z); press.position.set(end, 0, b.z); ram.position.set(end, UP, b.z); root.add(base, press, ram); this.rams.push(ram);
      const n = Math.floor(b.w / GAP), len = n * GAP;
      for (let i = 0; i < n; i++) {
        const o = new THREE.Group(), row = mesh(beltRowGeo(b.d)); row.rotation.y = b.dir > 0 ? 0 : Math.PI; o.add(row);
        if (i % 3 === k % 3) { const g = mesh(goodsGeo(goods[(i + k) % goods.length])); g.position.set(0, 0.09, i % 2 ? 1.1 : -1.1); g.rotation.y = i; o.add(g); }
        o.position.z = b.z; root.add(o); this.rows.push({ o, x: i * GAP, from: b.x - b.dir * len / 2, len, dir: b.dir });
      }
    });
  }
  /** move：推動一段距離後的位置；回傳 true 表示玩家被壓到 */
  update(dt: number, p: { x: number; z: number }, foes: { x: number; z: number; mode: string }[], move: (o: { x: number; z: number }, dx: number) => void): boolean {
    const was = Math.floor(this.t / PRESS.every); this.t += dt;
    for (const r of this.rows) { r.x = (r.x + BELT_SPEED * dt) % r.len; r.o.position.x = r.from + r.dir * r.x; }
    const f = (this.t % PRESS.every) / PRESS.every, y = f > 0.85 ? UP * (1 - (f - 0.85) / 0.15) : f < 0.3 ? UP * f / 0.3 : UP;
    for (const r of this.rams) r.position.y = 0.1 + y;
    const on = beltAt(this.w.belts, p.x, p.z);
    if (on) move(p, on.dir * BELT_SPEED * dt);
    for (const e of foes) { const b = e.mode === 'idle' ? undefined : beltAt(this.w.belts, e.x, e.z); if (b) move(e, b.dir * BELT_FOE * dt); }
    return !!on && Math.floor(this.t / PRESS.every) > was && inPress(on, p.x);
  }
}

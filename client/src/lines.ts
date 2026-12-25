import * as THREE from 'three';
import { DIRS } from '../../shared/line.ts';
import type { Parcel } from '../../shared/line.ts';
import type { SaveData } from '../../shared/save.ts';
import { sfx } from './audio.ts';
import { chevronGeo, mesh } from './models.ts';
import { crate } from './showfx.ts';

const SPEED = 2.2, MAX = 24;
interface Moving { o: THREE.Object3D; pts: [number, number][]; at: number }
/** 輸送帶的動畫：轉動的箭頭與正在運送的物品；數量由 shared/line.ts 計算 */
export class Lines {
  private rows = new Map<number, THREE.Object3D>(); private list: Moving[] = []; private t = 0; private hum = 0; private root: THREE.Object3D;
  constructor(root: THREE.Object3D) { this.root = root; }
  send(p: Parcel) {
    if (this.list.length >= MAX) return;
    const pts: [number, number][] = [p.route.from, ...p.route.path, p.to].map((b) => [b.x * 2 + 1, b.z * 2 + 1]), o = crate(p.id);
    this.root.add(o); this.list.push({ o, pts, at: 0.35 });
  }
  update(s: SaveData, dt: number, x: number, z: number) {
    this.t += dt; const f = (this.t * 0.55) % 1, seen = new Set<number>(); let near = 99;
    for (const b of s.builds) if (b.t === 'belt') {
      let o = this.rows.get(b.id); seen.add(b.id);
      if (!o) { o = mesh(chevronGeo()); this.rows.set(b.id, o); this.root.add(o); }
      const [dx, dz] = DIRS[b.rot ?? 0], cx = b.x * 2 + 1, cz = b.z * 2 + 1; near = Math.min(near, Math.hypot(cx - x, cz - z));
      o.position.set(cx + dx * (f - 0.5), 0, cz + dz * (f - 0.5)); o.rotation.y = -(b.rot ?? 0) * Math.PI / 2;
    }
    for (const [id, o] of this.rows) if (!seen.has(id)) { o.removeFromParent(); this.rows.delete(id); }
    for (const m of [...this.list]) {
      m.at += SPEED * dt / 2; const i = Math.floor(m.at), u = m.at - i;
      if (i >= m.pts.length - 1 || m.at > m.pts.length - 1.35) { m.o.removeFromParent(); this.list.splice(this.list.indexOf(m), 1); continue; }
      const [a, b] = [m.pts[i], m.pts[i + 1]]; m.o.position.set(a[0] + (b[0] - a[0]) * u, 0.2, a[1] + (b[1] - a[1]) * u);
    }
    if (this.list.length && near < 7 && (this.hum -= dt) <= 0) { this.hum = 0.6; sfx.belt(); }
  }
}

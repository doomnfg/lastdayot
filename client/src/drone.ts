import { gardensOf } from '../../shared/robot.ts';
import type { Building, SaveData } from '../../shared/save.ts';
import type * as THREE from 'three';
import { droneGeo, mesh } from './models.ts';

/** 農作機器人的飛行機體，純表現；實際播種收成由 shared/robot.ts 計算 */
export class Drones {
  private list = new Map<number, { o: THREE.Mesh; x: number; z: number; i: number; wait: number }>();
  private parent: THREE.Object3D;
  private t = 0;
  constructor(parent: THREE.Object3D) { this.parent = parent; }
  update(s: SaveData, dt: number) {
    this.t += dt;
    const robots = s.builds.filter((b) => b.t === 'robot');
    for (const [id, d] of this.list) if (!robots.some((b) => b.id === id)) { d.o.removeFromParent(); this.list.delete(id); }
    for (const b of robots) this.fly(s, b, dt);
  }
  private fly(s: SaveData, b: Building, dt: number) {
    const hx = b.x * 2 + 1, hz = b.z * 2 + 1;
    let d = this.list.get(b.id);
    if (!d) { d = { o: mesh(droneGeo()), x: hx, z: hz, i: 0, wait: 1 }; this.list.set(b.id, d); this.parent.add(d.o); }
    // 依序巡視菜圃，最後回到充電座
    const stops = [...gardensOf(s, b).filter((g) => g.job).map((g) => [g.x * 2 + 1, g.z * 2 + 1]), [hx, hz]];
    const [tx, tz] = stops[d.i % stops.length], dx = tx - d.x, dz = tz - d.z, l = Math.hypot(dx, dz);
    if (l > 0.1) { const k = Math.min(1, 1.8 * dt / l); d.x += dx * k; d.z += dz * k; d.o.rotation.y = Math.atan2(dx, dz); }
    else if ((d.wait -= dt) <= 0) { d.wait = 2.2; d.i++; }
    d.o.position.set(d.x, 2.1 + Math.sin(this.t * 3 + b.id) * 0.08, d.z);
  }
}

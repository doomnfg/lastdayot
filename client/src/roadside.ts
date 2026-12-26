import * as THREE from 'three';
import { paint, SLIDE } from './art.ts';
import type { Game } from './game.ts';
import { cyl, geo, ico, nodeGeo, poleGeo, sleeperGeo } from './models.ts';

/** 景物每隔多長重複一次 */
const LEN = 64;
const pebble = () => geo('rdpebble', () => [ico(0.13, [0, 0.05, 0], '#8b8378', 0.7), ico(0.08, [0.2, 0.03, 0.09], '#6f685f', 0.7)]);
const tuft = () => geo('rdtuft', () => [0, 1, 2, 3, 4].map((i) => cyl(0.005, 0.035, 0.42, [Math.sin(i * 1.3) * 0.11, 0.2, Math.cos(i * 1.3) * 0.11], i % 2 ? '#7d8a45' : '#66763a', 4, [Math.cos(i * 1.3) * 0.35, 0, -Math.sin(i * 1.3) * 0.35])));

/** 列車兩旁往後退的地面與景物：地面紋理、碎石、草叢、枕木與電線桿都用同一個位移，才不會互相滑動 */
export class Roadside {
  private at = 0; private root = new THREE.Group();
  constructor(g: Game) {
    const mat = paint(new THREE.MeshLambertMaterial({ vertexColors: true }), 'drift'), R = Math.random;
    g.view.own(mat); g.view.evenGround();
    const add = (o: THREE.BufferGeometry, n: number, put: (i: number) => [x: number, z: number, size: number, turn?: number], shadow = false) => {
      const m = new THREE.InstancedMesh(o, mat, n * 3), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < n; i++) {
        const [x, z, s, turn] = put(i); q.setFromAxisAngle(up, turn ?? R() * 6.28);
        for (let k = -1; k < 2; k++) m.setMatrixAt(i * 3 + k + 1, M.compose(new THREE.Vector3(x + k * LEN, 0, z), q, new THREE.Vector3(s, s, s)));
      }
      m.castShadow = shadow; m.receiveShadow = true; this.root.add(m); g.view.own(m);
    };
    const side = (i: number, lo: number, hi: number) => (i % 2 ? 1 : -1) * (lo + R() * (hi - lo)), x = () => R() * LEN;
    add(sleeperGeo(), 32, (i) => [i * 2, 0, 1, 0]);
    add(poleGeo(), 4, (i) => [i * 16, -6.2, 1, 0], true);
    add(pebble(), 110, (i) => [x(), side(i, 3.2, 5), 0.7 + R() * 0.8]); // 鐵道旁的碎石最密，速度感主要靠這一圈
    add(pebble(), 120, (i) => [x(), side(i, 5, 26), 0.8 + R() * 1.6]);
    add(tuft(), 90, (i) => [x(), side(i, 5, 26), 0.8 + R() * 0.9]);
    add(nodeGeo('bush'), 14, (i) => [x(), side(i, 17, 32), 0.7 + R() * 0.5], true);
    add(nodeGeo('rock'), 8, (i) => [x(), side(i, 18, 32), 0.7 + R() * 0.5], true);
    g.view.world.add(this.root); SLIDE.value = 0;
  }
  /** 往前開了多少公尺 */
  move(n: number) { this.at += n; SLIDE.value = this.at; this.root.position.x = -(this.at % LEN); }
}

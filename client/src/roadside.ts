import * as THREE from 'three';
import { paint, SLIDE } from './art.ts';
import type { RouteId } from '../../shared/modes.ts';
import type { Game } from './game.ts';
import { box, cyl, geo, ico, nodeGeo, poleGeo, sleeperGeo } from './models.ts';

/** 景物每隔多長重複一次 */
const LEN = 64;
const pebble = () => geo('rdpebble', () => [ico(0.13, [0, 0.05, 0], '#8b8378', 0.7), ico(0.08, [0.2, 0.03, 0.09], '#6f685f', 0.7)]);
const tuft = () => geo('rdtuft', () => [0, 1, 2, 3, 4].map((i) => cyl(0.005, 0.035, 0.42, [Math.sin(i * 1.3) * 0.11, 0.2, Math.cos(i * 1.3) * 0.11], i % 2 ? '#7d8a45' : '#66763a', 4, [Math.cos(i * 1.3) * 0.35, 0, -Math.sin(i * 1.3) * 0.35])));

const pine = () => geo('rdpine', () => [cyl(0.13, 0.18, 0.9, [0, 0.45, 0], '#4a3624', 6), ...[0, 1, 2].flatMap((i) => [cyl(0.06, 1.15 - i * 0.28, 1.25, [0, 1.3 + i * 0.75, 0], i % 2 ? '#4f7468' : '#456a5e', 8), cyl(0.04, 0.85 - i * 0.22, 0.55, [0, 1.72 + i * 0.75, 0], '#d4e8ff', 8)])]);
const drift = () => geo('rddrift', () => [cyl(0.7, 1.7, 0.24, [0, 0.1, 0], '#c4def8', 11), cyl(0.3, 0.9, 0.2, [0.2, 0.3, 0], '#d4e8ff', 9), cyl(0.3, 1, 0.2, [1.4, 0.08, 0.5], '#cbe3fb', 9)]);
/** 廢城的樓房；k 為樣式 */
const tower = (k: number) => geo(`rdtower${k}`, () => { const h = [6.5, 9, 4.6][k], c = ['#6d6a66', '#7a6458', '#5c6670'][k]; return [box(5.4, h, 4.4, [0, h / 2, 0], c), box(5.7, 0.3, 4.7, [0, h, 0], '#3a3a3c'), ...Array.from({ length: Math.floor(h / 1.6) * 3 }, (_, i) => { const x = -1.7 + (i % 3) * 1.7, y = 1.3 + Math.floor(i / 3) * 1.6, on = (i * 7 + k * 3) % 5 === 0; return [-1, 1].map((s) => box(0.9, 0.85, 0.06, [x, y, s * 2.22], on ? '#ffd98a' : '#1f262c')); }).flat(), box(2, 1.1, 2.4, [k - 1, h + 0.4, 0.3], '#4a4a4c', [0, 0, 0.18]), ico(0.8, [2.9, 0.2, 2.2], '#7a746a', 0.6)]; });
const wreck = () => geo('rdwreck', () => [box(2.3, 0.55, 1.1, [0, 0.45, 0], '#8a4a34'), box(1.2, 0.5, 1, [-0.1, 0.95, 0], '#5a3428'), ...[-0.75, 0.75].flatMap((x) => [-0.55, 0.55].map((z) => cyl(0.26, 0.26, 0.16, [x, 0.26, z], '#1c1c1e', 9, [Math.PI / 2, 0, 0])))]);
/** 隧道：岩壁、支撐架與燈 */
const crag = () => geo('rdcrag', () => [ico(3, [0, 1.6, 0], '#4a443e', 1.1), ico(2.3, [2.2, 1, 0.5], '#5a534b', 0.9), ico(1.6, [-1.8, 3.4, 0.2], '#3f3a35', 0.9)]);
const arch = () => geo('rdarch', () => [box(0.5, 5.4, 0.5, [0, 2.7, -7.2], '#6d4b28'), box(0.4, 1.1, 0.5, [0, 0.55, 7.2], '#6d4b28'), box(0.55, 0.5, 5, [0, 5.3, -5], '#7d5a33', [0.12, 0, 0]), box(0.24, 0.34, 0.24, [0, 4.6, -6.7], '#ffcf6a')]);

/** 列車兩旁往後退的地面與景物：地面紋理、碎石、草叢、枕木與電線桿都用同一個位移，才不會互相滑動 */
export class Roadside {
  private at = 0; private root = new THREE.Group();
  /** 換下一段路時收掉舊的景物 */
  remove() { this.root.removeFromParent(); }
  constructor(g: Game, route?: RouteId) {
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
    if (route !== 'tunnel') add(poleGeo(), 4, (i) => [i * 16, -6.2, 1, 0], true);
    add(pebble(), 110, (i) => [x(), side(i, 3.2, 5), 0.7 + R() * 0.8]); // 鐵道旁的碎石最密，速度感主要靠這一圈
    add(pebble(), 120, (i) => [x(), side(i, 5, 26), 0.8 + R() * 1.6]);
    if (!route) add(tuft(), 90, (i) => [x(), side(i, 5, 26), 0.8 + R() * 0.9]);
    if (!route) add(nodeGeo('bush'), 14, (i) => [x(), side(i, 17, 32), 0.7 + R() * 0.5], true);
    add(nodeGeo('rock'), 8, (i) => [x(), side(i, 18, 32), 0.7 + R() * 0.5], true);
    if (route === 'snow') { add(drift(), 40, (i) => [x(), side(i, 5, 30), 0.6 + R() * 0.9], false); add(pine(), 34, (i) => [x(), side(i, 9.5, 26), 0.8 + R() * 0.6], true); }
    if (route === 'city') { for (const k of [0, 1, 2]) add(tower(k), 4, (i) => [k * 7 + i * 16 + R() * 2, i % 2 ? -15 : -14, 1, 0], true); add(tower(2), 3, (i) => [i * 21 + 5, 16, 0.55, 0], true); add(wreck(), 9, (i) => [x(), side(i, 7, 15), 0.95], true); }
    if (route === 'tunnel') { add(crag(), 22, (i) => [i * 2.9, -12.5 - R() * 1.2, 1 + R() * 0.3], true); add(crag(), 20, (i) => [i * 3.2, 11 + R() * 1.2, 0.5 + R() * 0.15], true); add(arch(), 8, (i) => [i * 8, 0, 1, 0], true); }
    g.view.world.add(this.root); SLIDE.value = 0;
  }
  /** 往前開了多少公尺 */
  move(n: number) { this.at += n; SLIDE.value = this.at; this.root.position.x = -(this.at % LEN); }
}

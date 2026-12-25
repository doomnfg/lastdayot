import * as THREE from 'three';
import { edgeOpen, exitDoor } from '../../shared/worldgen.ts';
import type { Extra } from './extra.ts';
import type { Game } from './game.ts';
import { exitGeo, mesh, nameTag } from './models.ts';
import { sfx } from './audio.ts';

/** 離開地圖：露天的地圖走到邊緣，四面有牆的地圖走南側的出口門 */
export class Exit implements Extra {
  private g: Game;
  constructor(g: Game) { this.g = g; }
  get door() { const g = this.g; return g.s.mode || g.s.visit ? null : exitDoor(g.p.zone); }
  load() {
    const d = this.door; if (!d) return;
    const o = new THREE.Group(), tag = nameTag('出口', '#7dffa0'); tag.position.set(0, 3.1, 0);
    o.add(mesh(exitGeo()), tag); this.g.put('exitdoor', o, d.x, d.z);
  }
  get spots() {
    const d = this.door; if (!d) return [];
    return [{ x: d.x, z: d.z - 0.6, r: 0.7, hint: 'E 從出口離開', use: () => { sfx.door(); this.g.keys.clear(); this.g.ui.openMap(true); } }];
  }
  get marks() { const d = this.door; return d ? [{ x: d.x, z: d.z - 0.8, name: '出口', color: '#7dffa0' }] : []; }
  /** 站在地圖邊緣，而且外面沒有牆擋著 */
  get atEdge() { const g = this.g; return edgeOpen(g.world.walls, g.def.half, g.p.x, g.p.z); }
}

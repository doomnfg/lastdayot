import * as THREE from 'three';
import { offhand } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import { maxHp } from '../../shared/rules.ts';
import type { ZoneState } from '../../shared/save.ts';
import { CAVEIN, EVENT_TEXT, floorOf, GAS, haul, railUp, richest, SEALED, shaftEvent, STATION, TRAPPED_ITEMS, VAULT_AFTER } from '../../shared/shaft.ts';
import type { ShaftEvent } from '../../shared/shaft.ts';
import { openSpot } from '../../shared/worldgen.ts';
import type { GBox, GNode } from '../../shared/worldgen.ts';
import { NODES } from '../../shared/zones.ts';
import type { EnemyType, ZoneId } from '../../shared/zones.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { mesh, nameTag, nodeGeo, sealGeo, stationGeo } from './models.ts';
import type { Collider } from './physics.ts';

const puff = new THREE.SphereGeometry(1, 9, 7), disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
const gasMat = new THREE.MeshBasicMaterial({ color: '#a8e04a', transparent: true, opacity: 0.17, depthWrite: false }), markMat = new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, opacity: 0.32, depthWrite: false });
interface Cloud { i: number; x: number; z: number; o: THREE.Group }
interface Rock { x: number; z: number; t: number; o: THREE.Mesh; stone: THREE.Mesh }

/** 礦坑：隨機事件、封死的密室與礦車車站 */
export class Shaft {
  private g: Game;
  private z: ZoneId | null = null;
  private st: ZoneState | null = null;
  event: ShaftEvent | null = null;
  clouds: Cloud[] = [];
  /** 坍方倒數；沒有發生時為 null */
  left: number | null = null;
  private rocks: Rock[] = [];
  private rockT = 0;
  private gasT = 0;
  private falls: GNode[] = [];
  private paid: number | null = null;
  private hud: HTMLElement | null = null;
  constructor(g: Game) { this.g = g; }

  private get gone() { return this.st!.gone; }
  /** 換區時呼叫；坍方中離開這一層就是逃生成功 */
  leave() {
    if (this.left !== null && this.st && this.z !== this.g.p.zone) { this.paid = floorOf(this.z!); this.finish(true); }
    this.abort(); this.event = null; this.clouds = []; this.z = null; this.st = null; this.falls = [];
  }
  /** 倒下或離開時停止倒數 */
  abort() { this.left = null; for (const r of this.rocks) { r.o.removeFromParent(); r.stone.removeFromParent(); } this.rocks = []; this.hud?.remove(); this.hud = null; }
  /** 佈置這一層；在繪製礦脈與箱子之前呼叫 */
  stage() {
    const g = this.g, z = g.p.zone, w = g.world, k = floorOf(z);
    if (k < 0 || g.s.week !== undefined) return;
    this.z = z; this.st = g.zone; this.event = shaftEvent(z, g.zone);
    const seed = g.zone.seed, gone = this.gone, spot = (n: number, clear: number) => openSpot(z, w, seed + n, clear);
    const vein = (id: string, t: GNode['t'], at: { x: number; z: number }): GNode => ({ id, t, x: at.x, z: at.z, rot: seed % 6, s: 0.95 });
    if (this.event === 'cavein' || gone.includes('ev:fall')) {
      this.falls = Array.from({ length: CAVEIN.veins }, (_, i) => { const at = spot(500 + i * 37, 1.2); return at ? [vein(`fall${i}`, richest(z), at)] : []; }).flat();
      if (gone.includes('ev:fall')) w.nodes.push(...this.falls);
    }
    if (this.event === 'gas' || gone.includes('ev:gas')) {
      const at = Array.from({ length: GAS.n }, (_, i) => spot(900 + i * 31, 1.2));
      at.forEach((p, i) => {
        if (!p) return;
        if (i < 2) w.nodes.push(vein(`gasv${i}`, richest(z), p));
        if (this.event === 'gas' && !gone.includes(`gas${i}`)) this.cloud(i, p.x, p.z);
      });
    }
    if (this.event === 'trapped') { const at = spot(1300, 1.4); if (at) w.nodes.push({ id: 'trapped', t: 'rubble', ...at, rot: 0, s: 1 }); }
    const v = gone.find((x) => x.startsWith('vault:'));
    if (v) { const [, x, zz] = v.split(':').map(Number); w.boxes.push(this.vault('vaultbox', x, zz)); }
    if (w.seal) {
      if (gone.includes('seal')) w.boxes.push(this.vault('sealbox', w.seal.x, w.seal.z)), w.nodes.push(vein('sealv', SEALED[k], { x: w.seal.x + 1.2, z: w.seal.z + 1.1 }));
      else g.put('seal', mesh(sealGeo()), w.seal.x, w.seal.z);
    }
    this.drawStation();
  }
  private vault = (id: string, x: number, z: number): GBox => ({ id, t: 'vault', x, z, rot: 0 });
  drawStation() {
    const g = this.g, up = railUp(g.s, g.p.zone), o = new THREE.Group(), tag = nameTag(up ? '礦車車站' : '損壞的車站', up ? '#ffcf4a' : '#c9bfae');
    o.add(mesh(stationGeo(up)), tag); g.put('station', o, STATION.x, STATION.z);
  }
  private cloud(i: number, x: number, z: number) {
    const o = new THREE.Group();
    for (let k = 0; k < 9; k++) { const a = k * 2.4, r = GAS.r * Math.sqrt((k + 0.4) / 9) * 0.8, m = new THREE.Mesh(puff, gasMat); m.position.set(Math.sin(a) * r, 0.7 + (k % 3) * 0.35, Math.cos(a) * r); m.scale.setScalar(1.3 + (k % 4) * 0.25); o.add(m); }
    this.g.put(`gas${i}`, o, x, z); this.clouds.push({ i, x, z, o });
  }
  /** 載入完成後：提示事件並發放逃生獎勵 */
  ready() {
    const g = this.g;
    if (this.paid !== null) {
      const k = this.paid; this.paid = null; sfx.level(); g.ui.toast('趕在坍方前逃出來了！回去可以挖坍方後露出的礦脈', 'good');
      g.give('token', 12 + k * 6); g.give('dynamite', 1 + k); g.gain(60 + k * 40);
    }
    if (this.event) g.ui.toast(`${EVENT_TEXT[this.event].icon} ${EVENT_TEXT[this.event].say}`, this.event === 'gas' || this.event === 'cavein' ? 'bad' : 'good');
  }
  get colliders(): Collider[] {
    const w = this.g.world;
    return this.z ? [...(w.seal && !this.gone.includes('seal') ? [{ ...w.seal, tall: true }] : []), { x: STATION.x, z: STATION.z, w: 0.95, d: 1.9, tall: false }] : [];
  }
  /** 小地圖標示 */
  get marks(): { x: number; z: number; name: string; color: string }[] {
    if (!this.z) return [];
    const t = this.event === 'trapped' ? this.g.world.nodes.find((n) => n.id === 'trapped') : undefined;
    const q = this.g.world.seal, p = this.g.p, near = q && !this.gone.includes('seal') && Math.hypot(q.x - p.x, q.z - p.z) < 14;
    return [{ ...STATION, name: '車站', color: '#ffcf4a' }, ...(near ? [{ x: q.x, z: q.z, name: '裂壁', color: '#ff9a48' }] : []), ...(t ? [{ x: t.x, z: t.z, name: '求救', color: '#ff8ad0' }] : [])];
  }
  /** 挖掉一處礦脈後 */
  mined(n: GNode) {
    if (!this.z || !this.st) return;
    const g = this.g, k = floorOf(this.z);
    if (n.id === 'trapped') {
      this.gone.push('ev:done'); this.event = null; sfx.level(); g.ui.toast('礦工從落石裡爬出來，把值錢的東西都塞給你就跑了', 'good');
      for (const [id, m] of TRAPPED_ITEMS[k]) g.give(id, m, n.x, n.z);
      g.gain(80 + k * 40); this.auto(); return;
    }
    this.auto();
    const dug = this.gone.filter((id) => /^(rock|iron|copper|silver|titan|meteor)\d+$/.test(id)).length;
    if (this.event === 'vault' && dug >= VAULT_AFTER) {
      this.gone.push(`vault:${Math.round(n.x * 10) / 10}:${Math.round(n.z * 10) / 10}`, 'ev:done'); this.event = null;
      const b = this.vault('vaultbox', n.x, n.z); g.world.boxes.push(b); g.drawBox(b); g.rebuild();
      sfx.secret(); g.powers.wave('#ffd23a', 4, n.x, n.z); g.ui.toast('礦脈後面藏著礦工的寶庫！', 'good');
    }
    if (this.event === 'cavein' && this.left === null && dug >= CAVEIN.after) {
      this.left = CAVEIN.sec; this.rockT = 1.5; g.auto.stop(); g.view.shake = 1; sfx.boom(); sfx.warn();
      g.ui.toast(`要塌了！${CAVEIN.sec} 秒內從豎井、礦車或出口離開這一層`, 'bad');
      this.hud = document.createElement('div'); this.hud.id = 'quake'; document.getElementById('hud')!.append(this.hud);
    }
  }
  /** 礦車自動把礦石送回家 */
  private auto() {
    const g = this.g;
    if (!this.z || !g.s.rail?.auto || !railUp(g.s, this.z)) return;
    const n = haul(g.s);
    if (n) { g.ui.float(`⛟ 送回家 ×${n}`, g.p.x, g.p.z, 'gain'); g.ui.dirty(); }
  }
  private finish(out: boolean) {
    const g = this.g; this.gone.push('ev:done', 'ev:fall'); this.event = null; this.abort();
    if (out) return;
    g.view.shake = 1.6; sfx.break(); sfx.shot(); g.powers.wave('#c9b89a', 9);
    g.p.hp = Math.max(1, g.p.hp - maxHp(g.s) * CAVEIN.hurt); g.actor.hit(); sfx.hurt();
    for (const n of this.falls) { g.world.nodes.push(n); g.put(`n${n.id}`, mesh(nodeGeo(n.t)), n.x, n.z, n.rot, n.s); }
    g.rebuild(); g.ui.toast(`被落石砸中，受了重傷。不過岩壁塌開，露出了${NODES[richest(this.z!)].name}`, 'bad'); g.ui.save();
  }
  /** 火花或爆炸：點燃附近的瓦斯 */
  spark(x: number, z: number, r = 0) { const c = this.clouds.find((o) => Math.hypot(o.x - x, o.z - z) < GAS.r + r); if (c) this.explode(c); }
  private explode(c: Cloud) {
    const g = this.g;
    this.clouds.splice(this.clouds.indexOf(c), 1); g.drop(`gas${c.i}`); this.gone.push(`gas${c.i}`);
    sfx.shot(); sfx.break(); g.view.shake = 1.2; for (const k of [1, 0.6]) g.powers.wave(k < 1 ? '#fff0c0' : '#ff9a3a', (GAS.r + 0.8) * k, c.x, c.z);
    g.blast(c.x, c.z, GAS.r + 0.8, 150, ['burn', 'knock']); g.blastMe(c.x, c.z, GAS.r + 0.4, GAS.dmg);
    this.spark(c.x, c.z, GAS.r);
    if (!this.clouds.length && this.event === 'gas') { this.gone.push('ev:done', 'ev:gas'); this.event = null; g.ui.toast('瓦斯燒光了，這一層安全了', 'good'); }
  }
  /** 炸藥：炸開附近的礦脈與封死的岩壁，並引來怪物 */
  dynamite(x: number, z: number, r: number) {
    const g = this.g, s = g.world.seal;
    if (!this.z) return;
    if (s && !this.gone.includes('seal') && Math.hypot(Math.max(0, Math.abs(s.x - x) - s.w / 2), Math.max(0, Math.abs(s.z - z) - s.d / 2)) < r) {
      this.gone.push('seal'); g.drop('seal');
      const b = this.vault('sealbox', s.x, s.z), v: GNode = { id: 'sealv', t: SEALED[floorOf(this.z)], x: s.x + 1.2, z: s.z + 1.1, rot: 0, s: 0.95 };
      g.world.boxes.push(b); g.world.nodes.push(v); g.drawBox(b); g.put('nsealv', mesh(nodeGeo(v.t)), v.x, v.z, 0, v.s); g.rebuild();
      sfx.secret(); g.ui.toast('岩壁被炸開，裡面是封死的密室！', 'good');
    }
    this.spark(x, z, r);
    const kin: EnemyType = 'miner', n = 2 + Math.floor(Math.random() * 2);
    if (g.enemies.length < 40) {
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = g.clearAt(x + Math.sin(a) * 9, z + Math.cos(a) * 9); if (q) g.spawnFoe(kin, q.x, q.z, `nightd${g.nextSeq()}`); }
      g.ui.toast('巨響引來了礦坑裡的東西', 'bad');
    }
  }
  update(dt: number) {
    const g = this.g, p = g.p;
    if (!this.z) return;
    if (this.clouds.length) {
      const now = performance.now() / 1000;
      for (const c of this.clouds) c.o.children.forEach((m, i) => { m.position.y = 0.7 + (i % 3) * 0.35 + Math.sin(now + i * 1.3) * 0.16; });
      const c = this.clouds.find((o) => Math.hypot(o.x - p.x, o.z - p.z) < GAS.r);
      if (c && offhand(g.s.equip)?.id === 'torch') { g.ui.toast(`${item('torch').name}點燃了瓦斯！`, 'bad'); this.explode(c); if (g.paused) return; }
      else if (c && (this.gasT -= dt) <= 0) { this.gasT = GAS.tick; p.hp = Math.max(1, p.hp - 3); g.ui.float('瓦斯 -3', p.x, p.z, 'hurt'); }
    }
    if (this.left === null) return;
    this.left -= dt; g.view.shake = Math.max(g.view.shake, 0.12);
    if (this.hud) { this.hud.textContent = `🪨 坍方倒數 ${Math.max(0, Math.ceil(this.left))} 秒`; this.hud.classList.toggle('last', this.left < 12); }
    if ((this.rockT -= dt) <= 0) {
      this.rockT = 1.6 + Math.random() * 1.4;
      const o = new THREE.Mesh(disc, markMat), stone = mesh(nodeGeo('rock')); o.scale.setScalar(1.3); o.position.set(p.x, 0.12, p.z); stone.scale.setScalar(0.7); stone.position.set(p.x, 12, p.z);
      g.view.world.add(o, stone); this.rocks.push({ x: p.x, z: p.z, t: 1.1, o, stone });
    }
    for (const r of [...this.rocks]) {
      r.t -= dt; r.stone.position.y = Math.max(0, r.t * 11);
      if (r.t > 0) continue;
      r.o.removeFromParent(); r.stone.removeFromParent(); this.rocks.splice(this.rocks.indexOf(r), 1); sfx.break(); g.powers.wave('#c9b89a', 1.6, r.x, r.z);
      g.blastMe(r.x, r.z, 1.35, 14); if (g.paused) return;
    }
    if (this.left !== null && this.left <= 0) this.finish(false);
  }
}

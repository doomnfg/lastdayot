import { codeOf } from './keys.ts';
import { hint, touch } from './touch.ts';
import * as THREE from 'three';
import * as T from '../../shared/td.ts';
import type { Diff, Foe, MapId, Tower, TowerType } from '../../shared/td.ts';
import { sfx } from './audio.ts';
import { Actor, box, cyl, geo, ico, mesh, nodeGeo, tdBaseGeo, tdTowerGeo } from './models.ts';
import type { View } from './view.ts';

const CELL = 2;
const wx = (x: number) => (x - (T.COLS - 1) / 2) * CELL, wz = (z: number) => (z - (T.ROWS - 1) / 2) * CELL;
interface Look { out: string; a: string; b: string; road: string; pace?: string; boost?: string; sky: string; near: string[]; block: string }
/** 各地圖的地面、道路與場外擺設；block 為不能蓋塔的格子上的東西 */
const LOOKS: Record<MapId, Look> = {
  meadow: { out: '#46583a', a: '#6b8050', b: '#647849', road: '#a08a62', sky: '#8fa39a', near: ['tree', 'tree', 'tree', 'tree', 'rock'], block: 'rock' },
  snow: { out: '#b9c6cf', a: '#dfe8ec', b: '#d2dde4', road: '#93a4b0', pace: '#8fd6ee', sky: '#b8c8d4', near: ['snowtree', 'snowtree', 'icerock'], block: 'icerock' },
  ruins: { out: '#4c4d4c', a: '#74746f', b: '#6b6c68', road: '#3f4144', sky: '#8a8d90', near: ['tower', 'rubble', 'tower', 'car'], block: 'house' },
  desert: { out: '#b08b56', a: '#cfa96c', b: '#c69f62', road: '#6b6259', boost: '#9a6a3c', sky: '#d8b684', near: ['cactus', 'mesa', 'cactus', 'bone'], block: 'mesa' },
  swamp: { out: '#2f3b2c', a: '#4d5c3a', b: '#465435', road: '#7a6a48', pace: '#4a3b26', sky: '#6d7c62', near: ['deadtree', 'deadtree', 'shroom'], block: 'pond' },
  volcano: { out: '#2a2020', a: '#4a3b38', b: '#433533', road: '#7a6660', boost: '#b0492a', sky: '#7a4a3c', near: ['spire', 'lava', 'spire'], block: 'lava' },
};
const PROPS: Record<string, () => ReturnType<typeof box>[]> = {
  snowtree: () => [cyl(0.16, 0.2, 0.7, [0, 0.35, 0], '#5b4636', 6), cyl(0, 1.15, 1.3, [0, 1.2, 0], '#5f8a86', 7), cyl(0, 0.9, 0.9, [0, 1.75, 0], '#eef6fa', 7), cyl(0, 0.6, 0.9, [0, 2.35, 0], '#ffffff', 7)],
  icerock: () => [cyl(0, 0.55, 1.9, [0, 0.9, 0], '#a8e2f4', 5, [0, 0, 0.12]), cyl(0, 0.36, 1.2, [0.5, 0.55, 0.2], '#d2f3fc', 5, [0, 0, -0.3]), ico(0.6, [-0.35, 0.25, 0.25], '#c5d4dc', 0.7)],
  tower: () => [box(2.4, 5.2, 2.4, [0, 2.6, 0], '#7d7a74'), box(1.5, 1.4, 1.3, [-0.4, 5.7, 0.4], '#6d6a65'), ...[1, 2.3, 3.6].flatMap((y) => [-0.65, 0, 0.65].map((x) => box(0.4, 0.7, 0.06, [x, y, 1.22], '#23282c')))],
  house: () => [box(1.7, 1.5, 1.7, [0, 0.75, 0], '#857b6d'), box(0.8, 0.7, 1.3, [-0.4, 1.8, 0], '#756c60'), box(0.4, 0.5, 0.06, [-0.4, 0.85, 0.87], '#23282c'), box(0.4, 0.5, 0.06, [0.35, 0.85, 0.87], '#23282c'), box(0.5, 0.3, 0.4, [0.6, 0.15, 0.95], '#5f5a52', [0, 0.5, 0.3])],
  rubble: () => [ico(0.7, [0, 0.2, 0], '#6a665f', 0.6), box(1.1, 0.3, 0.5, [0.5, 0.3, 0.3], '#857b6d', [0.3, 0.5, 0.4]), box(0.12, 1.3, 0.12, [-0.4, 0.8, 0], '#8a4a34', [0, 0, 0.4])],
  car: () => [box(1.5, 0.55, 3, [0, 0.55, 0], '#6d3d33'), box(1.3, 0.5, 1.5, [0, 1.05, -0.1], '#2c3438')],
  cactus: () => [cyl(0.26, 0.3, 2, [0, 1, 0], '#4f7d48', 7), cyl(0.15, 0.15, 0.7, [0.45, 1.3, 0], '#5a8a50', 6), cyl(0.15, 0.15, 0.6, [-0.42, 1, 0], '#5a8a50', 6), box(0.5, 0.2, 0.2, [0.25, 1, 0], '#4f7d48'), box(0.5, 0.2, 0.2, [-0.24, 0.75, 0], '#4f7d48')],
  mesa: () => [cyl(0.75, 0.95, 0.8, [0, 0.4, 0], '#a8643c', 7), cyl(0.5, 0.7, 0.6, [0.05, 1.05, 0], '#c07f4c', 7)],
  bone: () => [ico(0.35, [0, 0.3, 0], '#e8dfc8', 0.8), ...[0, 1, 2].map((i) => box(0.08, 0.7, 0.08, [0.5 + i * 0.3, 0.3, 0], '#e8dfc8', [0, 0, 0.35]))],
  deadtree: () => [cyl(0.12, 0.26, 2.2, [0, 1.1, 0], '#3f3528', 6), box(0.1, 1.1, 0.1, [0.35, 2, 0], '#3f3528', [0, 0, -0.8]), box(0.09, 0.9, 0.09, [-0.3, 1.7, 0.1], '#3f3528', [0.2, 0, 0.9])],
  shroom: () => [cyl(0.12, 0.16, 0.7, [0, 0.35, 0], '#d8ccb0', 6), cyl(0.1, 0.55, 0.35, [0, 0.8, 0], '#8fd05a', 8)],
  pond: () => [cyl(1, 1, 0.06, [0, 0.03, 0], '#2f6b58', 10), cyl(0.2, 0.2, 0.03, [0.35, 0.08, 0.2], '#6fae4e', 7), cyl(0.15, 0.15, 0.03, [-0.4, 0.08, -0.25], '#7fbe5a', 7)],
  spire: () => [cyl(0, 0.8, 2.6, [0, 1.3, 0], '#2f2726', 6), cyl(0, 0.45, 1.4, [0.65, 0.7, 0.3], '#3b302e', 5)],
  lava: () => [cyl(1, 1.05, 0.05, [0, 0.03, 0], '#2a1a16', 9), cyl(0.84, 0.84, 0.06, [0, 0.05, 0], '#ff6a1e', 9), cyl(0.4, 0.4, 0.06, [0.15, 0.07, 0.1], '#ffc04a', 7)],
};
const prop = (id: string) => (id in PROPS ? geo(`tdp:${id}`, PROPS[id]) : nodeGeo(id as 'tree' | 'rock'));
interface FoeView { actor: Actor; bar: THREE.Mesh; dir: number }

/** 防衛戰畫面：自己的場景群組與介面，結束後還原原本的世界 */
export class TdGame {
  s: T.TdState;
  paused = false;
  private view: View;
  private done: (s: T.TdState | null) => void;
  private group = new THREE.Group();
  private el = document.createElement('div');
  private foes = new Map<number, FoeView>();
  private towers = new Map<number, { o: THREE.Group; head: THREE.Mesh; lv: number }>();
  private shots: { m: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; life: number; arc: number }[] = [];
  private owned: { dispose(): void }[] = [];
  private tool: TowerType | null = 'bolt';
  private sel: Tower | null = null;
  private speed = 1;
  private mouse = { x: -1, y: -1 };
  private cursor: THREE.Mesh;
  private ring: THREE.Mesh;
  private keep: { dark: boolean; lantern: boolean; near: number; far: number; lamps: number[] };
  private sig = '';
  private sky = new THREE.Color();
  private ended = false;
  private barGeo = new THREE.PlaneGeometry(1, 0.13);
  private barMat = new THREE.MeshBasicMaterial({ color: '#e0503c' });
  private ballGeo = new THREE.SphereGeometry(0.14, 6, 5);
  private mats: Record<TowerType, THREE.MeshBasicMaterial>;
  private okMat = new THREE.MeshBasicMaterial({ color: '#8fe08a', transparent: true, opacity: 0.45, depthWrite: false });
  private badMat = new THREE.MeshBasicMaterial({ color: '#f0675a', transparent: true, opacity: 0.45, depthWrite: false });
  private off = new AbortController();

  constructor(view: View, diff: Diff, map: MapId, done: (s: T.TdState | null) => void) {
    this.view = view; this.done = done; this.s = T.newTd(diff, map);
    const fog = view.scene.fog as THREE.Fog, basic = (color: string) => new THREE.MeshBasicMaterial({ color });
    this.mats = { bolt: basic('#f0e0a8'), gun: basic('#ffd25a'), mortar: basic('#ff7a3a'), glue: basic('#e8e04a') };
    this.keep = { dark: view.dark, lantern: view.lantern, near: fog.near, far: fog.far, lamps: view.lamps.map((l) => l.intensity) };
    view.dark = view.lantern = false; view.world.visible = false; fog.near = 300; fog.far = 600; view.shake = 0;
    for (const l of view.lamps) l.intensity = 0;
    view.scene.add(this.group);
    this.ground();
    const cg = new THREE.PlaneGeometry(CELL * 0.94, CELL * 0.94).rotateX(-Math.PI / 2), rg = new THREE.RingGeometry(0.97, 1, 48).rotateX(-Math.PI / 2);
    this.cursor = new THREE.Mesh(cg, this.okMat); this.ring = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.8, depthWrite: false }));
    this.cursor.position.y = 0.09; this.ring.position.y = 0.12;
    this.group.add(this.cursor, this.ring);
    this.owned.push(cg, rg, this.ring.material as THREE.Material, this.barGeo, this.barMat, this.ballGeo, this.okMat, this.badMat, ...Object.values(this.mats));
    this.el.id = 'td';
    document.body.append(this.el);
    this.draw();
    const on = { signal: this.off.signal };
    addEventListener('mousemove', (e) => { this.mouse = { x: e.clientX, y: e.clientY }; }, on);
    view.renderer.domElement.addEventListener('click', (e) => {
      this.mouse = { x: e.clientX, y: e.clientY };
      // 觸控沒有游標：第一下預覽射程，再點同一格才建造
      const at = this.cell().join(), first = touch.on && !!this.tool && at !== this.spot && !this.s.towers.some((o) => `${o.x},${o.z}` === at);
      this.spot = at;
      if (first) { this.sel = null; this.say('再點一次同一格就會建造'); } else this.click();
    }, on);
    view.renderer.domElement.addEventListener('contextmenu', () => { this.tool = null; this.sel = null; }, on);
    this.el.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]'); if (b) this.act(b.dataset.t!); }, on);
    addEventListener('keydown', (e) => {
      if (this.paused || this.ended || e.repeat) return;
      const code = codeOf(e);
      if (/^Digit[1-4]$/.test(code)) this.act(`tool:${T.TOWER_IDS[Number(code[5]) - 1]}`);
      else if (code === 'Space') { e.preventDefault(); this.act('wave'); }
      else if (code === 'KeyF') this.act('speed');
      else if (code === 'KeyU') this.act('up');
    }, on);
  }
  private ground() {
    const { diff, map } = this.s, l = LOOKS[map], d = T.MAPS[map], mats = new Map<string, THREE.Material>();
    const add = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, bright = false) => {
      let m = mats.get(color); if (!m) { m = bright ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color }); mats.set(color, m); this.owned.push(m); }
      const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.receiveShadow = true; this.group.add(o); this.owned.push(g);
    };
    const plane = (w: number, h: number) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), tile = plane(CELL, CELL), has = (q: [number, number][] | undefined, x: number, z: number) => !!q?.some((c) => c[0] === x && c[1] === z);
    add(plane(160, 120), l.out, 0, -0.02, 0);
    add(plane(T.COLS * CELL + 0.6, T.ROWS * CELL + 0.6), l.a, 0, 0, 0);
    const path = T.pathCells(diff, map), end = T.pointAt(diff, T.pathLength(diff, map), map), starts = T.pathsOf(diff, map).map((p) => p[0]);
    for (let x = 0; x < T.COLS; x++) for (let z = 0; z < T.ROWS; z++) if (!path.has(`${x},${z}`) && (x + z) % 2) add(tile, l.b, wx(x), 0.01, wz(z));
    for (const c of path) { const [x, z] = c.split(',').map(Number); add(tile, l.pace && has(d.pace?.cells, x, z) ? l.pace : l.road, wx(x), 0.03, wz(z)); }
    for (const [x, z] of d.block ?? []) { const o = mesh(prop(l.block)); o.position.set(wx(x), 0, wz(z)); o.rotation.y = map === 'ruins' ? ((x + z) % 4) * Math.PI / 2 : x * 2.4 + z; this.group.add(o); }
    // 加成地形：墊高的平台，邊框發亮，蓋塔時一眼就能分辨
    if (d.boost) { const rim = plane(CELL * 0.98, CELL * 0.98), top = plane(CELL * 0.8, CELL * 0.8); for (const [x, z] of d.boost.cells) { add(rim, '#ffd36a', wx(x), 0.035, wz(z), true); add(top, l.boost!, wx(x), 0.05, wz(z)); } }
    const base = mesh(tdBaseGeo()); base.position.set(wx(end.x), 0, wz(end.z)); this.group.add(base);
    for (let i = 0; i < 46; i++) { // 場外的擺設
      const o = mesh(prop(l.near[i % l.near.length])), side = i % 4, t = ((i * 0.618) % 1) * 2 - 1, far = 2.6 + (i * 1.7) % 5;
      const hw = T.COLS * CELL / 2 + far, hd = T.ROWS * CELL / 2 + far;
      o.position.set(side < 2 ? t * hw : side === 2 ? -hw - 1 : hw, 0, side < 2 ? (side ? hd + 1 : -hd) : t * hd); o.rotation.y = i * 1.9;
      if (side < 2 || !starts.some(([x, z]) => (x < 0 ? side === 2 : side === 3) && Math.abs(o.position.z - wz(z)) <= 2.6)) this.group.add(o); // 留出入口
    }
    this.sky.set(l.sky);
  }
  private cell(): [number, number] {
    const p = this.view.pick(this.mouse.x, this.mouse.y);
    return [Math.round(p.x / CELL + (T.COLS - 1) / 2), Math.round(p.z / CELL + (T.ROWS - 1) / 2)];
  }
  private click() {
    if (this.paused || this.ended) return;
    const [x, z] = this.cell(), w = this.s.towers.find((o) => o.x === x && o.z === z);
    if (w) { this.sel = w; this.tool = null; sfx.pick(); return; }
    this.sel = null;
    if (!this.tool) return;
    const r = T.placeTower(this.s, this.tool, x, z);
    if (typeof r === 'string') { sfx.error(); this.say(r); } else sfx.build();
  }
  /** 觸控時上一次點的格子 */
  private spot = '';
  private sayTimer = 0;
  private say(t: string) {
    // 介面會重繪，清除時要重新找元素
    const put = (x: string) => { const m = this.el.querySelector('.tdmsg'); if (m) m.textContent = x; };
    clearTimeout(this.sayTimer); put(t);
    this.sayTimer = window.setTimeout(() => put(''), 1600);
  }
  private act(a: string) {
    if (this.paused || this.ended) return;
    const [k, v] = a.split(':');
    if (k === 'tool') { this.tool = this.tool === v ? null : v as TowerType; this.sel = null; this.spot = ''; }
    else if (k === 'wave') { if (T.startWave(this.s)) sfx.horn(); else sfx.error(); }
    else if (k === 'speed') this.speed = this.speed % 3 + 1;
    else if (k === 'up' && this.sel) { const e = T.upgradeTower(this.s, this.sel); if (e) { sfx.error(); this.say(e); } else sfx.craft(); }
    else if (k === 'sell' && this.sel) { T.sellTower(this.s, this.sel); this.sel = null; sfx.break(); }
    else if (k === 'quit') this.confirmQuit();
    this.sig = '';
  }
  confirmQuit() {
    if (this.ended) return;
    this.paused = true;
    const d = document.createElement('div');
    d.className = 'tdask';
    d.innerHTML = '<div class="card"><h2>離開防衛戰？</h2><p>這一場不會計分，也沒有獎勵。</p><div class="row"><button class="main" id="tdstay">繼續戰鬥</button><button class="danger" id="tdleave">離開</button></div></div>';
    this.el.append(d);
    d.querySelector<HTMLElement>('#tdstay')!.onclick = () => this.resume();
    d.querySelector<HTMLElement>('#tdleave')!.onclick = () => this.done(null);
  }
  resume() { this.el.querySelector('.tdask')?.remove(); this.paused = false; }

  private draw() {
    const s = this.s, d = T.DIFFS[s.diff], w = this.sel, can = T.canStart(s), next = Math.min(d.waves, s.wave + (s.queue.length ? 0 : 1));
    const n: Record<string, number> = {};
    if (can) for (const t of T.waveOf(s.diff, next)) n[t] = (n[t] ?? 0) + 1;
    const sig = [s.gold, s.hp, s.wave, can, Math.ceil(s.rest), this.tool, w?.id, w?.lv, this.speed].join();
    if (sig === this.sig) return;
    this.sig = sig;
    const st = w && T.statsAt(s.map, w), up = w && w.lv < T.MAX_LV ? T.statsAt(s.map, { ...w, lv: w.lv + 1 }) : null, tip = w && T.boosted(s.map, w.x, w.z) ? T.MAPS[s.map].boost!.tip : '', f = (x: number) => Math.round(x * 10) / 10;
    const msg = this.el.querySelector('.tdmsg')?.textContent ?? '';
    const keep = this.el.querySelector('.tdask');
    this.el.innerHTML = hint(`<div class="tdtop"><b>${T.MAPS[s.map].icon} ${T.MAPS[s.map].name}・${d.name}</b><span>🌊 第 ${s.wave}/${d.waves} 波</span><span class="${s.hp <= 6 ? 'no' : ''}">❤️ 基地 ${s.hp}/${T.BASE_HP}</span><span>💰 ${s.gold}</span>
      <button data-t="speed">速度 ×${this.speed}（F）</button><button data-t="quit">離開（Esc）</button></div>
      <div class="tdnext">${can ? `<button class="main" data-t="wave">${s.wave ? `提前開始第 ${next} 波（獎金 ${10 + Math.round(s.rest)}）` : '開始第 1 波'}・空白鍵</button><small>${s.rest ? `${Math.ceil(s.rest)} 秒後自動開始・` : ''}下一波：${Object.entries(n).map(([t, k]) => `${T.FOES[t as T.FoeType].name} ×${k}`).join('、')}</small>` : `<small>${s.over ? '' : s.queue.length ? '敵人來襲…' : '最後一波！'}</small>`}</div>
      <div class="tdmsg" role="status"></div>
      <div class="tdbar">${w && st ? `<div class="tdsel"><b>${st.icon} ${st.name} 等級 ${w.lv}</b><small>傷害 ${f(st.dmg)}${up ? ` → ${f(up.dmg)}` : ''}・每秒 ${f(1 / st.cd)} 次・射程 ${f(st.range)}${up ? ` → ${f(up.range)}` : ''}${st.slow ? `・減速 ${Math.round(st.slow * 100)}%` : ''}${tip ? `・${tip}` : ''}</small><button class="main" data-t="up" ${up && s.gold >= T.upgradeCost(w) ? '' : 'disabled'}>${up ? `升級 💰${T.upgradeCost(w)}（U）` : '已滿級'}</button><button data-t="sell">出售 💰${T.sellValue(w)}</button></div>`
        : T.TOWER_IDS.map((t, i) => { const o = T.TOWERS[t]; return `<button data-t="tool:${t}" class="tdtool ${this.tool === t ? 'on' : ''} ${s.gold < o.cost ? 'poor' : ''}"><i>${i + 1}</i><b>${o.icon} ${o.name}</b><small>💰${o.cost}・${o.desc}</small></button>`; }).join('')}</div>`);
    this.el.querySelector('.tdmsg')!.textContent = msg;
    if (keep) this.el.append(keep);
  }
  private spark(sh: T.Shot) {
    const m = new THREE.Mesh(this.ballGeo, this.mats[sh.from.t]), big = sh.from.t === 'mortar';
    m.scale.setScalar(big ? 1.7 : sh.from.t === 'gun' ? 0.6 : 1);
    this.group.add(m);
    this.shots.push({ m, from: new THREE.Vector3(wx(sh.from.x), 1.5, wz(sh.from.z)), to: new THREE.Vector3(wx(sh.x), 0.8, wz(sh.z)), t: 0, life: big ? 0.3 : 0.1, arc: big ? 2.2 : 0 });
  }
  update(dt: number) {
    const s = this.s;
    if (!this.paused && !this.ended) {
      const lost = s.hp, wave = s.wave, kinds = new Set<TowerType>();
      // 固定小步長，加速時結果與正常速度一致
      for (let left = dt * this.speed; left > 1e-6; left -= 0.025) for (const sh of T.stepTd(s, Math.min(0.025, left))) {
        this.spark(sh); kinds.add(sh.from.t); this.foes.get(sh.to.id)?.actor.hit();
        const h = this.towers.get(sh.from.id)?.head;
        if (h) h.rotation.y = Math.atan2(sh.x - sh.from.x, sh.z - sh.from.z);
      }
      if (kinds.has('mortar')) sfx.shot(); else if (kinds.has('gun')) sfx.turret(); else if (kinds.has('bolt')) sfx.bow();
      if (s.hp < lost) { sfx.hurt(); this.view.shake = 0.6; }
      if (s.wave !== wave) sfx.horn();
      if (s.over) { this.ended = true; if (s.over === 'won') sfx.level(); else sfx.break(); setTimeout(() => this.done(s), 900); }
    }
    this.sync(this.paused ? 0 : dt * this.speed);
    const [x, z] = this.cell(), inside = x >= 0 && z >= 0 && x < T.COLS && z < T.ROWS, show = this.sel ?? (inside && this.tool ? { x, z, t: this.tool, lv: 1 } : null);
    this.cursor.visible = inside && !!this.tool && !this.ended;
    this.cursor.position.x = wx(x); this.cursor.position.z = wz(z);
    this.cursor.material = this.tool && T.canPlace(s, x, z) && s.gold >= T.TOWERS[this.tool].cost ? this.okMat : this.badMat;
    this.ring.visible = !!show && !this.ended;
    if (show) { const r = T.statsAt(s.map, show).range * CELL; this.ring.position.x = wx(show.x); this.ring.position.z = wz(show.z); this.ring.scale.set(r, 1, r); }
    this.camera(dt);
    this.draw();
    this.view.render();
  }
  private sync(dt: number) {
    const s = this.s, live = new Set(s.foes.map((f) => f.id));
    for (const [id, v] of this.foes) if (!live.has(id)) { v.actor.dispose(); v.bar.removeFromParent(); this.foes.delete(id); }
    for (const f of s.foes) this.foe(f, dt);
    for (const [id, v] of this.towers) if (!s.towers.some((w) => w.id === id)) { v.o.removeFromParent(); this.towers.delete(id); }
    for (const w of s.towers) {
      let v = this.towers.get(w.id);
      if (!v || v.lv !== w.lv) {
        const turn = v?.head.rotation.y ?? 0; v?.o.removeFromParent();
        const o = new THREE.Group(), head = mesh(tdTowerGeo(w.t, w.lv, true));
        o.add(mesh(tdTowerGeo(w.t, w.lv, false)), head); head.rotation.y = turn; o.position.set(wx(w.x), 0, wz(w.z));
        this.group.add(o); v = { o, head, lv: w.lv }; this.towers.set(w.id, v);
      }
    }
    for (const b of [...this.shots]) {
      const k = Math.min(1, (b.t += dt) / b.life);
      b.m.position.lerpVectors(b.from, b.to, k); b.m.position.y += Math.sin(k * Math.PI) * b.arc;
      if (k >= 1) { b.m.removeFromParent(); this.shots.splice(this.shots.indexOf(b), 1); }
    }
  }
  private foe(f: Foe, dt: number) {
    let v = this.foes.get(f.id);
    if (!v) {
      v = { actor: new Actor(f.t), bar: new THREE.Mesh(this.barGeo, this.barMat), dir: Math.PI / 2 };
      v.actor.root.scale.setScalar(f.t === 'brute' ? 1.5 : f.t === 'bloater' ? 1.1 : 0.9);
      this.group.add(v.actor.root, v.bar); this.foes.set(f.id, v);
    }
    const p = T.pointAt(this.s.diff, f.d, this.s.map, f.p), r = v.actor.root, k = Math.max(0.02, f.hp / f.max), jit = ((f.id * 0.37) % 1 - 0.5) * 0.7;
    r.position.set(wx(p.x) + p.dz * jit, 0, wz(p.z) + p.dx * jit);
    let turn = (Math.atan2(p.dx, p.dz) - r.rotation.y) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2; if (turn < -Math.PI) turn += Math.PI * 2;
    r.rotation.y += turn * Math.min(1, dt * 10);
    v.actor.update(dt, dt ? T.FOES[f.t].speed * 1.8 * (1 - f.slow) * T.paceAt(this.s.map, p.x, p.z) : 0, { chase: true });
    v.bar.visible = f.hp < f.max; v.bar.scale.x = k * (f.t === 'brute' ? 2 : 1.2);
    v.bar.position.set(r.position.x, f.t === 'brute' ? 3.3 : 2.2, r.position.z); v.bar.quaternion.copy(this.view.camera.quaternion);
  }
  private camera(dt: number) {
    const v = this.view, c = v.camera, t = 2 * Math.tan(THREE.MathUtils.degToRad(c.fov / 2)), D = Math.max((T.COLS * CELL + 3) / (t * c.aspect), 36);
    v.follow(0, 0, dt, true); v.setTime(11 * 60); (v.scene.background as THREE.Color).copy(this.sky);
    c.position.set((Math.random() - 0.5) * v.shake * 0.4, D * 0.87, D * 0.5); c.lookAt(0, 0, 0.6);
  }
  dispose() {
    clearTimeout(this.sayTimer); this.off.abort(); this.el.remove(); this.group.removeFromParent();
    for (const f of this.foes.values()) f.actor.dispose();
    for (const o of this.owned) o.dispose();
    const v = this.view, fog = v.scene.fog as THREE.Fog;
    v.world.visible = true; v.dark = this.keep.dark; v.lantern = this.keep.lantern; fog.near = this.keep.near; fog.far = this.keep.far; v.shake = 0;
    v.lamps.forEach((l, i) => { l.intensity = this.keep.lamps[i]; });
  }
}

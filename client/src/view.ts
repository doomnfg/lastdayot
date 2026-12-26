import { snowTree, acacia } from './models.ts';
import type { WorldId } from '../../shared/world.ts';
import { landmarkGeo } from './models.ts';
import { parseRes, pixelRatio, tooSlow } from '../../shared/screen.ts';
import type { Resolution } from '../../shared/screen.ts';
import { hallLook, SITE_LOOK } from '../../shared/sites.ts';
import { HALLS } from '../../shared/hall.ts';
import type { SiteId } from '../../shared/sites.ts';
import * as THREE from 'three';
import { ART, SEE, contacts, floorMat, loadOrbit, paint, PITCH, saveOrbit, setTilt, wantArt, wantTilt } from './art.ts';
import { hourOf } from '../../shared/rules.ts';
import type { House, World } from '../../shared/worldgen.ts';
import { ZONES } from '../../shared/zones.ts';
import type { RealmId } from '../../shared/realm.ts';
import type { ZoneId } from '../../shared/zones.ts';
import type { Weather } from '../../shared/weather.ts';
import { CAVE_CELL, RING, seaGap } from '../../shared/worldgen.ts';
import { pondRim, shaftGeo, giftsGeo, festGeo, cageWall, casinoGeo, guildGeo, innGeo, nameTag, flightGeo, bunkerWall, siteWall, caveGeo, liftGeo, stairGeo, decorGeo, hospitalWall, houseGeo, palisade, mesh, nodeGeo, pumpGeo, ruinWall, tunnelGeo, stationWall } from './models.ts';

/** 時刻 → [太陽亮度, 環境亮度, 天空色, 陽光色] */
const SKY: [number, number, number, string, string][] = [
  [0, 0.22, 0.42, '#0c1424', '#7f9bd8'], [5, 0.22, 0.42, '#121a2c', '#7f9bd8'], [6.5, 1.3, 1.1, '#c58d6c', '#ffb27a'],
  [9, 2.5, 1.7, '#a9bdc6', '#fff0d6'], [16, 2.5, 1.7, '#a9bdc6', '#fff0d6'], [18.8, 1.4, 1.1, '#c4754e', '#ff9a5c'],
  [20.3, 0.25, 0.45, '#141a2e', '#7f9bd8'], [24, 0.22, 0.42, '#0c1424', '#7f9bd8'],
];

export type QualityMode = 'auto' | 'high' | 'mid' | 'low';
const QUALITY_KEY = 'lastdawn:quality', RES_KEY = 'lastdawn:resolution';
/** 畫質等級：shadow 為陰影貼圖大小（0 為關閉），pixels 為 3D 畫面的像素上限（解析度設為自動時）；介面文字不受影響 */
const LEVELS = [
  { ratio: 2, pixels: 9e6, shadow: 2048 }, { ratio: 1, pixels: 2e6, shadow: 1024 },
  { ratio: 1, pixels: 9e5, shadow: 0 }, { ratio: 1, pixels: 4.5e5, shadow: 0 },
  { ratio: 1, pixels: 2.6e5, shadow: 0 }, // 只有自動模式在前一級仍太慢時才會用到
];
/** 沒有顯示卡加速（虛擬機、遠端桌面）時由 CPU 繪製，從低畫質開始 */
export const software = (() => {
  const gl = document.createElement('canvas').getContext('webgl2'), ext = gl?.getExtension('WEBGL_debug_renderer_info');
  const name = gl && ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return /Basic Render|SwiftShader|llvmpipe|Software/i.test(name);
})();
const startLevel = (m: QualityMode) => (m === 'high' ? 0 : m === 'mid' ? 1 : m === 'low' ? 3 : software ? 3 : 0);
const savedMode = (): QualityMode => { const m = localStorage.getItem(QUALITY_KEY); return m === 'high' || m === 'mid' || m === 'low' ? m : 'auto'; };

export class View {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 1, 140);
  renderer: THREE.WebGLRenderer;
  /** 每次換區清空的物件 */
  world = new THREE.Group();
  zoom = 1;
  /** 使用新畫面 */
  art = false;
  /** 塔防有自己的場景，但沿用新畫面的光影與材質 */
  stage = false;
  /** 鏡頭的水平旋轉角；特殊關卡隱藏地圖時恢復正面 */
  /** 斜 45 度或正面視角 */
  tilt = wantTilt();
  get yaw() { return this.world.visible ? (this.tilt ? Math.PI / 4 : 0) + this.now.spin : 0; }
  /** 玩家轉到的角度；now 會平順地跟上 */
  private orbit = loadOrbit();
  private now = { ...this.orbit };
  /** 是否轉離設定的視角 */
  get turned() { return Math.abs(this.orbit.spin) > 0.01 || Math.abs(this.orbit.pitch - PITCH.base) > 0.01; }
  /** 轉動鏡頭：spin 為水平、pitch 為俯角 */
  turn(spin: number, pitch: number) { this.orbit.spin += spin; this.orbit.pitch = Math.max(PITCH.min, Math.min(PITCH.max, this.orbit.pitch + pitch)); }
  /** 記住目前角度，角度收回 ±180 度以內 */
  keepTurn() { const n = Math.round(this.orbit.spin / (Math.PI * 2)) * Math.PI * 2; this.orbit.spin -= n; this.now.spin -= n; saveOrbit(this.orbit); }
  /** 恢復成設定的視角 */
  resetTurn() { this.keepTurn(); this.orbit = { spin: 0, pitch: PITCH.base }; saveOrbit(this.orbit); }
  /** 切換視角，立刻生效 */
  setTilt(on: boolean) { setTilt(on); this.tilt = on; this.resetTurn(); if (this.world.visible) this.follow(this.focus.x, this.focus.z, 0, true); }
  shake = 0;
  lamps: THREE.PointLight[] = [];
  torch = new THREE.PointLight('#ffc27a', 0, 13, 1.4);
  /** 手電筒的光束；方向為玩家面對的角度，null 表示沒有拿 */
  beam = new THREE.SpotLight('#fff3d0', 0, 30, 0.56, 0.6, 1.1);
  aimBeam(x: number, z: number, a: number | null) {
    this.beam.intensity = a === null ? 0 : this.dark ? 260 : THREE.MathUtils.clamp(2 - this.sun.intensity, 0, 1) * 160;
    if (a !== null) { this.beam.position.set(x + Math.sin(a) * 0.4, 1.9, z + Math.cos(a) * 0.4); this.beam.target.position.set(x + Math.sin(a) * 6.5, 0, z + Math.cos(a) * 6.5); }
  }
  private sun = new THREE.DirectionalLight('#fff', 2);
  private amb = new THREE.HemisphereLight('#dfe9ff', '#5c5040', 1.2);
  private focus = new THREE.Vector3();
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private c1 = new THREE.Color();
  private c2 = new THREE.Color();
  /** 洞穴：不受日夜影響，永遠昏暗 */
  dark = false;
  /** 玩家左手拿著火把 */
  lantern = false;
  mode = savedMode();
  /** 玩家選擇的 3D 解析度 */
  res = parseRes(localStorage.getItem(RES_KEY));
  /** 最近的每秒幀數 */
  fps = 0;
  private fpsAt = 0;
  private frames = 0;
  quality = startLevel(this.mode);
  private slowSum = 0;
  private slowN = 0;
  private owned: { dispose(): void }[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !software });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    Object.assign(this.sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.scene.background = new THREE.Color();
    this.scene.fog = new THREE.Fog('#000', 42, 78);
    this.rain.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.drops.length * 6), 3));
    this.snow.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.drops.length * 3), 3));
    this.rain.frustumCulled = this.snow.frustumCulled = this.rain.visible = this.snow.visible = false;
    this.scene.add(this.rain, this.snow, this.world, this.sun, this.sun.target, this.amb, this.torch, this.beam, this.beam.target);
    // 固定數量的燈，避免增減燈光時重新編譯 shader
    for (let i = 0; i < 3; i++) { const l = new THREE.PointLight('#ff9a48', 0, 12, 1.4); this.lamps.push(l); this.scene.add(l); }
    const fit = () => {
      this.applyQuality();
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
    };
    addEventListener('resize', () => { fit(); this.render(); });
    fit();
  }

  /** 季節決定地面色調；0 為原色 */
  season = 0;
  /** 天氣轉換的程度，避免突然變化 */
  private haze = { near: 42, far: 78, dim: 1 };
  /** 極端天氣的染色：酸雨偏綠、沙塵暴偏黃、寒流偏藍 */
  /** 血月 */
  blood = false; private bloodK = 0;
  private stain = { c: new THREE.Color('#fff'), k: 0 };
  private rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#b4cfe2', transparent: true, opacity: 0.5 }));
  private snow = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#ffffff', size: 0.22, transparent: true, opacity: 0.9 }));
  private drops = Array.from({ length: 320 }, () => ({ x: Math.random() * 48, y: Math.random() * 15, z: Math.random() * 44 }));
  /** 雨雪跟著鏡頭移動，超出範圍的從另一側補回 */
  setWeather(w: Weather, dt: number, snap = false) {
    const [near, far, dim] = w === 'fog' ? [19, 39, 0.8] : w === 'sand' ? [13, 31, 0.78] : w === 'rain' ? [34, 66, 0.62] : w === 'acid' ? [28, 58, 0.62] : w === 'freeze' ? [24, 50, 0.78] : w === 'snow' ? [30, 60, 0.85] : [42, 78, 1], k = snap ? 1 : 1 - Math.exp(-dt * 1.2), h = this.haze;
    h.near += (near - h.near) * k; h.far += (far - h.far) * k; h.dim += (dim - h.dim) * k;
    const st = STAINS[w]; if (st) this.stain.c.set(st); this.stain.k += ((st ? 0.6 : 0) - this.stain.k) * k;
    this.drift(dt);
    const fog = this.scene.fog as THREE.Fog; fog.near = h.near * this.zoom; fog.far = h.far * this.zoom;
    const wet = w === 'rain' || w === 'acid', dust = w === 'sand';
    this.rain.visible = wet; this.snow.visible = w === 'snow' || w === 'freeze' || dust;
    if (!this.rain.visible && !this.snow.visible) return;
    (this.rain.material as THREE.LineBasicMaterial).color.set(w === 'acid' ? '#a8e05a' : '#b4cfe2'); (this.snow.material as THREE.PointsMaterial).color.set(dust ? '#d8b070' : '#ffffff');
    const step = wet ? 2 : 1, attr = (wet ? this.rain : this.snow).geometry.attributes.position as THREE.BufferAttribute, wrap = (v: number, c: number, n: number) => c - n / 2 + (((v - c) % n) + n) % n;
    this.drops.forEach((d, i) => {
      d.y -= dt * (wet ? 24 : dust ? 1.2 : w === 'freeze' ? 5 : 2.6); if (d.y < 0) d.y += 15;
      if (dust) d.x += dt * (15 + i % 7); else if (!wet) d.x += Math.sin(d.y + i) * dt * 0.8 + (w === 'freeze' ? dt * 7 : 0);
      const x = wrap(d.x, this.focus.x, 48), z = wrap(d.z, this.focus.z, 44);
      attr.setXYZ(i * step, x, d.y, z); if (wet) attr.setXYZ(i * 2 + 1, x + 0.06, d.y + 0.8, z);
    });
    attr.needsUpdate = true;
  }
  /** 世界觀的色調與漂浮光點；depth 為轉變程度 */
  private tone: { w: WorldId; depth: number } = { w: 'doom', depth: 0 };
  private motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3)), new THREE.PointsMaterial({ size: 0.15, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
  setTone(w: WorldId, depth: number) {
    this.tone = { w, depth };
    this.motes.visible = w !== 'doom'; this.motes.frustumCulled = false;
    if (w !== 'doom') (this.motes.material as THREE.PointsMaterial).color.set(TONES[w].mote);
    if (!this.motes.parent) this.scene.add(this.motes);
    this.paintGround(this.season);
  }
  private drift(dt: number) {
    if (this.tone.w === 'doom') return;
    const a = this.motes.geometry.getAttribute('position') as THREE.BufferAttribute, tech = this.tone.w === 'tech', wrap = (v: number, c: number) => c - 20 + (((v - c + 20) % 40) + 40) % 40, n = Math.round(MOTES * (0.35 + 0.65 * this.tone.depth));
    this.moteT += dt;
    for (let i = 0; i < MOTES; i++) {
      const p = i * 12.9898, y = i >= n ? -9 : ((i * 0.37 + this.moteT * (tech ? 0.9 : 0.28) * (0.6 + (i % 5) * 0.2)) % 5.5) + 0.2;
      a.setXYZ(i, wrap(p + (tech ? 0 : Math.sin(this.moteT * 0.5 + i) * 1.6), this.focus.x), y, wrap(p * 1.7 + (tech ? 0 : Math.cos(this.moteT * 0.4 + i) * 1.6), this.focus.z));
    }
    a.needsUpdate = true;
  }
  private moteT = 0;
  private groundCol: { base: Float32Array; attr: THREE.BufferAttribute } | null = null;
  paintGround(season: number) {
    this.season = season;
    const g = this.groundCol, tint = SEASON_TINT[season];
    if (!g) return;
    const c = new THREE.Color(tint[0]).toArray(), w = this.tone.w, k = w === 'doom' ? 0 : 0.58 * this.tone.depth, d = new THREE.Color(w === 'doom' ? '#fff' : TONES[w].ground).toArray();
    for (let i = 0; i < g.base.length; i++) { const v = g.base[i] + (c[i % 3] - g.base[i]) * tint[1]; g.attr.array[i] = v + (d[i % 3] - v) * k; }
    g.attr.needsUpdate = true;
  }
  /** 村莊的房屋，倒塌時壓扁 */
  houses = new Map<string, THREE.Object3D>();
  /** 各店鋪的投資等級，決定房屋外觀 */
  shopLv: Partial<Record<string, number>> = {};
  drawHouse(h: House) {
    this.houses.get(h.id)?.removeFromParent();
    const o = mesh(houseGeo(h.id, h.w, h.d, this.shopLv[h.id] ?? 0));
    o.position.set(h.x, 0, h.z); this.world.add(o); this.houses.set(h.id, o);
  }
  /** 伸手不見五指的地圖：沒有光源幾乎看不到 */
  private pitch = false;
  private land: RealmLook | null = null;
  buildZone(zone: ZoneId, w: World) {
    this.houses.clear();
    for (const o of this.owned) o.dispose();
    this.owned = [];
    this.world.clear();
    this.art = wantArt(); this.artLook();
    this.pitch = zone === 'tunnel'; this.dark = ZONES[zone].layout === 'cave' || (!!ZONES[zone].up && !ZONES[zone].isle) || !!ZONES[zone].dark || zone === 'maze';
    const land = this.land = w.realm ? REALM_LOOKS[w.realm] : null, theme = land ?? (zone === 'maze' || zone === 'abyss' ? MAZE_LOOKS[w.theme ?? 0] : null);
    const glow = { base: '#ffe2b0', bunker: '#ffdca0', lab: '#8fffd8', subway: '#fff0c8', tunnel: '#ffb870', mall: '#ffd8e8', prison: '#ffdca0', harbor: '#ffe2b0', funpark: '#ffb0e0', institute: '#b0ffe8', pit: '#ffe0a0' } as Record<string, string>;
    for (const l of this.lamps) l.color.set(theme?.lamp ?? (w.fest ? HALLS[w.fest].lamp : undefined) ?? glow[ZONES[zone].layout ?? ''] ?? '#ff9a48');
    const def = ZONES[zone], size = def.half * 2 + 70, seg = 90;
    const g = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2).toNonIndexed();
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
    const a = new THREE.Color(theme?.ground[0] ?? def.ground[0]), b = new THREE.Color(theme?.ground[1] ?? def.ground[1]), c = new THREE.Color();
    for (let i = 0; i < pos.count; i += 3) {
      const x = pos.getX(i), z = pos.getZ(i);
      const n = Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.5 + Math.sin(x * 0.07 + z * 0.11) * 0.4 + ((i * 7919) % 97) / 97 * 0.35;
      c.copy(a).lerp(b, THREE.MathUtils.clamp(0.4 + n * 0.6, 0, 1));
      if (land?.half && x + n * 3 < 0) c.set(land.half.ground[0]).lerp(half2.set(land.half.ground[1]), THREE.MathUtils.clamp(0.4 + n * 0.6, 0, 1));
      const out = Math.max(Math.abs(x), Math.abs(z)) > def.half;
      if (out) c.multiplyScalar(0.62);
      for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
    }
    const attr = new THREE.BufferAttribute(col, 3); g.setAttribute('color', attr);
    this.groundCol = this.dark ? null : { base: col.slice(), attr }; this.paintGround(this.season);
    g.computeVertexNormals();
    const gm = paint(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground');
    const ground = new THREE.Mesh(g, gm);
    ground.receiveShadow = true;
    this.world.add(ground);
    this.owned.push(g, gm);

    // 邊界外的裝飾樹林，讓地圖邊緣清楚可辨
    const trees = new THREE.InstancedMesh(zone === 'snowcamp' ? snowTree() : zone === 'savanna' ? acacia() : nodeGeo(zone === 'quarry' || zone === 'gas' || def.layout === 'cave' ? 'rock' : 'tree'), gmTree, 260);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 260; i++) {
      const side = i % 4, t = (((i * 0.618034) % 1) * 2 - 1) * (def.half + 14), d = def.half + 3 + ((i * 7.31) % 12);
      const [x, z] = side === 0 ? [t, -d] : side === 1 ? [t, d] : side === 2 ? [-d, t] : [d, t];
      const s = seaGap(w, x, z) < 1 ? 0 : 0.9 + ((i * 3.7) % 1) * 0.7;
      m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, i), new THREE.Vector3(s, s, s));
      trees.setMatrixAt(i, m);
    }
    trees.castShadow = true;
    trees.visible = !def.up && !theme && !def.dark;
    this.world.add(trees);
    this.owned.push(trees);
    if (trees.visible && this.tone.w !== 'doom') {
      const marks = new THREE.InstancedMesh(landmarkGeo(this.tone.w), gmTree, 12);
      for (let i = 0; i < 12; i++) {
        const side = i % 4, t = ((i * 0.618034) % 1 * 2 - 1) * def.half * 0.85, d = def.half + 2, [x, z] = side === 0 ? [t, -d] : side === 1 ? [t, d] : side === 2 ? [-d, t] : [d, t];
        marks.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, side === 0 ? 0 : i), new THREE.Vector3(1, 1, 1)));
      }
      marks.castShadow = true; this.world.add(marks); this.owned.push(marks);
    }

    if (w.pond) {
      const pg = new THREE.CircleGeometry(w.pond.r, 22).rotateX(-Math.PI / 2), pm = w.realm ? new THREE.MeshBasicMaterial({ color: POOLS[w.realm], fog: false }) : floorMat('#3d7188');
      const sg = new THREE.CircleGeometry(w.pond.r + 0.8, 22).rotateX(-Math.PI / 2), sm = floorMat(land ? land.ground[1] : '#8d7f5c');
      const pond = new THREE.Mesh(pg, pm), shore = new THREE.Mesh(sg, sm);
      pond.position.set(w.pond.x, 0.05, w.pond.z); shore.position.set(w.pond.x, 0.025, w.pond.z);
      pond.receiveShadow = shore.receiveShadow = true;
      this.world.add(shore, pond);
      if (w.realm) { const rim = mesh(pondRim(w.pond.r, POOLS[w.realm])); rim.position.set(w.pond.x, 0, w.pond.z); this.world.add(rim); }
      this.owned.push(pg, pm, sg, sm);
    }
    if (this.art && w.decor.length) { const o = contacts(w.decor); this.world.add(o); this.owned.push(o); }
    for (const p of w.decor) { const o = mesh(p.t === 'fest' ? festGeo(w.fest!) : p.t === 'gifts' ? giftsGeo(HALLS[w.fest!].goods) : decorGeo(p.t)); o.position.set(p.x, 0, p.z); o.rotation.y = p.rot; this.world.add(o); }
    for (const p of w.stairs ?? []) { const o = mesh(def.layout === 'cave' ? shaftGeo(p.k) : theme ? stairGeo(p.k) : flightGeo(p.k)); o.position.set(p.x, 0, p.z); this.world.add(o); }
    if (def.layout === 'cave' || theme) {
      const at = w.walls.flatMap((r) => Array.from({ length: r.w / CAVE_CELL }, (_, i) => [r.x - r.w / 2 + (i + 0.5) * CAVE_CELL, r.z]));
      const rocks = new THREE.InstancedMesh(caveGeo(), gmTree, at.length);
      at.forEach(([x, z], i) => rocks.setMatrixAt(i, m.makeRotationY((i * 7 % 4) * Math.PI / 2).setPosition(x, 0, z)));
      if (theme) { const c = new THREE.Color(theme.rock), c2 = new THREE.Color(land?.half?.rock ?? theme.rock); at.forEach(([x], i) => rocks.setColorAt(i, x < 0 ? c2 : c)); }
      const tint = MINE_ROCK[zone]; if (tint) { const c = new THREE.Color(tint); at.forEach((_, i) => rocks.setColorAt(i, c)); }
      rocks.castShadow = rocks.receiveShadow = true;
      this.world.add(rocks); this.owned.push(rocks);
    } else if (def.layout === 'village') {
      const path = (x: number, z: number, ww: number, d: number, y: number) => {
        const bg = new THREE.PlaneGeometry(ww, d).rotateX(-Math.PI / 2), bm = floorMat('#9a8560'), o = new THREE.Mesh(bg, bm);
        o.position.set(x, y, z); o.receiveShadow = true; this.world.add(o); this.owned.push(bg, bm);
      };
      path(0, 5, 4, 38, 0.02); path(0, -4.5, 30, 3, 0.025); path(0, 8.2, 30, 3, 0.03);
      const pg = new THREE.CircleGeometry(5, 20).rotateX(-Math.PI / 2), pm = floorMat('#a59272'), plaza = new THREE.Mesh(pg, pm);
      plaza.position.y = 0.035; plaza.receiveShadow = true; this.world.add(plaza); this.owned.push(pg, pm);
      for (const r of w.walls) { const o = mesh(palisade(r.w, r.d)); o.position.set(r.x, 0, r.z); this.world.add(o); }
      for (const h of w.houses ?? []) this.drawHouse(h);
      if (w.casino) { path(-7.4, -9.6, 2.2, 8, 0.022); path(-10, -13.6, 7.4, 1.8, 0.021); const o = mesh(casinoGeo(w.casino.w, w.casino.d)); o.position.set(w.casino.x, 0, w.casino.z); this.world.add(o); }
      if (w.inn) { path(7.4, -9.6, 2.2, 8, 0.022); path(10, -13.6, 7.4, 1.8, 0.021); const o = mesh(innGeo(w.inn.w, w.inn.d)); o.position.set(w.inn.x, 0, w.inn.z); this.world.add(o); }
      if (w.guildhall) { const h = w.guildhall; path(-5.4, 13, 7.4, 3, 0.022); const o = mesh(guildGeo(h.w, h.d)), tag = nameTag('冒險者公會', '#ffe07a'); o.position.set(h.x, 0, h.z); tag.position.set(h.x + 1, 4.6, h.z); this.world.add(o, tag); }
      const bench = w.decor.find((d) => d.t === 'bench');
      if (bench) { const o = nameTag('公共工作台', '#ffd9a0'); o.position.set(bench.x, 2.7, bench.z); this.world.add(o); }
      for (const p of w.stairs ?? []) { const o = nameTag('地下競技場', '#ff9a8a'); o.position.set(p.x, 2.2, p.z); this.world.add(o); }
    } else if (def.layout === 'pit') {
      const slab = (x: number, z: number, ww: number, d: number, color: string, y: number) => {
        const bg = new THREE.PlaneGeometry(ww, d).rotateX(-Math.PI / 2), bm = floorMat(color), o = new THREE.Mesh(bg, bm);
        o.position.set(x, y, z); o.receiveShadow = true; this.world.add(o); this.owned.push(bg, bm);
      };
      const mx = (RING.x0 + RING.x1) / 2, mz = (RING.z0 + RING.z1) / 2;
      slab(0, 0, 38, 38, '#5a5046', 0.02); slab(mx, mz, RING.x1 - RING.x0, RING.z1 - RING.z0, '#c2a26c', 0.03); slab(0, 12, 3, 14, '#7a1f2a', 0.03);
      const g1 = new THREE.RingGeometry(3.4, 3.7, 40).rotateX(-Math.PI / 2), m1 = floorMat('#8a3a2a'), ring = new THREE.Mesh(g1, m1);
      ring.position.set(mx, 0.04, mz); this.world.add(ring); this.owned.push(g1, m1);
      for (const r of w.walls) { const o = mesh(Math.max(Math.abs(r.x), Math.abs(r.z)) > 18 ? siteWall(r.w, r.d, ['#6a5f54', '#8a3a2a', '#4a4138']) : cageWall(r.w, r.d)); o.position.set(r.x, 0, r.z); this.world.add(o); }
    } else if (w.lift) {
      const slab = (x: number, z: number, ww: number, d: number, color: string, y: number) => {
        const bg = new THREE.PlaneGeometry(ww, d).rotateX(-Math.PI / 2), bm = floorMat(color), o = new THREE.Mesh(bg, bm);
        o.position.set(x, y, z); o.receiveShadow = true; this.world.add(o); this.owned.push(bg, bm);
      };
      const lab = def.layout === 'lab';
      if (def.layout === 'base') {
        slab(0, 17, 10, 38, '#4b4c49', 0.02); slab(0, 6, 50, 15, '#54564f', 0.025); slab(0, -15.6, 48, 27.2, '#7c7f74', 0.03); slab(0, -15.6, 5.6, 27, '#696c62', 0.04);
        for (let z = 2; z < 36; z += 4) slab(0, z, 0.3, 2, '#d8b84e', 0.035);
      } else {
        slab(0, 0, 58, 58, lab ? '#717f86' : '#73766c', 0.02); slab(0, lab ? -13 : 0, 5.6, lab ? 32 : 58, lab ? '#5d6b73' : '#62655b', 0.03); slab(0, 0, 58, 5.6, lab ? '#5d6b73' : '#62655b', 0.035);
        for (const s of [-1, 1]) slab(s * 2.5, lab ? -13 : 0, 0.14, lab ? 32 : 58, lab ? '#5fd0b8' : '#d8b84e', 0.045);
        if (lab) { slab(0, 16, 33.6, 25.6, '#59565f', 0.04); slab(0, 16, 12, 12, '#7a4a42', 0.05); slab(0, 16, 10.6, 10.6, '#59565f', 0.055); }
      }
      for (const r of w.walls) { const o = mesh(bunkerWall(r.w, r.d, lab)); o.position.set(r.x, 0, r.z); this.world.add(o); }
      const o = mesh(liftGeo()); o.position.set(w.lift.x, 0, w.lift.z); this.world.add(o);
    } else if (def.layout === 'island') {
      const slab = (x: number, z: number, ww: number, d: number, color: string, y: number) => {
        const bg = new THREE.PlaneGeometry(ww, d).rotateX(-Math.PI / 2), bm = floorMat(color), o = new THREE.Mesh(bg, bm);
        o.position.set(x, y, z); o.receiveShadow = true; this.world.add(o); this.owned.push(bg, bm);
      };
      const disc = (r: number, color: string, y: number) => {
        const bg = new THREE.CircleGeometry(r, 26).rotateX(-Math.PI / 2), bm = floorMat(color), o = new THREE.Mesh(bg, bm);
        o.position.y = y; o.receiveShadow = true; this.world.add(o); this.owned.push(bg, bm);
      };
      disc(17.5, '#a3a868', 0.012); disc(15.5, '#8a9a56', 0.016);
      // 浪花邊緣墊在海面下方，沿著海岸線露出一圈
      for (const r of w.sea!) slab(r.x, r.z, r.w + 1.1, r.d + 1.1, '#b9dcd8', 0.02);
      for (const r of w.sea!) slab(r.x, r.z, r.w, r.d, '#2f7f92', 0.026);
      slab(0, 30, 3, 11, '#8a6a44', 0.05); for (let z = 25; z < 35.5; z += 1.4) slab(0, z, 3, 0.12, '#5f472c', 0.055);
    } else if (w.lair) {
      const look = w.fest ? hallLook(HALLS[w.fest]) : SITE_LOOK[def.layout as SiteId];
      for (const [x, z, ww, d, color, y] of look.slabs) {
        const bg = new THREE.PlaneGeometry(ww, d).rotateX(-Math.PI / 2), bm = floorMat(color), o = new THREE.Mesh(bg, bm);
        o.position.set(x, y, z); o.receiveShadow = true; this.world.add(o); this.owned.push(bg, bm);
      }
      const alt = look.alt, hull = (r: { x: number; z: number }) => !!alt && r.x >= alt.area[0] && r.z >= alt.area[1] && r.x <= alt.area[2] && r.z <= alt.area[3];
      for (const r of w.walls) { const o = mesh(siteWall(r.w, r.d, hull(r) ? alt!.wall : look.wall)); o.position.set(r.x, 0, r.z); this.world.add(o); }
    } else if (w.walls.some((r) => !r.hid)) {
      const slab = (x: number, z: number, ww: number, d: number, color: string, y: number) => {
        const bg = new THREE.PlaneGeometry(ww, d).rotateX(-Math.PI / 2), bm = floorMat(color);
        const o = new THREE.Mesh(bg, bm);
        o.position.set(x, y, z); o.receiveShadow = true;
        this.world.add(o); this.owned.push(bg, bm);
      };
      const upper = def.layout === 'ward', clinic = def.layout === 'hospital' || upper;
      if (upper) {
        slab(0, -8, 42, 40, '#a4b3ae', 0.02); slab(0, -8, 5.6, 39.6, '#8a9e99', 0.03); slab(12, -23, 17.6, 9.6, '#a9a58e', 0.03); slab(-12, -13.5, 17.6, 8.6, '#7fa6a2', 0.03); slab(12, 6.8, 17.6, 10, '#9a8f7c', 0.03);
      } else if (clinic) {
        slab(0, 5, 34, 9.5, '#4b4b4c', 0.02); slab(0, 24, 9, 28, '#454546', 0.02); slab(0, -14, 40, 28, '#a9b8b2', 0.03);
        slab(0, -14, 5.6, 27.6, '#8fa39e', 0.04); slab(11.5, -23, 16.6, 9.6, '#96a0a8', 0.04); slab(-11.5, -23, 16.6, 9.6, '#9fb8b4', 0.04);
      } else { slab(0, 4, 24, 13, '#4b4b4c', 0.02); slab(0, 24, 9, 28, '#454546', 0.02); slab(0, -12, 20, 12, '#8b8272', 0.03); }
      if (!upper) for (let z = 14; z < 38; z += 4) slab(0, z, 0.3, 2, '#c9b25a', 0.03);
      for (const r of w.walls) if (!r.hid) { const o = mesh((clinic ? hospitalWall : stationWall)(r.w, r.d)); o.position.set(r.x, 0, r.z); this.world.add(o); }
      for (const p of w.pumps) { const o = mesh(pumpGeo()); o.position.set(p.x, 0, p.z); this.world.add(o); }
    }
    for (const r of w.walls) if (r.hid) { const o = mesh(ruinWall(r.w, r.d)); o.position.set(r.x, 0, r.z); this.world.add(o); }
    for (const r of w.tunnels ?? []) { const o = mesh(tunnelGeo()); o.position.set(r.x, 0, r.z); this.world.add(o); }
  }

  follow(x: number, z: number, dt: number, snap = false) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 9);
    this.focus.x += (x - this.focus.x) * k; this.focus.z += (z - this.focus.z) * k;
    this.shake = Math.max(0, this.shake - dt * 2);
    const j = () => (Math.random() - 0.5) * this.shake * 0.5;
    const e = snap ? 1 : 1 - Math.exp(-dt * 16); this.now.spin += (this.orbit.spin - this.now.spin) * e; this.now.pitch += (this.orbit.pitch - this.now.pitch) * e;
    const yaw = this.yaw, tip = this.world.visible ? this.now.pitch : PITCH.base, far = Math.hypot(19, 14.5) * this.zoom, back = Math.cos(tip) * far;
    this.camera.position.set(this.focus.x + Math.sin(yaw) * back + j(), Math.sin(tip) * far + j(), this.focus.z + Math.cos(yaw) * back);
    this.camera.lookAt(this.focus.x, 0.6, this.focus.z);
    SEE.value.set(x, 1, z, this.world.visible && !this.stage ? 1 : 0);
    this.sun.target.position.copy(this.focus);
  }
  /** 整體調色與四周壓暗用 CSS 疊加，不增加 3D 負擔 */
  private artLook(on = this.art) { ART.value = on ? (this.quality < 2 ? 1 : 0.5) : 0; document.body.classList.toggle('art', on); document.body.classList.toggle('gloom', on && (this.dark || !!this.land)); }
  setTime(t: number) {
    this.sky(t);
    if (!this.world.visible || this.stage) SEE.value.w = 0;
    // 噩夢試煉會隱藏地圖，這時切回原本畫面
    const on = this.art && (this.world.visible || this.stage);
    if (document.body.classList.contains('art') !== on) this.artLook(on);
    if (on && !this.dark && !this.land) {
      // 太陽壓低、環境光減弱，影子較長；身邊保留一圈暖光。夜晚本來就暗，環境光少減一些
      const day = THREE.MathUtils.clamp(this.sun.intensity / 2, 0, 1);
      this.sun.position.set(this.focus.x - 17, Math.min(this.sun.position.y, 21), this.focus.z + 5);
      this.sun.intensity *= 1.12; this.amb.intensity *= 0.95 - 0.33 * day; this.sun.color.lerp(this.c2.set('#ffcf96'), 0.35 * day);
      this.torch.intensity = Math.max(this.torch.intensity, 9);
      (this.scene.background as THREE.Color).multiplyScalar(0.4); this.scene.fog!.color.multiplyScalar(0.4);
    }
    this.torch.distance = this.lantern ? 22 : 13;
    if (this.lantern) this.torch.intensity *= 2;
  }
  private sky(t: number) {
    if (this.land) {
      const l = this.land;
      this.sun.intensity = l.sunI; this.sun.color.set(l.sun); this.amb.intensity = l.amb; this.torch.intensity = l.torch;
      (this.scene.background as THREE.Color).set(l.sky); this.scene.fog!.color.set(l.sky); this.sun.position.set(this.focus.x - 10, 26, this.focus.z + 9);
      return;
    }
    if (this.dark) {
      this.sun.intensity = 0.2; this.sun.color.set('#8f9bd0'); this.amb.intensity = 0.62; this.torch.intensity = 34;
      (this.scene.background as THREE.Color).set('#08070b'); this.scene.fog!.color.set('#08070b');
      if (this.pitch) { this.sun.intensity = 0.05; this.amb.intensity = this.lantern ? 0.34 : 0.2; this.torch.intensity = this.lantern ? 17 : 9; }
      this.sun.position.set(this.focus.x - 8, 32, this.focus.z + 9);
      return;
    }
    const h = hourOf(t), i = SKY.findIndex((s) => s[0] > h), a = SKY[i - 1], b = SKY[i], k = (h - a[0]) / (b[0] - a[0]);
    const mix = (n: 1 | 2) => a[n] + (b[n] - a[n]) * k;
    this.sun.intensity = mix(1) * this.haze.dim ** 1.5; this.amb.intensity = mix(2) * (0.4 + this.haze.dim * 0.6);
    this.c1.set(a[3]).lerp(this.c2.set(b[3]), k).multiplyScalar(this.haze.dim);
    const tone = this.tone.w === 'doom' ? null : TONES[this.tone.w];
    if (tone) this.c1.lerp(this.c2.set(tone.sky).multiplyScalar(Math.max(this.c1.r, this.c1.g, this.c1.b) * 1.1), 0.7 * this.tone.depth);
    if (this.stain.k > 0.01) this.c1.lerp(this.c2.copy(this.stain.c).multiplyScalar(0.25 + this.haze.dim * Math.min(1, this.sun.intensity / 3)), this.stain.k);
    (this.scene.background as THREE.Color).copy(this.c1); this.scene.fog!.color.copy(this.c1);
    this.sun.color.set(a[4]).lerp(this.c2.set(b[4]), k); if (tone) this.sun.color.lerp(this.c2.set(tone.sun), 0.4 * this.tone.depth);
    this.bloodK += ((this.blood ? 1 : 0) - this.bloodK) * 0.04;
    if (this.bloodK > 0.01) { this.c1.lerp(this.c2.set('#4a0a10'), 0.75 * this.bloodK); (this.scene.background as THREE.Color).copy(this.c1); this.scene.fog!.color.copy(this.c1); this.sun.color.lerp(this.c2.set('#ff4a3a'), 0.85 * this.bloodK); this.sun.intensity += 1.3 * this.bloodK; }
    const ang = ((h - 6) / 14) * Math.PI, day = h > 5.5 && h < 20.2;
    this.sun.position.set(this.focus.x + (day ? Math.cos(ang) * 22 : -12), day ? 12 + Math.max(0, Math.sin(ang)) * 22 : 30, this.focus.z + 9);
    this.torch.intensity = 26 * THREE.MathUtils.clamp((1.3 - mix(1)) / 1, 0, 1);
  }
  /** 螢幕座標投影到指定高度的平面 */
  pick(px: number, py: number, y = 0): THREE.Vector3 {
    this.ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1), this.camera);
    this.plane.constant = -y;
    return this.ray.ray.intersectPlane(this.plane, new THREE.Vector3()) ?? this.focus.clone();
  }
  toScreen(x: number, y: number, z: number): [number, number] {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
  }
  /** 自動模式下，畫面持續太慢時逐級降低畫質 */
  tune(ms: number) {
    // 視窗被遮住時瀏覽器會降到每秒 1 幀左右，不能當成電腦太慢
    if (this.mode !== 'auto' || ms > 500 || this.quality >= LEVELS.length - 1) return;
    this.slowSum += ms; this.slowN++;
    if (this.slowSum < 1500) return;
    const avg = this.slowSum / this.slowN;
    this.slowSum = this.slowN = 0;
    if (tooSlow(avg, this.quality)) { this.quality++; this.applyQuality(); }
  }
  /** 每次畫面更新呼叫一次，統計 FPS */
  tick(now: number) {
    this.frames++;
    if (now - this.fpsAt < 500) return;
    this.fps = Math.round(this.frames * 1000 / (now - this.fpsAt)); this.fpsAt = now; this.frames = 0;
  }
  /** 3D 畫面實際繪製的寬高 */
  get size(): [number, number] { const c = this.renderer.domElement; return [c.width, c.height]; }
  setRes(r: Resolution) {
    this.res = r; localStorage.setItem(RES_KEY, String(r));
    this.slowSum = this.slowN = 0;
    this.applyQuality(); this.render();
  }
  setMode(m: QualityMode) {
    this.mode = m; localStorage.setItem(QUALITY_KEY, m);
    this.quality = startLevel(m); this.slowSum = this.slowN = 0;
    this.applyQuality(); this.render();
  }
  private applyQuality() {
    const l = LEVELS[this.quality], sun = this.sun;
    if (ART.value) ART.value = this.quality < 2 ? 1 : 0.5;
    if (sun.castShadow !== l.shadow > 0) sun.castShadow = l.shadow > 0;
    if (l.shadow && sun.shadow.mapSize.x !== l.shadow) { sun.shadow.mapSize.set(l.shadow, l.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    this.renderer.setPixelRatio(pixelRatio(this.res, innerWidth, innerHeight, devicePixelRatio, l));
    this.renderer.setSize(innerWidth, innerHeight, false);
  }
  render() {
    // 低畫質時白天不計算點光源；整組一起開關，只會有兩種 shader
    const on = this.quality < 2 || this.torch.intensity > 0;
    if (this.torch.visible !== on) { this.torch.visible = on; for (const l of this.lamps) l.visible = on; }
    this.renderer.render(this.scene, this.camera);
  }
}
const MOTES = 140;
const STAINS: Partial<Record<Weather, string>> = { acid: '#7f9a4a', sand: '#c99a58', freeze: '#a8cfe8' };
const TONES: Record<'tech' | 'magic', { sky: string; sun: string; ground: string; mote: string }> = {
  tech: { sky: '#7fd0e8', sun: '#c8f0ff', ground: '#3f7484', mote: '#8ff0ff' }, magic: { sky: '#b48ae8', sun: '#f0c8ff', ground: '#6a4fa6', mote: '#ffd8ff' },
};
/** 各季的地面色調與濃度：春、夏、秋、冬 */
const SEASON_TINT: [string, number][] = [['#ffffff', 0], ['#a39a45', 0.16], ['#9a5f2a', 0.3], ['#c2ccd4', 0.6]];
/** 迷宮每 3 層換一種外觀：岩窟、苔原、冰窖、熔岩、深淵 */
export const MAZE_LOOKS = [
  { ground: ['#4a433c', '#574f46'], rock: '#ffe6c8', lamp: '#ffb060' }, { ground: ['#35462f', '#425638'], rock: '#a8e08a', lamp: '#c8ff7a' },
  { ground: ['#3d5566', '#4c687a'], rock: '#a8dcff', lamp: '#9fe0ff' }, { ground: ['#4a2a22', '#5c3226'], rock: '#ff9a7a', lamp: '#ff6a30' }, { ground: ['#2e2742', '#3a3154'], rock: '#b49cff', lamp: '#b07aff' },
];
/** 礦坑各層的岩壁色調 */
const MINE_ROCK: Partial<Record<ZoneId, string>> = { mine: '#ffe0b4', mine_b2: '#b8d4ff', mine_b3: '#ff9c84' };
interface RealmLook { ground: string[]; rock: string; lamp: string; sky: string; sun: string; sunI: number; amb: number; torch: number; /** 西半邊換成另一種地貌 */ half?: { ground: string[]; rock: string } }
/** 四個異世界：雲海、黃沙、墓原、冰火交界 */
/** 異世界魚池的水色 */
const POOLS: Record<RealmId, string> = { xian: '#5fd8c8', war: '#4f8a9a', dead: '#6a4fd0', ember: '#e8683a' };
const REALM_LOOKS: Record<RealmId, RealmLook> = {
  xian: { ground: ['#6f9a86', '#8fb59a'], rock: '#d8fff0', lamp: '#b8fff0', sky: '#a9cfd2', sun: '#fff4dc', sunI: 1.7, amb: 1.25, torch: 6 },
  war: { ground: ['#8f6a42', '#a37c4e'], rock: '#f0dcc6', lamp: '#ff9a48', sky: '#a8764a', sun: '#ffcf8a', sunI: 1.5, amb: 1, torch: 8 },
  dead: { ground: ['#2c3038', '#383a46'], rock: '#b4a8dc', lamp: '#8fffc8', sky: '#14121f', sun: '#a8a0ff', sunI: 0.55, amb: 0.75, torch: 26 },
  ember: { ground: ['#4a2620', '#5e3024'], rock: '#ff9a7a', lamp: '#ff9a48', sky: '#2a1a22', sun: '#ffc8a0', sunI: 0.9, amb: 0.95, torch: 18, half: { ground: ['#7f9fb2', '#a4c0cf'], rock: '#bfe6ff' } },
};
const half2 = new THREE.Color();
const gmTree = paint(new THREE.MeshLambertMaterial({ vertexColors: true }));

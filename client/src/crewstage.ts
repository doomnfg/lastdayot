import * as THREE from 'three';
import { beastOf, KIN, kinOf } from '../../shared/beast.ts';
import type { Worker } from '../../shared/crew.ts';
import { crewArm, gearOf } from '../../shared/crewgear.ts';
import { RIGHT } from '../../shared/items.ts';
import { outfitOf } from '../../shared/look.ts';
import { MOOD, moodOf } from '../../shared/mood.ts';
import { isNight } from '../../shared/rules.ts';
import type { SaveData } from '../../shared/save.ts';
import { injured } from '../../shared/trips.ts';
import { SEE } from './art.ts';
import { sfx } from './audio.ts';
import { type Actor, box, buildGeo, crewActor, crewOutfit, cyl, geo, mesh, type Pose } from './models.ts';
import { lights, showGl, still } from './pact.ts';
import { touch } from './touch.ts';

/** 同伴頁的全身模型：同一時間只有一個；離開畫面就停止並釋放 */
interface Live { id: number; who: number; a: Actor; scene: THREE.Scene; cam: THREE.PerspectiveCamera; set: THREE.Group; mood: string; dressed: boolean; w: Worker; s: SaveData; hop: number; wave: number; ring: THREE.Mesh }
let live: Live | null = null, host: HTMLElement | null = null, raf = 0, yaw = 0, grab: number | null = null, idle = 0, t = 0;

const put = (g: THREE.Group, geom: THREE.BufferGeometry, x: number, z: number, a = 0, k = 1) => { const m = mesh(geom); m.position.set(x, 0, z); m.rotation.y = a; m.scale.setScalar(k); g.add(m); };
const wood = () => geo('crew:logs', () => [...[[-0.3, 0.13, 0], [0, 0.13, 0], [0.3, 0.13, 0], [-0.15, 0.37, 0], [0.15, 0.37, 0], [0, 0.6, 0]].map(([x, y, z]) => cyl(0.13, 0.13, 1.1, [x, y, z], x === 0 ? '#7a5434' : '#6a4a2e', 9, [Math.PI / 2, 0, 0])), cyl(0.3, 0.34, 0.42, [1.05, 0.21, 0.15], '#7a5434', 12), cyl(0.28, 0.28, 0.02, [1.05, 0.43, 0.15], '#caa268', 12)]);
const planks = () => geo('crew:planks', () => [...[0, 1, 2, 3].map((i) => box(1.3, 0.06, 0.24, [(i % 2) * 0.08, 0.05 + i * 0.07, 0], i % 2 ? '#8d673f' : '#a17a4c', [0, (i - 1) * 0.05, 0])), box(0.42, 0.24, 0.24, [1.05, 0.12, 0.1], '#a83a2e'), box(0.3, 0.04, 0.05, [1.05, 0.29, 0.1], '#33302c')]);
/** 依工作或狀態布置背景 */
function dress(g: THREE.Group, kind: string) {
  g.clear(); const wall = (z = -1.75) => { for (const x of [-3, -1, 1]) put(g, buildGeo('wall', 0), x, z); };
  put(g, geo('crew:floor', () => [cyl(4.6, 4.6, 0.1, [0, -0.06, 0], '#4d4436', 40), cyl(1.05, 1.05, 0.02, [0, 0, 0], '#5f5442', 32)]), 0, 0);
  if (kind === 'cook') { wall(); put(g, buildGeo('kitchen'), -1.15, -1.15); }
  else if (kind === 'gather') { put(g, wood(), -1.25, -1.2, 0.35); put(g, wood(), 1.5, -2, -0.5); }
  else if (kind === 'mend') { wall(); put(g, planks(), -1.3, -0.9, 0.3); put(g, buildGeo('workbench'), 1.25, -1.2); }
  else if (kind === 'rest') { wall(); put(g, buildGeo('bed'), -1.35, -0.9, 0.5); }
  else { wall(-1.5); put(g, planks(), 1.35, -1, -0.4); }
}
const sceneOf = (s: SaveData, w: Worker) => (injured(s, w) ? 'rest' : w.job);
const poseOf = (s: SaveData, w: Worker): Pose | null => (injured(s, w) ? 'sit' : w.food <= 0 ? 'belly' : w.job === 'cook' ? 'wipe' : w.job === 'gather' && !gearOf(w)[RIGHT] ? 'carry' : 'look');
function tool(w: Worker): string { const a = crewArm(w), own = !!w.gear?.some(Boolean); return own || w.job === 'guard' || w.out ? a?.id ?? (kinOf(w) === 'fox' ? 'kin_fox' : 'bow') : w.job === 'gather' ? 'hatchet' : w.job === 'mend' ? 'iron_hammer' : ''; }
function drop() { if (!live) return; live.a.dispose(); live.ring.geometry.dispose(); (live.ring.material as THREE.Material).dispose(); live = null; }

/** 面板關閉：停止更新並釋放模型 */
export function hideCrew() { cancelAnimationFrame(raf); if (host) { const c = host.querySelector('canvas'); if (c) c.remove(); } host = null; drop(); }
/** 把模型放進元素；同一個人只更新裝備與背景，不重建 */
export function showCrew(el: HTMLElement, s: SaveData, w: Worker | null): boolean {
  host = el; if (!w) { drop(); return false; } if (document.getElementById('heir')) return true; // 場景播放中，畫布先留給場景
  let r: THREE.WebGLRenderer; try { r = showGl(); } catch { return false; }
  if (live?.id !== w.id || live.who !== w.who) {
    drop(); const scene = new THREE.Scene(), a = crewActor(w.who), set = new THREE.Group(), k = beastOf(w.who), ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: k ? KIN[k.kin].color : '#ffcf7a', transparent: true, opacity: 0, depthWrite: false }));
    ring.position.y = 0.03; scene.add(...lights(k ? KIN[k.kin].color : '#e8b070'), set, a.root, ring);
    live = { id: w.id, who: w.who, a, scene, set, cam: new THREE.PerspectiveCamera(30, 1, 0.1, 40), mood: '', dressed: false, w, s, hop: 0, wave: moodOf(w) >= MOOD.good ? 2.2 : 0, ring }; yaw = 0.25; idle = 0;
  }
  const l = live!; l.w = w; l.s = s; const kind = sceneOf(s, w), key = `${kind}${isNight(s.time) ? 1 : 0}`;
  if (l.mood !== key) { l.mood = key; dress(l.set, kind); l.scene.background = new THREE.Color(isNight(s.time) ? '#1b1c28' : '#3a352c'); l.scene.fog = new THREE.Fog(l.scene.background.getHex(), 7, 13); }
  if (w.gear || l.dressed) { const { face, color } = crewOutfit(w.who); l.dressed = true; l.a.dress({ ...outfitOf({ equip: gearOf(w), look: { dye: {}, face } }), color }); }
  l.a.hold(w.food <= 0 || injured(s, w) || w.trip ? '' : tool(w)); l.a.root.visible = !w.trip;
  const c = r.domElement;
  if (c.parentElement !== el) {
    el.append(c); c.style.touchAction = 'pan-y';
    c.onpointerdown = (e) => { if (!live) return; grab = e.clientX; c.setPointerCapture(e.pointerId); };
    c.onpointermove = (e) => { if (grab === null) return; yaw += (e.clientX - grab) * 0.012; grab = e.clientX; idle = 4; };
    c.onpointerup = c.onpointercancel = () => { grab = null; };
  }
  cancelAnimationFrame(raf); last = 0; loop(); return true;
}
let last = 0;
function loop() {
  const l = live, el = host; if (!l || !el) return; const c = showGl().domElement;
  if (!el.isConnected || c.parentElement !== el) { if (!document.getElementById('heir')) { drop(); } return; }
  raf = requestAnimationFrame(loop); const now = performance.now(), gap = touch.on ? 48 : 30; if (now - last < gap) return;
  const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.03); last = now; draw(l, el, dt);
}
function draw(l: Live, el: HTMLElement, dt: number) {
  const r = showGl(), w = el.clientWidth, h = el.clientHeight, calm = still(); if (!w || !h) return; t += dt; idle = Math.max(0, idle - dt);
  if (!idle && grab === null && !calm) yaw += (Math.sin(t * 0.45) * 0.38 - Math.atan2(Math.sin(yaw), Math.cos(yaw))) * Math.min(1, dt * 1.6);
  r.setPixelRatio(Math.min(touch.on ? 1.5 : 2, devicePixelRatio)); r.setSize(w, h, false);
  const k = kinOf(l.w), top = k === 'hare' ? 2.45 : 2.25, cam = l.cam; cam.aspect = w / h; cam.position.set(0, 1.45, (top + 0.15) / 2 / Math.tan(Math.PI / 12) * Math.max(1, 0.62 / cam.aspect)); cam.lookAt(0, top / 2 - 0.05, 0); cam.updateProjectionMatrix();
  l.hop = Math.max(0, l.hop - dt); l.wave = Math.max(0, l.wave - dt); l.a.update(calm ? 0 : dt, 0); const pose = poseOf(l.s, l.w);
  if (pose) l.a.act(pose, calm ? 0.6 : t); if (l.wave > 0 && pose !== 'sit') l.a.act('wave', calm ? 0 : t);
  l.a.root.rotation.y = yaw; if (pose !== 'sit') l.a.root.position.y = calm ? 0 : Math.abs(Math.sin(Math.min(1, l.hop) * Math.PI * 2)) * 0.22;
  const g = 1.1 - l.hop; (l.ring.material as THREE.MeshBasicMaterial).opacity = l.hop > 0 ? l.hop * 0.7 : 0; l.ring.scale.setScalar(0.5 + g * 0.9);
  SEE.value.w = 0; r.render(l.scene, cam);
}
/** 換裝、升級、收到料理時的反應 */
export function react(k: 'gear' | 'joy' | 'wave') { if (!live) return; if (k === 'gear') live.a.attack(); else if (k === 'joy') { live.hop = 1.1; live.wave = 1.8; } else live.wave = 1.8; }

/** 分頁上的頭像；同樣的人與頭盔只畫一次 */
const faces = new Map<string, string>();
const faceKey = (w: Worker) => `${w.who}:${w.gear ? w.gear[0]?.id ?? '-' : ''}`;
export const faceOf = (w: Worker) => faces.get(faceKey(w)) ?? '';
export function drawFaces(l: Worker[]) {
  if (document.getElementById('heir')) return;
  const need = l.filter((w) => !faces.has(faceKey(w))); if (!need.length) return; let r: THREE.WebGLRenderer; try { r = showGl(); } catch { return; }
  const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 10); r.setPixelRatio(1); r.setSize(112, 112, false);
  for (const w of need) {
    const scene = new THREE.Scene(), a = crewActor(w.who), k = beastOf(w.who), y = a.root.scale.y; scene.background = new THREE.Color(k ? '#2c2436' : '#3b3529'); scene.add(...lights(k ? KIN[k.kin].color : '#e8b070'), a.root); a.root.rotation.y = 0.35;
    if (w.gear) { const { face, color } = crewOutfit(w.who); a.dress({ ...outfitOf({ equip: gearOf(w), look: { dye: {}, face } }), color }); }
    const up = k?.kin === 'hare' ? 0.16 : k ? 0.05 : 0; a.update(0, 0); cam.position.set(0, (1.72 + up) * y, 2.05 + up * 2.6); cam.lookAt(0, (1.68 + up) * y, 0); SEE.value.w = 0; r.render(scene, cam); faces.set(faceKey(w), r.domElement.toDataURL('image/png')); a.dispose();
  }
}

/** 心事場景：上下黑邊、逐句顯示，可以略過 */
export function playTale(who: number, name: string, lines: [string, string][], ok: string, end: () => void): boolean {
  let r: THREE.WebGLRenderer; try { r = showGl(); } catch { return false; }
  const calm = still(), b = beastOf(who), color = b ? KIN[b.kin].color : '#ffcf7a', scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, 0.1, 60), a = crewActor(who), set = new THREE.Group(), fire = new THREE.PointLight('#ff9a48', 26, 11);
  scene.background = new THREE.Color('#14121a'); scene.fog = new THREE.Fog('#14121a', 6, 15); fire.position.set(-1, 0.9, 0.7); scene.add(...lights(color), set, a.root, fire);
  put(set, geo('crew:yard', () => [cyl(9, 9, 0.1, [0, -0.06, 0], '#3a3428', 40)]), 0, 0); put(set, buildGeo('campfire'), -1.15, 0.45); put(set, wood(), -2.6, -1.4, 0.5); for (const x of [-5, -3, -1, 1, 3]) put(set, buildGeo('wall', 0), x, -3); a.root.position.set(0.55, 0, -0.2); a.root.rotation.y = -0.3;
  const el = document.createElement('div'); el.id = 'heir'; el.className = 'tale'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `${name}的心事`); el.style.setProperty('--h', color);
  el.innerHTML = '<i class="lb"></i><i class="lb low"></i><button class="skip" type="button">略過</button><div class="say" aria-live="polite"><strong></strong><p></p><div class="act"></div></div>'; el.prepend(r.domElement); document.body.append(el);
  const q = <T extends HTMLElement>(x: string) => el.querySelector<T>(x)!, text = q('.say p'), act = q('.act'), size = () => { const w = el.clientWidth, h = el.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 50 : 34; cam.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
  let i = -1, full = '', shown = 0, over = false, id = 0, was = performance.now(), sec = 0, near = 0;
  const finish = () => { if (over) return; over = true; cancelAnimationFrame(id); clearInterval(type); removeEventListener('resize', size); removeEventListener('keydown', key, true); el.remove(); a.dispose(); end(); };
  const say = (n: number) => { i = n; const [x, y] = lines[i]; q('.say strong').textContent = x; q('.say strong').hidden = !x; el.classList.toggle('tell', !x); full = y; shown = calm ? y.length : 0; text.textContent = y.slice(0, shown); if (i < lines.length - 1) act.innerHTML = '<small>點一下繼續 ▼</small>'; else { act.innerHTML = ''; q('.skip').hidden = true; const o = document.createElement('button'); o.type = 'button'; o.className = 'main'; o.textContent = ok; o.onclick = (e) => { e.stopPropagation(); finish(); }; act.append(o); o.focus(); } };
  const next = () => { if (shown < full.length) { shown = full.length; text.textContent = full; } else if (i < lines.length - 1) { sfx.tick(); say(i + 1); } };
  const key = (e: KeyboardEvent) => { e.stopImmediatePropagation(); if (e.key === 'Tab') return; if (i === lines.length - 1 && (e.key === 'Enter' || e.key === ' ') && shown >= full.length) return; e.preventDefault(); if (e.repeat) return; if (e.key === 'Escape') { if (i < lines.length - 1) { say(lines.length - 1); shown = full.length; text.textContent = full; } else finish(); } else if (e.key === ' ' || e.key === 'Enter' || e.code === 'KeyE') next(); };
  addEventListener('keydown', key, true); el.onclick = next; q('.skip').onclick = (e) => { e.stopPropagation(); say(lines.length - 1); shown = full.length; text.textContent = full; };
  const type = window.setInterval(() => { if (shown < full.length) { shown++; text.textContent = full.slice(0, shown); } }, 34);
  const frame = () => { if (over) return; id = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - was) / 1000); was = now; sec += dt; a.update(calm ? 0 : dt, 0); a.act('look', calm ? 0 : sec); near += ((i > 0 ? 1 : 0) - near) * (calm ? 1 : Math.min(1, dt * 1.4)); const tall = cam.aspect < 1; cam.position.set((calm ? 0 : Math.sin(sec * 0.35) * 0.12) - 0.2, 1.6, 5.6 - near * (tall ? 0.6 : 1.5)); cam.lookAt(tall ? 0.25 : 0, tall ? 0.8 : 1, 0); fire.intensity = calm ? 26 : 25 + Math.sin(sec * 9) * 4 + Math.sin(sec * 23) * 2; SEE.value.w = 0; r.render(scene, cam); };
  say(0); frame(); return true;
}

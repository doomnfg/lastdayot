import * as THREE from 'three';
import { hallAt } from '../../shared/townmap.ts';
import { SEE } from './art.ts';
import { sfx } from './audio.ts';
import { Fireworks } from './festival.ts';
import { Actor, box, cyl, geo, mesh } from './models.ts';
import { plaque, SIGN_AT, wanShell } from './wanart.ts';

/** 萬寶閣開張：揭匾、煙火與阿滿的幾句話。只播一次，可以略過 */
const LINES: [string, string, 'far' | 'sign' | 'face'][] = [
  ['', '鷹架拆下的那天，半座河谷城的人都擠到了門口。', 'far'],
  ['掌櫃・阿滿', '「以前我開的是花店。後來花沒了，就賣大家活下去要用的東西。」', 'face'],
  ['', '阿滿拉住紅綢，深吸一口氣。', 'sign'],
  ['掌櫃・阿滿', '「門口這些花，是你陪我一起種回來的。這塊匾，也該由你看著掛上去。」', 'face'],
  ['掌櫃・阿滿', '「從今天起，這裡叫萬寶閣。你是第一位貴客，請進。」', 'far'],
];
let gl: THREE.WebGLRenderer | null = null;
/** 無法建立畫面時回傳 false */
export function playWan(end: () => void): boolean {
  try { gl ??= new THREE.WebGLRenderer({ antialias: true }); } catch { return false; }
  const r = gl, h = hallAt('store'), z = h.d / 2, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 90), me = new Actor('wankeep'), shows = [new Fireworks(), new Fireworks()], sign = plaque(), sky = new THREE.Group();
  scene.background = new THREE.Color('#1a1730'); scene.fog = new THREE.Fog('#241d3a', 24, 60);
  const warm = new THREE.DirectionalLight('#ffd9a0', 2.1), cool = new THREE.DirectionalLight('#8f9cff', 0.9), lamp = new THREE.PointLight('#ffb060', 26, 14); warm.position.set(5, 9, 12); cool.position.set(-6, 8, -4); lamp.position.set(0, 2.6, z + 2.6);
  const cloth = mesh(geo('wan:cloth', () => [box(SIGN_AT.w + 0.36, SIGN_AT.h + 0.34, 0.06, [0, 0, 0], '#c22a2a'), ...[-1, -0.5, 0, 0.5, 1].map((k) => box(0.1, SIGN_AT.h + 0.34, 0.09, [k * 1.3, 0, 0], '#a01f22')), cyl(0.26, 0.26, 0.12, [0, 0.1, 0.06], '#ffd76a', 12, [Math.PI / 2, 0, 0])]));
  const ground = mesh(geo('wan:ground', () => [cyl(22, 22, 0.2, [0, -0.1, 4], '#5a5450', 40), box(5, 0.02, 16, [0, 0.02, z + 9], '#7a7268')]));
  sign.position.z += z; cloth.position.set(0, SIGN_AT.y, z + 0.6); me.root.position.set(1.75, 0.02, z + 2.1); me.root.rotation.y = 0.1; scene.add(new THREE.HemisphereLight('#b8b0e0', '#4a3a34', 1.35), warm, cool, lamp, ground, mesh(wanShell(h)), sign, cloth, me.root, sky);
  const el = document.createElement('div'); el.id = 'heir'; el.className = 'wan'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '萬寶閣開張'); el.style.setProperty('--h', '#ffd76a');
  el.innerHTML = '<i class="lb"></i><i class="lb low"></i><button class="skip" type="button">略過</button><div class="say" aria-live="polite"><strong></strong><p></p><div class="act"></div></div>'; el.prepend(r.domElement); document.body.append(el);
  const q = <T extends HTMLElement>(x: string) => el.querySelector<T>(x)!, name = q('.say strong'), text = q('.say p'), act = q('.act');
  const size = () => { const w = el.clientWidth, t = el.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, t, false); cam.aspect = w / t; cam.fov = w < t ? 62 : 40; cam.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
  const VIEW = { far: [[-6.5, 2.9, z + 17], [0, 4.1, z - 1]], sign: [[-1.1, 2.5, z + 5], [0, 2.9, z]], face: [[0.7, 1.75, z + 5], [1.45, 1.35, z + 2]] } as const, eye = new THREE.Vector3(-9, 5, z + 17), look = new THREE.Vector3(0, 3, 0), a = new THREE.Vector3(), b = new THREE.Vector3();
  let step = -1, full = '', shown = 0, t = 0, fall = -1, over = false, lit = false, id = 0, last = performance.now();
  const finish = () => { if (over) return; over = true; cancelAnimationFrame(id); clearInterval(type); removeEventListener('resize', size); removeEventListener('keydown', key, true); shows.forEach((x) => x.clear()); me.dispose(); sign.geometry.dispose(); el.remove(); r.renderLists.dispose(); end(); };
  const next = () => {
    if (shown < full.length) { shown = full.length; text.textContent = full; return; } if (++step >= LINES.length) return finish();
    const [n, x] = LINES[step]; name.textContent = n; name.hidden = !n; el.classList.toggle('tell', !n); full = x; shown = calm ? x.length : 0; text.textContent = x.slice(0, shown); act.innerHTML = `<small>點一下${step === LINES.length - 1 ? '走進萬寶閣' : '繼續'} ▼</small>`;
    if (LINES[step][2] === 'sign') { fall = 0; sfx.fanfare(); } else sfx.tick();
  };
  const key = (e: KeyboardEvent) => { e.stopImmediatePropagation(); if (e.key === 'Tab') return; e.preventDefault(); if (e.repeat) return; if (e.key === 'Escape') finish(); else if (e.key === ' ' || e.key === 'Enter' || e.code === 'KeyE') next(); };
  addEventListener('keydown', key, true); el.onclick = next; q<HTMLButtonElement>('.skip').onclick = (e) => { e.stopPropagation(); finish(); };
  const type = window.setInterval(() => { if (shown < full.length) { shown++; text.textContent = full.slice(0, shown); } }, 34);
  const frame = () => {
    if (over) return; id = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; me.update(dt, 0);
    const v = VIEW[LINES[Math.max(0, Math.min(step, LINES.length - 1))][2]], tall = cam.aspect < 1; a.set(...(v[0] as unknown as THREE.Vector3Tuple)); b.set(...(v[1] as unknown as THREE.Vector3Tuple)); if (tall) b.y -= 0.5; if (!calm) a.x += Math.sin(t * 0.3) * 0.3; const k = calm ? 1 : 1 - Math.exp(-dt * 1.8); eye.lerp(a, k); look.lerp(b, k); cam.position.copy(eye); cam.lookAt(look);
    if (fall >= 0) fall += dt; const f = Math.max(0, fall - 0.5); cloth.visible = fall < 0 || (f < 1.3 && !calm); cloth.position.y = SIGN_AT.y - f * f * 2.6; cloth.position.z = z + 0.6 + f * 0.5; cloth.rotation.z = f * 0.35;
    const fire = (on: boolean, d: number) => shows.forEach((x, i) => x.update(sky, on, i ? 10 : -10, 2, d)); if (!calm) fire(fall > 0.5, dt); else if (fall > 0.5 && !lit) { lit = true; for (let i = 0; i < 46; i++) fire(true, 0.05); } // 減少動態時只留一幅靜止的煙火 sky.position.y = 4; lamp.intensity = 26 + (fall > 0 ? 10 : 0);
    SEE.value.w = 0; r.render(scene, cam);
  };
  next(); frame(); return true;
}

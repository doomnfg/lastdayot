import * as THREE from 'three';
import { beastOf, KIN, PACT } from '../../shared/beast.ts';
import { SEE } from './art.ts';
import { sfx } from './audio.ts';
import { box, crewActor, cyl, geo, ico, mesh, type Part } from './models.ts';

/** 獸人的展示畫面與「契約」場景；兩者不會同時出現，共用一個繪圖器 */
let gl: THREE.WebGLRenderer | null = null;
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** 同伴展示、契約與心事場景共用的繪圖器；同一時間只有一個畫面使用 */
export const showGl = () => (gl ??= new THREE.WebGLRenderer({ antialias: true }));
export const lights = (color: string) => { const a = new THREE.DirectionalLight('#ffe2b8', 2.4), b = new THREE.DirectionalLight(color, 1.6); a.position.set(3, 6, 5); b.position.set(-3, 4, -6); return [new THREE.HemisphereLight('#c8b8d8', '#5a3a2c', 1.5), a, b]; };
/** 在元素裡放一個會慢慢轉身的模型；元素離開畫面時自動停止 */
export function kinView(host: HTMLElement, who: number): void {
  const b = beastOf(who); if (!b) return; try { gl ??= new THREE.WebGLRenderer({ antialias: true }); } catch { return; }
  const r = gl, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 30), a = crewActor(who), floor = mesh(geo('kin:stand', () => [cyl(0.85, 0.95, 0.14, [0, -0.07, 0], '#5a2f3a', 24), cyl(0.87, 0.87, 0.03, [0, -0.01, 0], '#c9a24a', 24)]));
  scene.background = new THREE.Color('#1d1420'); scene.add(...lights(KIN[b.kin].color), floor, a.root); cam.position.set(0, 1.45, 5.3); cam.lookAt(0, 1.06, 0); host.textContent = ''; host.append(r.domElement);
  let last = performance.now(), t = 0; const calm = still();
  const frame = () => {
    if (!host.isConnected || r.domElement.parentElement !== host) { a.dispose(); return; }
    requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    a.root.rotation.y = calm ? 0.4 : Math.sin(t * 0.55) * 0.95; a.update(dt, 0); SEE.value.w = 0; r.render(scene, cam);
  }; frame();
}

const sheet = (half: 0 | 1 | -1): Part[] => half === 0 ? [box(0.9, 1.2, 0.03, [0, 0, 0], '#efe0b8'), ...[0.4, 0.26, 0.12, -0.02, -0.16].map((y, i) => box(i % 2 ? 0.5 : 0.64, 0.035, 0.01, [i % 2 ? -0.07 : 0, y, 0.02], '#6a5438')), cyl(0.11, 0.11, 0.03, [0.2, -0.4, 0.025], '#b8322c', 14, [Math.PI / 2, 0, 0]), box(0.98, 0.09, 0.09, [0, 0.62, 0], '#8a5a30'), box(0.98, 0.09, 0.09, [0, -0.62, 0], '#8a5a30')]
  : [box(0.44, 1.2, 0.03, [half * 0.23, 0, 0], '#efe0b8', [0, 0, half * 0.03]), ...[0.4, 0.2, 0, -0.2].map((y) => box(0.26, 0.035, 0.01, [half * 0.24, y, 0.02], '#6a5438')), ...[0.45, 0.15, -0.15, -0.45].map((y) => box(0.1, 0.1, 0.028, [half * 0.02, y, 0], '#efe0b8', [0, 0, 0.785])), box(0.49, 0.09, 0.09, [half * 0.245, 0.62, 0], '#8a5a30'), box(0.49, 0.09, 0.09, [half * 0.245, -0.62, 0], '#8a5a30')];
const hall = (): Part[] => [cyl(8, 8, 0.2, [0, -0.1, 0], '#4a3028', 40), cyl(2.7, 2.7, 0.02, [0, 0.01, 0.4], '#6a1f2c', 36), box(14, 5, 0.3, [0, 2.4, -5], '#3a2228'), ...[-6, -4, -2, 2, 4, 6].map((x) => box(1, 4.6, 0.26, [x, 2.3, -4.75], '#7a2434')), box(14, 0.6, 0.5, [0, 4.5, -4.6], '#8a2c3c'), box(14, 0.12, 0.54, [0, 4.17, -4.58], '#c9a24a'), box(1.9, 2.8, 0.2, [0, 1.4, -4.6], '#8fb8d8'),
  ...([[-3.6, -2.6, 1.1], [-4.5, -1.5, 0.8], [3.8, -2.4, 1.2], [4.6, -1, 0.75], [3.5, -3.5, 0.9]] as const).flatMap(([x, z, k]) => [box(k, k, k, [x, k / 2, z], '#7a5434'), box(k + 0.04, 0.1, k + 0.04, [x, k * 0.8, z], '#4a3424'), box(k + 0.04, 0.1, k + 0.04, [x, k * 0.2, z], '#4a3424')]),
  ...[-2.7, 2.7].flatMap((x) => [cyl(0.05, 0.1, 2.3, [x, 1.15, -1.7], '#4a4038', 7), ico(0.2, [x, 2.45, -1.7], '#ffcf7a'), cyl(0.02, 0.26, 0.16, [x, 2.68, -1.7], '#33302c', 7)])];

/** 標下之後：保留契約，或撕毀契約讓對方自由。pick 會立刻存檔；無法建立畫面時回傳 false */
export function playPact(who: number, pick: (free: boolean) => void, end: () => void): boolean {
  const b = beastOf(who); if (!b) return false; try { gl ??= new THREE.WebGLRenderer({ antialias: true }); } catch { return false; }
  const r = gl, k = KIN[b.kin], calm = still(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.1, 60), a = crewActor(who), whole = mesh(geo('pact:0', () => sheet(0))), torn = ([-1, 1] as const).map((n) => mesh(geo(`pact:${n}`, () => sheet(n))));
  scene.background = new THREE.Color('#1a1016'); scene.fog = new THREE.Fog('#2a181e', 9, 22); scene.add(...lights(k.color), mesh(geo('pact:hall', hall)), a.root, whole, ...torn); a.root.position.set(0.55, 0, -0.5); a.root.rotation.y = -0.15; torn.forEach((x) => { x.visible = false; });
  const N = 60, pos = new Float32Array(N * 3), dust = new THREE.BufferGeometry(), dm = new THREE.PointsMaterial({ color: k.color, size: 0.07, transparent: true, opacity: 0, depthWrite: false }); dust.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const motes = new THREE.Points(dust, dm); motes.frustumCulled = false; scene.add(motes);
  const el = document.createElement('div'); el.id = 'heir'; el.className = 'pact'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', `${b.name}的契約`); el.style.setProperty('--h', k.color);
  el.innerHTML = '<i class="lb"></i><i class="lb low"></i><button class="skip" type="button">略過</button><div class="flash"></div><div class="say" aria-live="polite"><strong></strong><p></p><div class="act"></div></div>'; el.prepend(r.domElement); document.body.append(el);
  const q = <T extends HTMLElement>(x: string) => el.querySelector<T>(x)!, name = q('.say strong'), text = q('.say p'), act = q('.act'), skip = q<HTMLButtonElement>('.skip');
  const size = () => { const w = el.clientWidth, h = el.clientHeight; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 56 : 38; cam.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
  const lines: [string, string][] = [['', `布幕後面，拍賣官賽蓮把契約交到你手上。${b.name}站在那裡，看著你。`], [`${k.icon} ${b.name}`, b.plea]];
  let step = -1, full = '', shown = 0, state: 'talk' | 'ask' | 'done' = 'talk', rip = -1, over = false, id = 0, last = performance.now(), t = 0, near = 0;
  const speak = (n: string, x: string) => { name.textContent = n; name.hidden = !n; el.classList.toggle('tell', !n); full = x; shown = calm ? x.length : 0; text.textContent = x.slice(0, shown); act.innerHTML = '<small>點一下繼續 ▼</small>'; };
  const finish = () => { if (over) return; over = true; cancelAnimationFrame(id); clearInterval(type); removeEventListener('resize', size); removeEventListener('keydown', key, true); el.remove(); a.dispose(); dust.dispose(); dm.dispose(); end(); };
  const choose = (free: boolean) => {
    if (state !== 'ask') return; state = 'done'; pick(free); el.classList.remove('ask');
    if (free) { rip = 0; sfx.rare(); speak(`${k.icon} ${b.name}`, '「……你花了那麼多金幣，就為了撕掉它？」\n對方沉默了一會，跟在你身後走出布幕。「那我自己決定。我跟你走。」'); } else { sfx.pick(); speak(`${k.icon} ${b.name}`, '「明白了。契約上寫什麼，我就做什麼。」'); }
    act.innerHTML = ''; const x = document.createElement('button'); x.className = 'main'; x.textContent = '一起回避難所'; x.onclick = (e) => { e.stopPropagation(); finish(); }; act.append(x); x.focus();
  };
  const ask = () => {
    if (state !== 'talk') return; state = 'ask'; step = lines.length; speak('', '契約在你手上。你要怎麼做？'); shown = full.length; text.textContent = full; skip.hidden = true; el.classList.add('ask'); act.innerHTML = '';
    for (const [free, h, d] of [[true, '撕毀契約', `讓對方自由。${b.name}會以夥伴的身分留下，初始心情 ${PACT.free}，可以談心事並學會「${k.art.name}」。不能改回契約。`], [false, '保留契約', `立刻聽令，傷害 +${PACT.dmg * 100}%；心情最高 ${PACT.mood}，沒有故事與專屬技能。之後隨時可以撕毀。`]] as const) { const x = document.createElement('button'); x.type = 'button'; x.className = free ? 'main' : ''; x.innerHTML = `<b>${h}</b><small>${d}</small>`; x.onclick = (e) => { e.stopPropagation(); choose(free); }; act.append(x); }
  };
  const next = () => { if (state !== 'talk') { if (shown < full.length) { shown = full.length; text.textContent = full; } return; } if (shown < full.length) { shown = full.length; text.textContent = full; return; } if (++step >= lines.length) return ask(); sfx.tick(); speak(...lines[step]); };
  const key = (e: KeyboardEvent) => { e.stopImmediatePropagation(); if (e.key === 'Tab') return; if (state === 'talk') { e.preventDefault(); if (e.repeat) return; if (e.key === 'Escape') ask(); else if (e.key === ' ' || e.key === 'Enter' || e.code === 'KeyE') next(); } else if (e.key !== 'Enter' && e.key !== ' ') e.preventDefault(); };
  addEventListener('keydown', key, true); el.onclick = next; skip.onclick = (e) => { e.stopPropagation(); ask(); };
  const type = window.setInterval(() => { if (shown < full.length) { shown++; text.textContent = full.slice(0, shown); } }, 34);
  const frame = () => {
    if (over) return; id = requestAnimationFrame(frame); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; a.update(dt, 0);
    near += ((step >= 1 ? 1 : 0) - near) * (calm ? 1 : Math.min(1, dt * 1.6)); const tall = cam.aspect < 1, sway = calm ? 0 : Math.sin(t * 0.4) * 0.1, d = 5.6 - near * (tall ? 0.7 : 1.6); cam.position.set(-0.35 + sway, 1.75, d); cam.lookAt(tall ? 0 : 0.05, tall ? 0.95 : 0.98, -0.5);
    if (rip >= 0) rip += dt; const away = Math.max(0, rip), y = 1.35 + (calm ? 0 : Math.sin(t * 1.5) * 0.04), x0 = tall ? -0.72 : -0.95; whole.visible = rip < 0 && state !== 'done'; whole.position.set(x0, y, 0.35); whole.rotation.y = 0.28;
    torn.forEach((m, i) => { const g = i ? 1 : -1; m.visible = rip >= 0 && rip < 1.6; m.position.set(x0 + g * away * 0.5, y - away * away * 0.55, 0.35); m.rotation.set(away * 0.6, 0.28, g * -away * 0.9); m.scale.setScalar(Math.max(0.01, 1 - Math.max(0, away - 0.9) * 1.4)); });
    dm.opacity = rip >= 0 ? Math.max(0, 0.95 - away * 0.3) : 0; for (let i = 0; i < N; i++) { const q0 = i * 2.4, s = (0.25 + (i % 7) / 6) * Math.min(3, away) * 0.9; pos[i * 3] = x0 + Math.cos(q0) * s + (calm ? 0 : away * 0.35); pos[i * 3 + 1] = y + Math.sin(q0) * s * 0.7 + away * 0.25; pos[i * 3 + 2] = 0.4 + Math.sin(i) * 0.4; } dust.attributes.position.needsUpdate = true;
    SEE.value.w = 0; r.render(scene, cam);
  };
  sfx.portal(); speak(...lines[++step]); frame(); return true;
}

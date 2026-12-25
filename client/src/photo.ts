import * as THREE from 'three';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';

/** 濾鏡：3×3 色彩矩陣加亮度，預覽與輸出使用同一組數值 */
const M = (s: number, r = 1, g = 1, b = 1, add = 0): number[] => { const w = [0.2126, 0.7152, 0.0722], k = [r, g, b]; return k.flatMap((c, i) => [...w.map((v, j) => (v * (1 - s) + (i === j ? s : 0)) * c), 0, add]); };
const FILTERS: [string, number[]][] = [['原色', M(1)], ['暖陽', M(1.08, 1.14, 1.03, 0.86)], ['寒夜', M(0.85, 0.84, 0.98, 1.18)], ['廢土', M(0.55, 1.14, 1.02, 0.8, 0.01)], ['黑白', M(0)], ['老照片', M(0.12, 1.12, 0.98, 0.76, 0.03)], ['鮮豔', M(1.45, 1.03, 1.03, 1.03, -0.01)]];
const POSES: [string, { speed?: number; sneak?: boolean; aim?: boolean; hit?: boolean }][] = [['站立', {}], ['走路', { speed: 2.6 }], ['奔跑', { speed: 6 }], ['蹲低', { sneak: true }], ['瞄準', { aim: true }], ['揮擊', { hit: true }]];

/** 拍照模式：遊戲暫停、隱藏介面，自由轉動鏡頭與角色 */
export function openPhoto(g: Game, name: string, close: () => void) {
  const v = g.view, a = g.actor, cam = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 140), face = a.root.rotation.y, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let yaw = face + 0.5, pitch = 0.22, dist = g.mount.def ? 7.4 : 4.6, high = g.mount.def ? 1.35 : 0.95, pose = 0, look = 0, mark = true, last = performance.now(), hit = false, live = true;
  const bar = document.createElement('div'); bar.id = 'photo';
  bar.innerHTML = `<svg width="0" height="0" aria-hidden="true"><filter id="phf" color-interpolation-filters="sRGB"><feColorMatrix type="matrix"/></filter></svg><div class="tip">拖曳轉動・滾輪或兩指縮放</div><div class="opts"><div class="pick" data-g="pose"></div><div class="pick" data-g="look"></div><label>角色轉身<input type="range" id="phturn" min="-180" max="180" value="0"></label><label>鏡頭高低<input type="range" id="phhigh" min="20" max="260" value="${Math.round(high * 100)}"></label></div><div class="acts"><button id="phmark" aria-pressed="true">署名：開</button><button class="main" id="phshot">📷 拍照</button><button id="phout">離開</button></div><p role="status"></p>`;
  document.body.append(bar); document.body.classList.add('photo'); g.keys.clear();
  const q = <T extends Element>(s: string) => bar.querySelector<T>(s)!, canvas = v.renderer.domElement, say = q<HTMLElement>('p');
  const place = () => { const c = Math.cos(pitch) * dist, x = a.root.position.x, z = a.root.position.z; cam.position.set(x + Math.sin(yaw) * c, high + Math.sin(pitch) * dist, z + Math.cos(yaw) * c); cam.lookAt(x, high, z); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); };
  const draw = () => { place(); v.renderer.render(v.scene, cam); };
  const setLook = () => { q('feColorMatrix').setAttribute('values', [...FILTERS[look][1], 0, 0, 0, 1, 0].join(' ')); canvas.style.filter = look ? 'url(#phf)' : ''; };
  const picks = () => {
    for (const [k, list, now] of [['pose', POSES, pose], ['look', FILTERS, look]] as const) q<HTMLElement>(`[data-g="${k}"]`).innerHTML = list.map(([n], i) => `<button data-i="${i}" class="${i === now ? 'on' : ''}" aria-pressed="${i === now}">${n}</button>`).join('');
    bar.querySelectorAll<HTMLButtonElement>('.pick button').forEach((b) => { b.onclick = () => { const i = Number(b.dataset.i), k = (b.parentElement as HTMLElement).dataset.g!; if (k === 'pose') { pose = i; hit = false; } else { look = i; setLook(); } sfx.tick(); picks(); bar.querySelector<HTMLElement>(`[data-g="${k}"] [data-i="${i}"]`)?.focus(); }; });
  };
  const loop = (now: number) => {
    if (!live) return;
    const dt = Math.min(0.05, (now - last) / 1000), p = POSES[pose][1]; last = now;
    if (p.hit) { if (!hit) { a.attack(); a.update(0.13, 0); hit = true; } } else a.update(still ? 0 : dt, p.speed ?? 0, p);
    draw(); requestAnimationFrame(loop);
  };
  // 拖曳與縮放
  const pts = new Map<number, { x: number; y: number }>(); let gap = 0;
  const zoom = (k: number) => { dist = Math.max(1.3, Math.min(14, dist * k)); };
  const down = (e: PointerEvent) => { e.stopPropagation(); e.preventDefault(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); gap = 0; };
  const move = (e: PointerEvent) => {
    const o = pts.get(e.pointerId); if (!o) return; e.stopPropagation();
    if (pts.size === 1) { yaw -= (e.clientX - o.x) * 0.007; pitch = Math.max(-0.12, Math.min(1.35, pitch + (e.clientY - o.y) * 0.006)); }
    o.x = e.clientX; o.y = e.clientY;
    if (pts.size === 2) { const [m, n] = [...pts.values()], d = Math.hypot(m.x - n.x, m.y - n.y); if (gap) zoom(gap / d); gap = d; }
  };
  const up = (e: PointerEvent) => { pts.delete(e.pointerId); gap = 0; }, wheel = (e: WheelEvent) => { e.preventDefault(); e.stopPropagation(); zoom(1 + Math.sign(e.deltaY) * 0.08); };
  const key = (e: KeyboardEvent) => { e.stopPropagation(); if (e.code === 'Escape') { e.preventDefault(); out(); } };
  const block = (e: Event) => { e.stopPropagation(); };
  const quiet = ['mousedown', 'touchstart', 'touchmove', 'touchend', 'click'] as const;
  const pad = document.createElement('div'); pad.className = 'pad'; bar.prepend(pad);
  pad.addEventListener('pointerdown', (e) => { pad.setPointerCapture(e.pointerId); down(e); }); pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up); pad.addEventListener('wheel', wheel, { passive: false });
  for (const k of quiet) pad.addEventListener(k, block); addEventListener('keydown', key, true);
  const out = () => { live = false; removeEventListener('keydown', key, true); canvas.style.filter = ''; document.body.classList.remove('photo'); bar.remove(); a.root.rotation.y = face; a.update(1, 0); v.render(); close(); };
  const shoot = async () => {
    draw(); // 緊接著讀取畫面，不需要保留繪圖緩衝
    const w = canvas.width, h = canvas.height, c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = w; c.height = h; x.drawImage(canvas, 0, 0);
    if (look) { const d = x.getImageData(0, 0, w, h), p = d.data, m = FILTERS[look][1]; for (let i = 0; i < p.length; i += 4) { const r = p[i], gg = p[i + 1], b = p[i + 2]; for (let k = 0; k < 3; k++) p[i + k] = m[k * 5] * r + m[k * 5 + 1] * gg + m[k * 5 + 2] * b + m[k * 5 + 4] * 255; } x.putImageData(d, 0, 0); }
    if (mark) { const u = Math.max(12, Math.round(Math.min(w, h) * 0.026)); x.textAlign = 'right'; x.shadowColor = '#000c'; x.shadowBlur = u * 0.4; x.fillStyle = '#fff'; x.font = `700 ${u * 1.15}px sans-serif`; x.fillText(name, w - u, h - u * 2.3); x.font = `400 ${u * 0.85}px sans-serif`; x.fillText(`末日黎明・第 ${Math.floor(g.s.time / 1440) + 1} 天・${g.place}`, w - u, h - u); }
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png')); if (!blob) { say.textContent = '無法產生照片'; return; }
    const file = new File([blob], `LDID-${new Date().toISOString().slice(0, 19).replace(/\D/g, '')}.png`, { type: 'image/png' });
    sfx.pick(); bar.classList.remove('flash'); void bar.offsetWidth; bar.classList.add('flash');
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); say.textContent = '照片已送出'; return; } catch (e) { if ((e as Error).name === 'AbortError') { say.textContent = '已取消'; return; } } }
    const u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = file.name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); say.textContent = `已下載 ${file.name}（${w} × ${h}）`;
  };
  q<HTMLElement>('#phout').onclick = out; q<HTMLElement>('#phshot').onclick = () => void shoot();
  q<HTMLElement>('#phmark').onclick = (e) => { mark = !mark; const b = e.currentTarget as HTMLElement; b.textContent = `署名：${mark ? '開' : '關'}`; b.setAttribute('aria-pressed', String(mark)); };
  q<HTMLInputElement>('#phturn').oninput = (e) => { a.root.rotation.y = face + Number((e.target as HTMLInputElement).value) * Math.PI / 180; };
  q<HTMLInputElement>('#phhigh').oninput = (e) => { high = Number((e.target as HTMLInputElement).value) / 100; };
  picks(); setLook(); requestAnimationFrame(loop);
}

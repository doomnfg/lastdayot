import * as THREE from 'three';
import type { Outfit } from '../../shared/look.ts';
import { Actor } from './models.ts';

/** 造型與捏臉的預覽；繪圖環境只建立一次重複使用，可拖曳旋轉 */
let stage: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; me: Actor } | null = null;
let timer = 0, still = 0, yaw = 0;
const VIEW = { body: { h: 0.98, y: 1.5, z: 4.2 }, face: { h: 1.62, y: 1.68, z: 1.55 } };
function open3d() {
  if (stage) return stage;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 220 / 300, 0.1, 20), me = new Actor('player');
  r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(220, 300, false);
  const sun = new THREE.DirectionalLight('#fff2dd', 2.2); sun.position.set(2, 4, 4);
  scene.add(new THREE.HemisphereLight('#dfeaff', '#6a5a48', 1.7), sun, me.root);
  const el = r.domElement; let from: number | null = null;
  el.style.touchAction = 'none'; el.style.cursor = 'grab';
  el.onpointerdown = (e) => { from = e.clientX; el.setPointerCapture(e.pointerId); };
  el.onpointermove = (e) => { if (from === null) return; yaw += (e.clientX - from) * 0.012; from = e.clientX; still = performance.now() + 4000; };
  el.onpointerup = el.onpointercancel = () => { from = null; };
  return (stage = { r, scene, cam, me });
}
/** view 為 body 時全身緩慢旋轉；face 時拉近臉部並微微左右轉 */
export function showDoll(box: HTMLElement, o: Outfit, view: keyof typeof VIEW) {
  const st = open3d(), v = VIEW[view];
  st.me.dress(o); st.cam.position.set(0, v.y, v.z); st.cam.lookAt(0, v.h, 0);
  if (st.r.domElement.parentElement !== box) box.append(st.r.domElement);
  clearInterval(timer);
  let last = performance.now(), t = 0;
  const frame = () => {
    if (!st.r.domElement.isConnected) return clearInterval(timer);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (now > still) { if (view === 'body') yaw += dt * 0.7; else { t += dt; yaw += (Math.sin(t * 0.8) * 0.5 - Math.atan2(Math.sin(yaw), Math.cos(yaw))) * Math.min(1, dt * 4); } }
    st.me.update(dt, 0); st.me.root.rotation.y = yaw; st.r.render(st.scene, st.cam);
  };
  timer = window.setInterval(frame, 40); frame();
}

import * as THREE from 'three';
import { count } from '../../shared/inventory.ts';
import { EQUIP_ORDER, item } from '../../shared/items.ts';
import { COLORS, dye, DYE_NAME, DYE_PARTS, dyePrice, GEARS, outfitOf } from '../../shared/look.ts';
import type { DyePart, Gear } from '../../shared/look.ts';
import { sfx } from './audio.ts';
import { Actor } from './models.ts';
import type { UI } from './ui.ts';
import { modal } from './ui.ts';

/** 預覽畫面；繪圖環境只建立一次重複使用 */
let stage: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; me: Actor } | null = null;
function open3d() {
  if (stage) return stage;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 220 / 300, 0.1, 20), me = new Actor('player');
  r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(220, 300);
  cam.position.set(0, 1.5, 4.2); cam.lookAt(0, 0.98, 0);
  const sun = new THREE.DirectionalLight('#fff2dd', 2.2); sun.position.set(2, 4, 4);
  scene.add(new THREE.HemisphereLight('#dfeaff', '#6a5a48', 1.7), sun, me.root);
  return (stage = { r, scene, cam, me });
}
let timer = 0;
export function outfitPanel(ui: UI) {
  const g = ui.g, s = g.s, st = open3d();
  let part: DyePart = GEARS.find((k) => s.equip[EQUIP_ORDER.indexOf(k)]) ?? 'shirt', last = performance.now();
  clearInterval(timer);
  timer = window.setInterval(() => {
    if (!st.r.domElement.isConnected) return clearInterval(timer);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    st.me.update(dt, 0); st.me.root.rotation.y += dt * 0.7; st.r.render(st.scene, st.cam);
  }, 40);
  const draw = (err = '') => {
    const own = count(s.inv, 'token'), now = s.look?.dye[part], cost = dyePrice(part), worn = (k: DyePart) => (GEARS as DyePart[]).includes(k) ? s.equip[EQUIP_ORDER.indexOf(k as Gear)] : null;
    st.me.dress(outfitOf(s)); g.dress();
    const m = modal(`<div class="card wide outfit"><h2>外觀與染色</h2><div class="cols"><div id="doll"></div><div>
      <div class="opts">${DYE_PARTS.map((k) => `<button data-part="${k}" class="${k === part ? 'on' : ''}">${DYE_NAME[k]}<small>${(GEARS as DyePart[]).includes(k) ? (worn(k) ? item(worn(k)!.id).name : '未裝備') : '免費'}</small></button>`).join('')}</div>
      <div class="dyes">${COLORS.map(([n, c], i) => `<button data-dye="${i}" style="--c:${c}" class="${now === i ? 'on' : ''}" title="${n}" aria-label="${n}" aria-pressed="${now === i}"></button>`).join('')}</div>
      <p>${cost ? `每次染色 ${cost} 代幣（持有 ${own}）。顏色記在部位上，換裝備也會保留。` : '便服與頭髮可以免費更換。'}${part === 'shirt' && worn('body') ? '身體裝備會蓋住上衣。' : ''}</p>
      <p class="err" role="alert">${err}</p><div class="row"><button data-dye="x" ${now === undefined ? 'disabled' : ''}>恢復原色</button><button id="bare">${s.look?.bare ? '顯示頭部裝備' : '隱藏頭部裝備'}</button><button class="main" id="ofok">完成</button></div></div></div></div>`);
    m.querySelector('#doll')!.append(st.r.domElement);
    m.querySelectorAll<HTMLElement>('[data-part]').forEach((b) => { b.onclick = () => { part = b.dataset.part as DyePart; draw(); }; });
    m.querySelectorAll<HTMLElement>('[data-dye]').forEach((b) => { b.onclick = () => {
      const e = dye(s, part, b.dataset.dye === 'x' ? null : Number(b.dataset.dye));
      if (e) sfx.error(); else { sfx.pick(); ui.save(); }
      draw(e ?? '');
    }; });
    m.querySelector<HTMLElement>('#bare')!.onclick = () => { s.look = { dye: {}, ...s.look, bare: !s.look?.bare }; ui.save(); draw(); };
    m.querySelector<HTMLElement>('#ofok')!.onclick = () => ui.closeOutfit();
  };
  draw();
}

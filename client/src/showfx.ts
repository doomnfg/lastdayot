import * as THREE from 'three';
import { isItem, item } from '../../shared/items.ts';
import type { Slot } from '../../shared/inventory.ts';
import { heldGeo, mesh, parcelGeo } from './models.ts';

/** 物品圖示做成的貼圖；emoji 與 SVG 都適用 */
const icons = new Map<string, THREE.Material>();
const plane = new THREE.PlaneGeometry(1, 1);
function iconMat(id: string): THREE.Material {
  let m = icons.get(id);
  if (m) return m;
  const c = document.createElement('canvas'), x = c.getContext('2d')!, src = item(id).icon; c.width = c.height = 128;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (src.startsWith('<svg')) {
    const pic = new Image(), box = /viewBox="0 0 (\d+) (\d+)"/.exec(src), w = Number(box?.[1] ?? 32), h = Number(box?.[2] ?? 24), k = 124 / Math.max(w, h);
    pic.onload = () => { x.drawImage(pic, 64 - w * k / 2, 64 - h * k / 2, w * k, h * k); t.needsUpdate = true; };
    pic.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src.replace(/^<svg [^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 8}" height="${h * 8}">`))}`;
  } else { x.font = '100px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(src, 64, 70); }
  icons.set(id, (m = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.35, side: THREE.DoubleSide })));
  return m;
}
/** 一件展示品，最長的一邊縮放成 size；武器用手持模型，其他用圖示 */
function piece(id: string, size: number, up: boolean): THREE.Object3D {
  const g = heldGeo(id), hold = new THREE.Group();
  if (!g) { const o = new THREE.Mesh(plane, iconMat(id)); o.scale.setScalar(size * (up ? 0.5 : 0.6)); hold.add(o); return hold; }
  g.computeBoundingBox();
  const mid = g.boundingBox!.getCenter(new THREE.Vector3()), all = g.boundingBox!.getSize(new THREE.Vector3()), o = mesh(g), k = size / Math.max(all.x, all.y, all.z);
  o.position.copy(mid).multiplyScalar(-k); o.scale.setScalar(k); hold.add(o);
  hold.rotation.set(0, up ? 0 : Math.PI / 2, 0);
  const turn = new THREE.Group(); turn.add(hold); turn.rotation.z = up ? 0 : 0.55; if (up) { hold.rotation.set(-Math.PI / 2, 0, 0); turn.rotation.y = Math.PI / 2; }
  return turn;
}
/** 輸送帶上的小箱子，上面立著物品圖示 */
export function crate(id: string): THREE.Object3D {
  const o = new THREE.Group(), box = mesh(parcelGeo()), tag = new THREE.Mesh(plane, iconMat(id)); tag.scale.setScalar(0.62); tag.position.y = 0.72; tag.rotation.x = -0.5; o.add(box, tag);
  return o;
}
/** 把放在架上的東西加到家具模型上 */
export function showItems(t: 'stand' | 'trophy', box: Slot[] | undefined, root: THREE.Object3D) {
  (box ?? []).forEach((s, i) => {
    if (!s || !isItem(s.id)) return;
    const o = piece(s.id, t === 'stand' ? 1.75 : 0.82, t === 'stand');
    if (t === 'stand') o.position.set(0, 1.2, 0); else o.position.set(-0.6 + (i % 3) * 0.6, i < 3 ? 1.42 : 0.86, 0.12);
    root.add(o);
  });
}

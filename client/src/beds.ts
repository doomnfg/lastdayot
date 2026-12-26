import { tell } from '../../shared/chat.ts';
import * as THREE from 'three';
import { isBeast, KIN, kinOf } from '../../shared/beast.ts';
import { bedNo, bedOf, bedOwner, bedsIn, giveBed, ME, ownBed } from '../../shared/beds.ts';
import { below } from '../../shared/cellar.ts';
import { crewName } from '../../shared/crew.ts';
import type { Building } from '../../shared/save.ts';
import { sfx } from './audio.ts';
import type { CrewUnit } from './crew.ts';
import type { Game } from './game.ts';
import { nameTag } from './models.ts';
import { passable } from './path.ts';
import { resolve } from './physics.ts';
import { modal } from './ui.ts';
import type { UI } from './ui.ts';

export const bedAt = (b: Building) => ({ x: b.x * 2 + 1, z: b.z * 2 + 1, a: -(b.rot ?? 0) * Math.PI / 2 });
/** 已指定的床才有名牌 */
export function bedTag(g: Game, b: Building) { const n = g.s.visit ? null : bedOwner(g.s, b); if (!n) return null; const t = nameTag(n === '你' ? '你的床' : n, '#ffc2dc'); t.scale.set(2.2, 0.55, 1); t.position.y = 1.35; return t; }
/** 身邊最近的床；不看互動目標，旁邊站著同伴時也按得到 */
export function bedNear(g: Game): Building | null {
  if (g.p.zone !== 'home' || g.s.visit) return null; let best: Building | null = null, bd = 2.3;
  for (const b of g.s.builds) if (b.t === 'bed') { const d = Math.hypot(b.x * 2 + 1 - g.p.x, b.z * 2 + 1 - g.p.z); if (d < bd) { bd = d; best = b; } }
  return best;
}

/** 走到床邊時要站的位置：床的四側中第一個沒有被擋住的地方 */
export function bedSide(g: Game, b: Building): { x: number; z: number } | null {
  const { x, z, a } = bedAt(b), cs = passable(g);
  for (const [dx, dz] of [[1.35, 0], [-1.35, 0], [0, 1.7], [0, -1.7]]) { const p = { x: x + Math.cos(a) * dx + Math.sin(a) * dz, z: z - Math.sin(a) * dx + Math.cos(a) * dz }; if (!resolve(cs, p.x, p.z, 0.36).hit) return p; }
  return null;
}
/** 夜裡分床：有專屬床的睡自己的；公用床留一張給沒有專屬床的玩家，其餘先到先睡。地下室的床走不到，不列入 */
export function shareBeds(g: Game, units: CrewUnit[], night: boolean) {
  if (!night) { for (const u of units) u.wake(); return; }
  const s = g.s, beds = bedsIn(s).filter((b) => !below(b.x)), open = beds.filter((b) => b.by === undefined), keep = ownBed(s, ME) ? 0 : 1;
  for (const u of units) {
    const own = ownBed(s, u.w.id);
    if (!u.sleepy) u.bed = null; else if (own) u.bed = below(own.x) ? null : own; else if (u.bed && !open.includes(u.bed)) u.bed = null;
  }
  for (const u of [...units].sort((a, b) => Number(bedOf(s, b.w) === 'share') - Number(bedOf(s, a.w) === 'share'))) { // 分得到床的人先選，守衛空出來的再給其他人
    if (!u.sleepy || u.bed || ownBed(s, u.w.id)) continue; const left = open.filter((b) => !units.some((x) => x.bed === b)); if (left.length <= keep) break;
    u.bed = left.sort((a, b) => Math.hypot(bedAt(a).x - u.x, bedAt(a).z - u.z) - Math.hypot(bedAt(b).x - u.x, bedAt(b).z - u.z))[0];
  }
}

/** 指定床位：從這張床選人 */
export function openBed(ui: UI, b: Building) {
  const g = ui.g, s = g.s; ui.jobOpen = true; g.paused = true; sfx.open();
  const at = bedAt(b), ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.95, depthTest: false })); ring.position.set(at.x, 0.1, at.z); ring.renderOrder = 4; g.view.world.add(ring);
  g.bedMark = b;
  ui.shut = () => { ring.removeFromParent(); ring.geometry.dispose(); ring.material.dispose(); g.bedMark = null; };
  const draw = (said = '') => {
    const row = (id: number | null, icon: string, name: string, note: string) => `<button class="bedrow ${(b.by ?? null) === id ? 'on' : ''}" data-bed="${id ?? ''}"><b>${icon}</b><span>${name}<small>${note}</small></span></button>`;
    const now = (id: number, share: boolean) => { const o = ownBed(s, id); return o === b ? '就是這張床' : o ? `目前睡 ${bedNo(s, o)} 號床，選了會交換` : share ? '目前睡公用床' : '目前沒有床'; };
    const m = modal(`<div class="card bedcard"><h2>🛏️ ${bedNo(s, b)} 號床：${bedOwner(s, b) ?? '公用床'}</h2><p>指定後只有這個人會睡，其他同伴不會使用；你可以睡任何一張床。</p>${said ? `<p class="ok">${said}</p>` : ''}<div class="bedlist">${row(null, '🌙', '公用床', '沒有專屬床的同伴先到先睡')}${row(ME, '🙂', '你', now(ME, true))}${s.crew.map((w) => row(w.id, isBeast(w) ? KIN[kinOf(w)!].icon : '🧑', crewName(w.who), now(w.id, !!bedOf(s, w)))).join('')}</div><div class="row"><button class="main" id="beddone">完成</button></div></div>`);
    m.querySelectorAll<HTMLElement>('[data-bed]').forEach((x) => { x.onclick = () => { const v = x.dataset.bed!, text = giveBed(s, b, v === '' ? null : Number(v)); if (Number(v)) tell(s, 'bed', { id: Number(v) }); sfx.pick(); for (const o of bedsIn(s)) g.drawBuild(o); ui.save(); draw(text); }; });
    document.getElementById('beddone')!.onclick = () => ui.closeJob();
  };
  draw();
}

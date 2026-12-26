import * as THREE from 'three';
import { killsOf } from '../../shared/codex.ts';
import { bestOf } from '../../shared/fights.ts';
import { item } from '../../shared/items.ts';
import { BOSS_PLANS, planKnown } from '../../shared/learn.ts';
import { charmOf, charmsGot } from '../../shared/charms.ts';
import { formText, PHASES } from '../../shared/phase.ts';
import type { Building, SaveData } from '../../shared/save.ts';
import { BOSSES, figureRank, SHELF } from '../../shared/shelf.ts';
import type { Figure } from '../../shared/shelf.ts';
import { weakIcons, weakKnown, weakText } from '../../shared/weak.ts';
import { foeName } from '../../shared/world.ts';
import { ENEMIES } from '../../shared/zones.ts';
import type { EnemyType } from '../../shared/zones.ts';
import { FACE, where } from './codex.ts';
import { clock, fightBody } from './fightcard.ts';
import { Actor } from './models.ts';

const medal = (r: number) => (r ? `<i class="mk m${r}">${SHELF.name[r - 1]}</i>` : '');
/** 圖鑑的首領分頁 */
export function bossPage(s: SaveData): string {
  const got = BOSSES.filter((t) => killsOf(s, t)), fights = s.fights ?? [];
  const card = (t: EnemyType) => {
    const n = killsOf(s, t), r = figureRank(s, t), next = SHELF.at[r], ph = PHASES[t]!, best = bestOf(s, t, 1) ?? bestOf(s, t), plans = BOSS_PLANS[t] ?? [];
    if (!n) return `<section class="lack"><h3><span>❔</span>？？？</h3><small>出沒：${where(t)}</small></section>`;
    return `<section><h3><span>${FACE[t]}</span>${foeName(t)}${medal(r)}</h3>
      <div class="bnums"><span><small>擊倒</small><b>${n}</b></span><span><small>最快</small><b>${best === undefined ? '－' : clock(best)}</b></span><span><small>雕像</small><b>${next ? `${n}/${next}` : '滿'}</b></span></div>
      <small>出沒：${where(t)}</small><small class="${weakKnown(s, t) ? 'ok' : ''}">${weakKnown(s, t) ? `弱點：${weakIcons(t)} ${weakText(t)}` : '弱點還不清楚'}</small>
      <small><b style="color:${ph.color}">第二階段「${ph.pre}」</b>${ph.move.name}：${formText(t)}</small>
      <div class="bdrops">${ENEMIES[t].drops.map(([id, lo, hi, p]) => `<span title="${item(id).name}">${item(id).icon}<b>${item(id).name}</b><small>${lo === hi ? lo : `${lo}–${hi}`} 個・${Math.round(Math.min(1, p) * 100)}%</small></span>`).join('')}${plans.map((id) => `<span class="${planKnown(s, id) ? 'have' : ''}">${item(id).icon}<b>${item(id).name}</b><small>設計圖${planKnown(s, id) ? '・已學會' : ''}</small></span>`).join('')}${[charmOf(t)].map((id) => (id ? `<span class="${charmsGot(s).includes(id) ? 'have' : 'unseen'}">${item(id).icon}<b>${charmsGot(s).includes(id) ? item(id).name : '？？？'}</b><small>限定護身符</small></span>` : '')).join('')}</div></section>`;
  };
  return `<p>打倒過 <b>${got.length}</b> / ${BOSSES.length} 隻首領。同一隻打倒 ${SHELF.at.join('、')} 次，分別得到${SHELF.name.join('、')}雕像，在避難所蓋「首領收藏架」就能擺出來。掉落機率以普通難度計算，最快時間只算從滿血打到倒下的場次。</p>
    ${fights.length ? `<h3>最近的首領戰</h3><div class="fights">${fights.map((n, i) => `<details ${i ? '' : 'open'}><summary><b>${n.win ? '🏆' : '💀'} ${foeName(n.t)}</b><span>${clock(n.sec)}・每秒 ${Math.round(n.dmg / Math.max(1, n.sec)).toLocaleString()}・第 ${n.day} 天</span></summary>${fightBody(n)}</details>`).join('')}</div>` : '<p class="note">打完一場首領戰，這裡會留下傷害占比與受傷次數，可以拿來比較裝備。</p>'}
    <h3>首領名冊</h3><div class="bosses">${[...got.sort((a, b) => killsOf(s, b) - killsOf(s, a)), ...BOSSES.filter((t) => !killsOf(s, t))].map(card).join('')}</div>`;
}
/** 收藏架的面板 */
export function shelfPanel(s: SaveData, b: Building): string {
  const list = b.who ?? [], got = BOSSES.filter((t) => figureRank(s, t)), locked = !!s.visit;
  return `<div class="job">架上 <b>${list.length}/${SHELF.size}</b> 座${list.length ? `：${list.map(([t, r]) => `${FACE[t]} ${foeName(t)}（${SHELF.name[r - 1]}）`).join('、')}` : ''}<p class="note">打倒 ${SHELF.at.map((n, i) => `${n} 次得到${SHELF.name[i]}`).join('、')}雕像。再打倒幾次，架上的雕像會自動換材質。朋友來參觀也看得到。</p></div>
    <div class="figs">${got.map((t) => { const on = list.some((x) => x[0] === t), r = figureRank(s, t); return `<button data-act="figure" data-v="${t}" class="m${r} ${on ? 'on' : ''}" aria-pressed="${on}" ${locked ? 'disabled' : ''}><b>${FACE[t]}</b><span>${foeName(t)}</span><small>${on ? '擺出中' : SHELF.name[r - 1]}</small></button>`; }).join('') || '<p>還沒有打倒過首領。</p>'}</div>`;
}
const METAL = SHELF.color.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(0.16) }));
const box = new THREE.Box3(), mid = new THREE.Vector3(), all = new THREE.Vector3();
/** 把首領的模型縮成小雕像放到架上 */
export function showFigures(who: Figure[] | undefined, root: THREE.Object3D) {
  (who ?? []).forEach(([t, r], i, l) => {
    const a = new Actor(t, true), o = new THREE.Group(); a.root.traverse((m) => { if (m instanceof THREE.Mesh) { m.material = METAL[r - 1]; m.castShadow = true; } }); a.mat.dispose();
    box.setFromObject(a.root); box.getCenter(mid); box.getSize(all);
    const k = Math.min(0.92 / all.y, 0.6 / Math.max(all.x, 0.1), 0.95 / Math.max(all.z, 0.1)), n = l.length;
    a.root.scale.setScalar(k); a.root.position.set(-mid.x * k, -box.min.y * k, -mid.z * k); o.add(a.root);
    o.position.set((i - (n - 1) / 2) * 0.6, i === (n === 3 ? 1 : 0) && n !== 2 ? 0.86 : 0.72, 0.06); root.add(o);
  });
}

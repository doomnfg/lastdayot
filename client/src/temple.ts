import * as THREE from 'three';
import * as R from '../../shared/rules.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import * as T from '../../shared/town.ts';
import type { Hall } from '../../shared/townmap.ts';
import { sfx } from './audio.ts';
import { GEO } from './bossfx.ts';
import type { Game } from './game.ts';
import { box, cyl, geo, ico } from './models.ts';
import type { Part } from './models.ts';

/** 選中的祝福種類，以及等待確認更換的等級 */
const pick = { k: 0, ask: -1 };
/** 不算祝福時，減傷就已經到上限 */
const full = (s: SaveData) => R.guardAll({ ...s, village: { ...s.village, bless: undefined } }) >= R.GUARD_CAP - 1e-9;
export function templePanel(s: SaveData): string {
  const now = T.blessNow(s), k = pick.k, d = T.BLESS[k], coin = stock(s, 'token'), swap = T.blessSwap(s, k), alms = T.almsOf(s), step = T.almsLv(s), next = T.ALMS[step], from = T.ALMS[step - 1]?.n ?? 0;
  const lvs = T.LEVELS.map((l, i) => {
    if (!d.v[i]) return ''; const why = T.blessLock(s, k, i), price = T.blessPrice(s, k, i), on = now?.k === k && now.lv === i, up = now?.k === k && i > now.lv;
    return `<div class="holylv l${i} ${on ? 'on' : ''} ${why && !on ? 'no' : ''}"><em>${l.icon}</em><div><b>${l.name}</b><small>${d.say(d.v[i])}</small>${i === 3 ? `<small class="top">特別效果：${d.top}</small>` : ''}</div><button data-act="bless" data-v="${i}" class="${why ? '' : 'main'}" ${why || price > coin ? 'disabled' : ''}>${why ?? (pick.ask === i ? '確定更換？' : `${up ? '補差額' : swap ? '更換' : '祈求'}<br>${price ? `🪙 ${price}` : '免費'}`)}</button></div>`;
  }).join('');
  return `<h2>神殿</h2><p class="note">祭司露西亞：「我不能替你走那條路，但可以為你點一盞燈。」　持有 🪙 ${coin.toLocaleString()}</p>
  ${now ? `<div class="job" style="border-color:${now.color}"><b>${now.icon} ${now.name}・${now.grade}</b><p>${now.text}・剩 ${Math.ceil((now.until - s.time) / 6) / 10} 小時（遊戲時間）${now.lv === 3 && now.k === 0 && s.village.bless?.used ? '・免死已經用掉' : ''}</p></div>` : ''}
  <div class="scroll"><div class="holykinds">${T.BLESS.map((b, i) => `<button data-act="blesskind" data-v="${i}" class="${i === k ? 'on' : ''}" style="--c:${b.color}"><em>${b.icon}</em>${b.name}</button>`).join('')}</div>
  ${k === 0 && full(s) ? '<p class="note bad">你的減傷已達上限，守護祝福不會再增加。</p>' : ''}${swap ? `<p class="note">一次只能有一種祝福。更換後，${now!.name}・${now!.grade}會立刻消失，不退費。</p>` : now?.k === k ? '<p class="note">升級同一種只付差額，結束的時間不變。</p>' : ''}
  <div class="holylvs" style="--c:${d.color}">${lvs}</div><p class="note">持續 ${T.blessMin(s) / 60} 小時（遊戲時間），一次一種。</p>
  <h3>香油錢</h3><div class="job almsbox"><b>累計捐獻 🪙 ${alms.toLocaleString()}</b><div class="bar" style="--c:#c9a24a"><i style="width:${next ? ((alms - from) / (next.n - from)) * 100 : 100}%"></i><span>${next ? `再 ${(next.n - alms).toLocaleString()} 金幣：${next.name}` : '神殿已經煥然一新'}</span></div><div class="almsmarks">${T.ALMS.map((a, i) => `<span class="${i < step ? 'got' : ''}">${i < step ? '✔' : '・'} ${a.n.toLocaleString()}：${a.name}與稱號</span>`).join('')}</div>
  <div class="tabs">${T.GIVES.map((n) => `<button data-act="alms" data-v="${n}" ${coin >= n ? '' : 'disabled'}>捐 ${n}</button>`).join('')}</div><small>祈求祝福付的錢也算在內。只影響神殿的陳設與稱號，不會變強。</small></div></div>`;
}
type Out = { err?: string; msgs: string[]; big?: boolean };
export function templeAct(s: SaveData, act: string, v: string): Out | null {
  if (act === 'blesskind') { pick.k = Number(v); pick.ask = -1; return { msgs: [] }; }
  const step = T.almsLv(s), more = () => (T.almsLv(s) > step ? [`香油錢達標：${T.ALMS[T.almsLv(s) - 1].text}`] : []);
  if (act === 'alms') { const err = T.donate(s, Number(v)); return err ? { err, msgs: [] } : { msgs: [`捐了 ${v} 金幣，祭司為你點上一盞燈`, ...more()] }; }
  if (act !== 'bless') return null;
  const lv = Number(v), k = pick.k; if (T.blessSwap(s, k) && pick.ask !== lv && !T.blessLock(s, k, lv)) { pick.ask = lv; return { msgs: [] }; }
  pick.ask = -1; const err = T.bless(s, k, lv, true); return err ? { err, msgs: [] } : { msgs: [`獲得${T.BLESS[k].name}・${T.LEVELS[lv].name}`, ...more()] };
}
/** 香油錢換來的陳設：1 彩繪玻璃、2 加上金色燭台、3 再加上聖像 */
export const templeGeo = (h: Hall, lv: number) => geo(`alms:${lv}`, () => {
  const w = h.w - 0.4, z = -h.d / 2 + 0.32, out: Part[] = [], C = ['#c83a4a', '#3a7ac8', '#e8b83a', '#4aa86a', '#8a5ac8'];
  for (const x of [-w * 0.34, w * 0.34]) { out.push(box(1.3, 1.9, 0.08, [x, 1.75, z], '#3a3228')); for (let i = 0; i < 12; i++) out.push(box(0.36, 0.38, 0.05, [x - 0.4 + (i % 3) * 0.4, 1.05 + Math.floor(i / 3) * 0.46, z + 0.05], C[(i * 3 + Math.floor(i / 3)) % 5])); out.push(cyl(0.26, 0.26, 0.06, [x, 2.78, z + 0.03], '#ffe07a', 12, [Math.PI / 2, 0, 0])); }
  if (lv > 1) for (const x of [-1.05, 1.05]) for (const q of [0.4, 2.2]) out.push(cyl(0.16, 0.22, 0.08, [x, 0.14, q], '#e0b84a', 10), cyl(0.035, 0.035, 1.1, [x, 0.7, q], '#e0b84a', 6), box(0.5, 0.05, 0.05, [x, 1.22, q], '#e0b84a'), ...[-0.22, 0, 0.22].flatMap((k) => [cyl(0.035, 0.035, 0.2, [x + k, 1.35, q], '#f8f4e4', 6), ico(0.055, [x + k, 1.5, q], '#ffcf6a')]));
  if (lv > 2) out.push(cyl(0.42, 0.5, 0.35, [0, 1.12, z + 0.35], '#d8d2c2', 10), cyl(0.18, 0.4, 1.1, [0, 1.8, z + 0.35], '#f4efe2', 9), ico(0.2, [0, 2.5, z + 0.35], '#f4efe2'), cyl(0.34, 0.34, 0.03, [0, 2.62, z + 0.18], '#ffd76a', 18, [Math.PI / 2, 0, 0]), ...[-1, 1].flatMap((k) => [box(0.72, 0.26, 0.06, [k * 0.5, 2.1, z + 0.22], '#fffaf0', [0, 0, k * 0.55]), box(0.5, 0.2, 0.06, [k * 0.42, 1.84, z + 0.22], '#efe8d8', [0, 0, k * 0.25])]));
  return out;
});
/** 祝福降下：等級愈高，光柱愈多、鐘聲愈長 */
export function blessFx(g: Game, color: string, lv: number) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, { x, z } = g.p, root = new THREE.Group(), n = [1, 3, 5, 9][lv], sec = still ? 0.6 : 1.4 + lv * 0.5, t0 = performance.now();
  const rays = Array.from({ length: n }, (_, i) => {
    const m = new THREE.MeshBasicMaterial({ color: i ? color : '#fff6d8', transparent: true, opacity: 0, vertexColors: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, blending: THREE.AdditiveBlending }), o = new THREE.Mesh(GEO.beam, m), a = (i / Math.max(1, n - 1)) * Math.PI * 2, r = i ? 1.1 + lv * 0.25 : 0;
    o.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); o.scale.set(i ? 0.12 : 0.55 + lv * 0.12, 9, i ? 0.12 : 0.55 + lv * 0.12); root.add(o); return m;
  });
  root.position.set(x, 0, z); g.view.world.add(root);
  for (let i = 0; i <= lv; i++) setTimeout(() => { sfx.chime(i); g.powers.wave(color, 1.4 + i * 0.9, x, z); }, still ? 0 : i * 380);
  if (lv === 3) setTimeout(() => sfx.rare(), still ? 0 : 1500);
  const tick = () => { const f = (performance.now() - t0) / 1000 / sec; if (f >= 1 || !root.parent) { root.removeFromParent(); rays.forEach((m) => m.dispose()); return; } rays.forEach((m, i) => { m.opacity = Math.sin(Math.min(1, f) * Math.PI) * (i ? 0.45 : 0.7); }); if (!still) root.rotation.y = f * 1.4; requestAnimationFrame(tick); };
  tick();
}

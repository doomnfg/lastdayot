import { below } from '../../shared/cellar.ts';
import { BUILDS } from '../../shared/recipes.ts';
import { damaged, TIER_NAME } from '../../shared/rules.ts';
import type { SaveData } from '../../shared/save.ts';
import { advice, bySide, NAMES, span } from '../../shared/war.ts';
import type { Hit, War } from '../../shared/war.ts';
import type { Game } from './game.ts';
import { modal } from './ui.ts';

const heat = (k: number) => `hsl(${Math.round(48 - 48 * k)} 90% ${Math.round(58 - 8 * k)}%)`;
const nameOf = (h: Hit) => `${BUILDS[h.t].kind === 'edge' ? TIER_NAME[h.tier] : ''}${BUILDS[h.t].name}`;
/** 避難所平面圖：顏色愈紅代表受到的攻擊愈多，叉號是被打掉的位置 */
function plan(s: SaveData, w: War): string {
  const r = span(s, w); if (!r) return '';
  const max = Math.max(1, ...w.hits.map((h) => h.dmg)), hit = new Map(w.hits.map((h) => [h.id, h])), W = r.x1 - r.x0, H = r.z1 - r.z0, all = [...s.builds.filter((b) => !below(b.x)), ...w.hits.filter((h) => h.lost && !s.builds.some((b) => b.id === h.id))];
  const shape = (o: { id: number; t: Hit['t']; x: number; z: number; dir: 0 | 1 }) => {
    const h = hit.get(o.id), col = h ? heat(h.dmg / max) : BUILDS[o.t].kind === 'edge' ? '#a08a68' : BUILDS[o.t].kind === 'floor' ? '#3b352c' : '#6b5f4c', mark = (x: number, z: number) => (h?.lost ? `<path d="M${x - 0.3} ${z - 0.3}l.6 .6m0 -.6l-.6 .6" stroke="#fff" stroke-width=".13"/>` : '');
    if (BUILDS[o.t].kind === 'edge') { const x2 = o.x + (o.dir ? 0 : 1), z2 = o.z + (o.dir ? 1 : 0); return `<path d="M${o.x} ${o.z}L${x2} ${z2}" stroke="${col}" stroke-width="${h ? 0.32 : 0.18}" ${h?.lost ? 'stroke-dasharray=".16 .12"' : ''}/>${mark((o.x + x2) / 2, (o.z + z2) / 2)}`; }
    return BUILDS[o.t].kind === 'floor' ? `<rect x="${o.x}" y="${o.z}" width="1" height="1" fill="${col}"/>` : `<rect x="${o.x + 0.14}" y="${o.z + 0.14}" width=".72" height=".72" rx=".1" fill="${col}"/>${mark(o.x + 0.5, o.z + 0.5)}`;
  };
  const rank = { floor: 0, furniture: 1, edge: 2 }, mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2, [ax, az] = [[mx, r.z0 + 0.4], [r.x1 - 0.4, mz], [mx, r.z1 - 0.4], [r.x0 + 0.4, mz]][w.side];
  return `<svg viewBox="${r.x0} ${r.z0} ${W} ${H}" role="img" aria-label="受損位置圖">${all.sort((a, b) => rank[BUILDS[a.t].kind] - rank[BUILDS[b.t].kind]).map(shape).join('')}<circle cx="${ax}" cy="${az}" r=".34" fill="#e0503c"/></svg>`;
}
/** 小地圖上還沒打開的屍潮寶箱：每秒閃爍一次 */
export function prizeDot(c: CanvasRenderingContext2D, x: number, y: number) {
  const on = performance.now() % 1000 < 550; c.beginPath(); c.arc(x, y, on ? 7 : 4, 0, 7); c.fillStyle = on ? '#ffd23a' : '#7a5410'; c.fill(); c.lineWidth = 2; c.strokeStyle = on ? '#fff' : '#ffd23a'; c.stroke();
}
/** 屍潮戰報 */
export function warPage(g: Game, close: () => void) {
  const s = g.s, w = s.war!, side = bySide(s, w), sum = side.reduce((a, n) => a + n, 0), top = [...w.hits].sort((a, b) => b.dmg - a.dmg).slice(0, 5), lost = w.hits.filter((h) => h.lost).length, broken = damaged(s).length;
  const m = modal(`<div class="card wide war"><h2>📋 第 ${w.n} 次屍潮戰報</h2><div class="cols"><div>${plan(s, w)}<small class="key"><i style="background:${heat(0)}"></i>輕傷<i style="background:${heat(1)}"></i>重傷<b>✕</b>被打掉<i class="from"></i>來襲方向</small></div><div>
    <p>擊倒 <b>${w.kills}</b>・總損傷 <b>${sum}</b>・失去 <b class="${lost ? 'no' : ''}">${lost}</b> 處</p>
    <div class="sides">${side.map((n, i) => `<div><span>${NAMES[i]}側</span><div class="bar" style="--c:#d2563c"><i style="width:${sum ? n / sum * 100 : 0}%"></i></div><span>${n}</span></div>`).join('')}</div>
    ${top.length ? `<h3>受損最重</h3><ol>${top.map((h) => `<li>${nameOf(h)}<span class="${h.lost ? 'no' : ''}">${h.lost ? '被打掉' : `受損 ${h.dmg}`}</span></li>`).join('')}</ol>` : ''}<h3>補強建議</h3><ul>${advice(s, w).map((x) => `<li>${x}</li>`).join('')}</ul></div></div>
    <div class="row">${broken ? `<button class="main" id="warfix">修好全部受損（${broken} 處）</button>` : ''}<button id="warx" class="${broken ? '' : 'main'}">關閉</button></div></div>`);
  m.querySelector<HTMLElement>('#warx')!.onclick = close;
  const fix = m.querySelector<HTMLElement>('#warfix'); if (fix) fix.onclick = () => { g.repairAll(); if (damaged(s).length) warPage(g, close); else close(); };
}

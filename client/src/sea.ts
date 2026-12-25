import * as B from '../../shared/boat.ts';
import { count } from '../../shared/inventory.ts';
import type { Stack } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { Cost } from '../../shared/recipes.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { CREW_NAMES, JOBS } from '../../shared/crew.ts';
import type { Worker } from '../../shared/crew.ts';
import * as T from '../../shared/trips.ts';
import { partTiles } from './station.ts';
import { cureSlot, WOUNDS, woundsOf } from '../../shared/wounds.ts';

/** 漁船與派遣的畫面 */
const enough = (s: SaveData, c: Cost) => Object.entries(c).every(([id, n]) => stock(s, id) >= n!);
export const span = (min: number) => { const m = Math.max(1, Math.ceil(min)), h = Math.floor(m / 60); return h ? `${h} 小時${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分`; };
const hullBar = (n: number) => `<div class="bar ${n < 30 ? 'low' : ''}" style="--c:#3f86ab"><i style="width:${n}%"></i><span><b>船身耐久</b>${n} / 100</span></div>`;

/** 漁船修理圖：放入的材料變成實體，還缺的只畫虛線 */
export function boatArt(s: SaveData): string {
  const on = (yes: boolean, color: string) => (yes ? `fill="${color}" stroke="#0008"` : 'class="gap"'), f = (n: number) => n.toFixed(1);
  const each = (k: B.PartId, id: string, draw: (i: number, n: number, yes: boolean) => string) => { const n = (B.PARTS[k].cost as Record<string, number>)[id], got = B.partPut(s, k, id); return Array.from({ length: n }, (_, i) => draw(i, n, i < got)).join(''); };
  // 船殼：五排木板，愈往下愈短；左右兩端是斜的
  const ROWS = 5, H = 15, TOP = 132, L = (y: number) => 22 + (y - TOP) * 0.75, R = (y: number) => 400 - (y - TOP) * 0.45;
  const hull = each('hull', 'plank', (i, n, yes) => {
    const per = n / ROWS, r = Math.floor(i / per), c = i % per, y = TOP + r * H, x = (q: number, yy: number) => f(L(yy) + (R(yy) - L(yy)) * q / per);
    return `<path d="M${x(c, y)} ${y}L${x(c + 1, y)} ${y}L${x(c + 1, y + H - 1)} ${y + H - 1}L${x(c, y + H - 1)} ${y + H - 1}z" ${on(yes, i % 2 ? '#94683e' : '#805631')}/>`;
  }) + each('hull', 'nails', (i, n, yes) => { const per = n / ROWS, y = TOP + Math.floor(i / per) * H + H / 2 - 0.5; return `<circle cx="${f(L(y) + (R(y) - L(y)) * (i % per + 0.5) / per)}" cy="${y}" r="2.8" ${on(yes, '#f0d9a0')}/>`; })
    + each('hull', 'tape', (i, n, yes) => `<rect x="-17" y="-4.5" width="34" height="9" rx="1.5" transform="translate(${f(96 + 250 * i / (n - 1))} ${[162, 178, 155, 170][i % 4]}) rotate(${[-24, 18, 28, -16][i % 4]})" ${on(yes, '#c9ced3')}/>`);
  // 船帆：桅杆兩側的三角帆由下往上一條條縫起來，繩索從桅頂拉到甲板
  const strip = (x: number, wide: number, i: number, n: number, yes: boolean) => { const y1 = 122 - 100 * i / n, y0 = 122 - 100 * (i + 1) / n + 0.8, w = (y: number) => wide * (y - 22) / 100; return `<path d="M${x} ${f(y1)}L${f(x + w(y1))} ${f(y1)}L${f(x + w(y0))} ${f(y0)}L${x} ${f(y0)}z" ${on(yes, i % 2 ? '#e6dcc4' : '#f6eedb')}/>`; };
  const sail = each('sail', 'rope', (i, n, yes) => { const half = n / 2, x = i < half ? 30 + i * 9 : 244 + (i - half) * 7; return `<path d="M151 14L${x} 131" ${yes ? 'stroke="#d8b068" stroke-width="2" fill="none"' : 'class="gap"'}/>`; })
    + each('sail', 'cloth', (i, n, yes) => (i < 8 ? strip(156, 84, i, 8, yes) : strip(146, -74, i - 8, n - 8, yes)));
  // 引擎：廢金屬外殼、齒輪與鐵錠排氣管
  const engine = each('engine', 'scrap', (i, n, yes) => { const per = n / 2, w = 116 / per; return `<rect x="${f(274 + w * (i % per))}" y="${i < per ? 120 : 68}" width="${f(w - 2)}" height="11" rx="1.5" ${on(yes, '#8b6a52')}/>`; })
    + each('engine', 'iron_bar', (i, _, yes) => `<rect x="362" y="${56 - i * 11}" width="18" height="10" rx="2" ${on(yes, '#aeb8bf')}/>`)
    + each('engine', 'parts', (i, n, yes) => { const per = n / 2, x = f(290 + (i % per) * 28), y = i < per ? 109 : 90; return `<circle cx="${x}" cy="${y}" r="7" ${yes ? 'fill="#e0a83e" stroke="#0008" stroke-width="1.5"' : 'class="gap"'}/><circle cx="${x}" cy="${y}" r="2.4" ${yes ? 'fill="#3a2c16"' : 'class="gap"'}/>`; });
  return `<svg class="railart boatart" viewBox="0 0 420 226" role="img" aria-label="漁船修理圖，已修好 ${B.boatOf(s).fix.length} 個部位"><path d="M148 12h6v120h-6z" fill="#6d4a2a"/>${sail}${engine}${hull}<path d="M-280 206q17.500-9 35 0${'t35 0'.repeat(27)}v20H-280z" fill="#235a78"/></svg>`;
}
/** 正在查看的部位；修好後自動換到下一個 */
let look: B.PartId = 'hull';
export function boatPanel(s: SaveData, onIsle: boolean): string {
  const b = B.boatOf(s), ready = B.seaworthy(s), err = B.sailLock(s, onIsle ? 'back' : 'out');
  if (b.fix.includes(look)) look = B.PART_IDS.find((k) => !b.fix.includes(k)) ?? 'hull';
  const share = (k: B.PartId) => { const c = Object.entries(B.PARTS[k].cost), all = c.reduce((a, [, n]) => a + n!, 0); return Math.floor(c.reduce((a, [id]) => a + B.partPut(s, k, id), 0) / all * 100); };
  const { cost } = B.PARTS[look], can = Object.entries(cost).some(([id, n]) => B.partPut(s, look, id) < n! && stock(s, id) > 0);
  const parts = ready ? '' : `<div class="opts boattabs">${B.PART_IDS.map((k) => { const done = b.fix.includes(k); return `<button data-act="boatlook" data-v="${k}" class="${done ? 'done' : k === look ? 'on' : ''}" ${done ? 'disabled' : ''}>${B.PARTS[k].icon} ${B.PARTS[k].name}<small>${done ? '✓ 修好了' : `${share(k)}%`}</small></button>`; }).join('')}</div>
    <div class="deposit"><div class="parts">${partTiles(cost, (id) => B.partPut(s, look, id), (id) => stock(s, id), `data-act="boatfix" data-v="${look}"`)}</div><button data-act="boatfix" data-v="${look}" ${can ? '' : 'disabled'}>全部放入</button></div>`;
  const full = b.hull >= 100, go = onIsle ? '返回廢棄漁港' : '航向外海孤島';
  const storm = onIsle && b.storm ? B.stormOn(s) ? '<p class="note bad">⚠ 島上正有暴風雨，現在出航一定會遇到海上風暴</p>' : s.time < b.storm ? `<p class="note">🌩️ 大約 ${span(B.stormLeft(s))}後有暴風雨</p>` : '' : '';
  const chips = Object.entries(B.PATCH_COST).map(([id, n]) => { const h = stock(s, id); return `<span class="chip ${h < n! ? 'no' : ''}" title="${item(id).name}">${item(id).icon}${h}/${n}</span>`; }).join('');
  return `<h2>漁船</h2><p class="note">${ready ? '途中會遇到事件，每次要做一個選擇。船身歸零會沉船，途中撈到的東西也會全部流失。' : '把身上的材料放進船裡，虛線填滿就修好了。可以分次帶來，放進去的會留著。'}</p>${hullBar(b.hull)}${storm}<div class="scroll">${boatArt(s)}${parts}
    ${full && !ready ? '' : `<div class="recipe ${full ? 'locked' : ''}"><div class="ic">🔨</div><div>修補船身（+${B.PATCH}）<small class="chips">${full ? '船身完好' : chips}</small></div><button data-act="boatpatch" data-v="1" ${full || !enough(s, B.PATCH_COST) ? 'disabled' : ''}>修補</button></div>`}
    ${ready ? `<div class="recipe ${err ? 'locked' : ''}"><div class="ic">⛵</div><div>${go}<small>${err ?? `航程 ${B.SAIL.minutes} 分鐘・食物 −${B.SAIL.food}・水分 −${B.SAIL.water}`}</small></div><button class="main" data-act="sail" data-v="${onIsle ? 'back' : 'out'}" ${err ? 'disabled' : ''}>出航</button></div>` : ''}</div>`;
}
export function boatAct(s: SaveData, act: string, v: string, part?: string): { err?: string; msg: string } | null {
  if (act === 'boatfix') {
    const r = B.fixPart(s, v as B.PartId, part); if (typeof r === 'string') return { err: r, msg: '' };
    return { msg: B.seaworthy(s) ? '漁船修好了，可以出海了！' : r.done ? `${B.PARTS[v as B.PartId].name}修好了` : `放入${part ? item(part).name : '材料'} ×${r.n}` };
  }
  if (act === 'boatpatch') { const err = B.patch(s); return { err: err ?? undefined, msg: '船身補好了' }; }
  return null;
}
export const boatLook = (k: string) => { if (Object.hasOwn(B.PARTS, k)) look = k as B.PartId; };
const loot = (got: Stack[]) => got.map((x) => `<span>${item(x.id).icon} ${item(x.id).name}${x.n > 1 ? ` ×${x.n}` : ''}</span>`).join('');
/** 航行中的事件 */
export function voyageHtml(s: SaveData): string {
  const b = s.boat!, t = b.trip!, e = B.EVENTS[t.ev[0]], total = t.way === 'out' ? 3 : 2;
  return `<div class="card wide voyage"><h2>${t.way === 'out' ? '航向外海孤島' : '返回廢棄漁港'}　${total - t.ev.length + 1}/${total}</h2>${t.said ? `<p class="said">${t.said}</p>` : ''}${hullBar(b.hull)}
    <div class="sea"><b>${e.icon}</b><h3>${e.name}</h3><p>${e.text}</p></div><div class="pair">${e.pick.map((c, i) => { const ok = B.canPick(s, c); return `<button class="talent" data-pick="${i}" ${ok ? '' : 'disabled'}><strong>${c.label}</strong><span>${c.note}</span>${c.need ? `<small class="${ok ? '' : 'no'}">${item(c.need[0]).name} ${count(s.inv, c.need[0])}/${c.need[1]}</small>` : ''}</button>`; }).join('')}</div>
    ${t.got.length ? `<p class="got"><small>船上的收穫，靠岸後拿到</small>${loot(t.got)}</p>` : ''}</div>`;
}

/** 夥伴的派遣狀態 */
export function tripState(s: SaveData, w: Worker): string | null {
  if (w.trip) return `派遣到${T.placeOf(T.TRIPS[w.trip.i])}，${span(w.trip.to - s.time)}後回來`;
  if (T.injured(s, w)) return `🤕 受傷休養中，還要 ${span(w.hurt! - s.time)}`;
  return null;
}
/** 夥伴面板裡的派遣區；open 為展開地點清單 */
export function tripRow(s: SaveData, w: Worker, open: boolean): string {
  if (w.trip) return '';
  const bring = w.bring?.length ? `<div class="job got"><small>帶回的物資</small>${loot(w.bring)}<button class="main" data-act="tripget" data-v="${w.id}">全部收下</button></div>` : '';
  const heal = T.injured(s, w) ? `<button data-act="tripheal" data-v="${w.id}" ${stock(s, 'medkit') ? '' : 'disabled'}>用急救包治療（持有 ${stock(s, 'medkit')}）</button>` : '';
  if (bring || heal) return `${bring}<div class="row">${heal}</div>`;
  if (!open) return `<div class="row"><button data-act="tripopen" data-v="${w.id}">🎒 派遣搜刮</button></div>`;
  return `<div class="trips"><small>派遣中無法工作，也不能防守。守衛專長受傷機率減半，採集專長收穫較多；受傷只帶回一半物資，要休養一天。</small>${T.TRIPS.map((t, i) => {
    const err = T.tripLock(s, w, i);
    return `<div class="recipe ${err ? 'locked' : ''}"><div class="ic">🎒</div><div>${T.placeOf(t)}・${t.hours} 小時<small>${t.note}</small><small>${err ?? `飽足 −${T.tripFood(t)}・受傷機率 ${Math.round(T.riskOf(w, t) * 100)}%`}</small></div><button data-act="trip" data-v="${w.id}:${i}" ${err ? 'disabled' : ''}>出發</button></div>`;
  }).join('')}<button data-act="tripopen" data-v="${w.id}">收起</button></div>`;
}
export function tripAct(s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  if (!['trip', 'tripget', 'tripheal'].includes(act)) return null;
  const [id, i] = v.split(':').map(Number), w = s.crew.find((x) => x.id === id);
  if (!w) return null;
  const name = CREW_NAMES[w.who];
  if (act === 'trip') { const err = T.dispatch(s, w, i); return { err: err ?? undefined, msg: `${name}出發前往${T.placeOf(T.TRIPS[i])}` }; }
  if (act === 'tripheal') { const err = T.healWorker(s, w); return { err: err ?? undefined, msg: `${name}的傷治好了，可以${w.job === 'rest' ? '活動' : JOBS[w.job].name}了` }; }
  const left = T.takeBring(s, w);
  return { err: left ? `儲物箱和背包都滿了，還有 ${left} 種沒收下` : undefined, msg: '物資都收好了' };
}
/** 左上角動態：派遣與暴風雨 */
export function tripNews(s: SaveData): string {
  const w = T.nextBack(s), n = s.crew.filter(T.away).length, wait = s.crew.filter((x) => x.bring?.length).length;
  return (w ? `・<span>派遣：${n > 1 ? `${n} 人，最快 ` : `${CREW_NAMES[w.who]} `}${span(w.trip!.to - s.time)}後回來</span>` : '') + (wait ? '・<span class="soon">派遣物資待領</span>' : '');
}
/** 傷勢標籤；點一下用對應的醫療品 */
export const woundChips = (s: SaveData) => woundsOf(s).map((k) => { const d = WOUNDS[k], i = cureSlot(s, k); return `<button class="wound ${i < 0 ? 'none' : ''}" data-cure="${k}"><i>${d.icon}</i><b>${d.name}</b><small>${i < 0 ? `缺${item(d.cure).name}` : `用${item(s.inv[i]!.id).name}`}</small></button>`; }).join('');

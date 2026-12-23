import * as B from '../../shared/boat.ts';
import { count } from '../../shared/inventory.ts';
import type { Stack } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import type { Cost } from '../../shared/recipes.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { CREW_NAMES, JOBS } from '../../shared/crew.ts';
import type { Worker } from '../../shared/crew.ts';
import * as T from '../../shared/trips.ts';
import { cureSlot, WOUNDS, woundsOf } from '../../shared/wounds.ts';

/** 漁船與派遣的畫面 */
const costText = (s: SaveData, c: Cost) => Object.entries(c).map(([id, n]) => { const have = stock(s, id); return `<span class="${have < n! ? 'no' : ''}">${item(id as ItemId).name} ${have}/${n}</span>`; }).join('・');
const enough = (s: SaveData, c: Cost) => Object.entries(c).every(([id, n]) => stock(s, id) >= n!);
export const span = (min: number) => { const m = Math.max(1, Math.ceil(min)), h = Math.floor(m / 60); return h ? `${h} 小時${m % 60 ? ` ${m % 60} 分` : ''}` : `${m} 分`; };
const hullBar = (n: number) => `<div class="bar ${n < 30 ? 'low' : ''}" style="--c:#3f86ab"><i style="width:${n}%"></i><span><b>船身耐久</b>${n} / 100</span></div>`;

export function boatPanel(s: SaveData, onIsle: boolean): string {
  const b = B.boatOf(s), ready = B.seaworthy(s), err = B.sailLock(s, onIsle ? 'back' : 'out');
  const parts = ready ? '' : `<h3>修理漁船 ${b.fix.length}/3</h3>` + B.PART_IDS.map((k) => {
    const p = B.PARTS[k], done = b.fix.includes(k);
    return `<div class="recipe ${done ? '' : enough(s, p.cost) ? '' : 'locked'}"><div class="ic">${p.icon}</div><div>${p.name}<small>${done ? '已修好 ✓' : costText(s, p.cost)}</small></div><button data-act="boatfix" data-v="${k}" ${done || !enough(s, p.cost) ? 'disabled' : ''}>${done ? '完成' : '修理'}</button></div>`;
  }).join('');
  const full = b.hull >= 100, go = onIsle ? '返回廢棄漁港' : '航向外海孤島';
  const storm = onIsle && b.storm ? B.stormOn(s) ? '<p class="note bad">⚠ 島上正有暴風雨，現在出航一定會遇到海上風暴</p>' : s.time < b.storm ? `<p class="note">🌩️ 大約 ${span(B.stormLeft(s))}後有暴風雨</p>` : '' : '';
  return `<h2>漁船</h2><p class="note">${ready ? '途中會遇到事件，每次要做一個選擇。船身歸零會沉船，途中撈到的東西也會全部流失。' : '把船殼、船帆與引擎都修好，就能航向外海的孤島。材料用身上的，也可以分次帶來。'}</p>${hullBar(b.hull)}${storm}<div class="scroll">${parts}
    <div class="recipe ${full ? 'locked' : ''}"><div class="ic">🔨</div><div>修補船身（+${B.PATCH}）<small>${full ? '船身完好' : costText(s, B.PATCH_COST)}</small></div><button data-act="boatpatch" data-v="1" ${full || !enough(s, B.PATCH_COST) ? 'disabled' : ''}>修補</button></div>
    ${ready ? `<div class="recipe ${err ? 'locked' : ''}"><div class="ic">⛵</div><div>${go}<small>${err ?? `航程 ${B.SAIL.minutes} 分鐘・食物 −${B.SAIL.food}・水分 −${B.SAIL.water}`}</small></div><button class="main" data-act="sail" data-v="${onIsle ? 'back' : 'out'}" ${err ? 'disabled' : ''}>出航</button></div>` : ''}</div>`;
}
export function boatAct(s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  if (act === 'boatfix') { const err = B.fixPart(s, v as B.PartId); return { err: err ?? undefined, msg: B.seaworthy(s) ? '漁船修好了，可以出海了！' : `${B.PARTS[v as B.PartId].name}修好了` }; }
  if (act === 'boatpatch') { const err = B.patch(s); return { err: err ?? undefined, msg: '船身補好了' }; }
  return null;
}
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

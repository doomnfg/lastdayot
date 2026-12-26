import { GRADE, QUALITY, scoreOf } from '../../shared/bosschest.ts';
import { bestOf, dpsOf, lastFight } from '../../shared/fights.ts';
import type { FightNote } from '../../shared/fights.ts';
import { isItem, item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { foeName } from '../../shared/world.ts';

export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
const num = (n: number) => n.toLocaleString();
/** 一場戰鬥的數字與傷害占比 */
export function fightBody(n: FightNote): string {
  const all = Math.max(1, n.src.reduce((a, x) => a + x[1], 0));
  const pts = n.win && n.q !== undefined ? scoreOf({ sec: n.sec, hurts: n.hurts, parts: n.parts ?? 0, full: n.full }) : null, q = QUALITY[n.q ?? 0];
  return `${pts ? `<div class="fgrade" style="--q:${q.color}"><b>${q.icon} ${q.name}寶箱</b><span>時間 <i>${pts[0]}/3</i></span><span>少受傷 <i>${pts[1]}/3</i></span><span>打壞部位 <i>${pts[2]}/${GRADE.parts}</i></span>${n.full ? '' : '<small>不是從滿血打起，最多銀寶箱</small>'}</div>` : ''}<div class="fnums"><span><small>時間</small><b>${clock(n.sec)}</b></span><span><small>總傷害</small><b>${num(n.dmg)}</b></span><span><small>每秒傷害</small><b>${num(dpsOf(n))}</b></span><span><small>受傷</small><b>${n.hurts} 次</b><small>−${num(n.taken)}</small></span></div>
    <ul>${n.src.map(([k, d, h]) => `<li><b>${k}</b><i><u style="width:${d / all * 100}%"></u></i><span>${Math.round(d / all * 100)}%<small>${h} 次</small></span></li>`).join('')}</ul>${isItem(n.wp) ? `<small class="fwp">${item(n.wp).icon} ${item(n.wp).name}・等級 ${n.lv}</small>` : ''}`;
}
let gone = 0;
/** 首領戰結束後的統計卡；先收成一條，點開看細節 */
export function fightCard(s: SaveData, n: FightNote, best: boolean) {
  document.getElementById('fight')?.remove(); clearTimeout(gone);
  const el = document.createElement('div'), was = lastFight(s, n), d = was ? dpsOf(n) - dpsOf(was) : 0, open = !document.body.classList.contains('touch');
  el.id = 'fight'; el.className = open ? 'open' : '';
  el.innerHTML = `<button class="fhead" aria-expanded="${open}"><b>${n.win && n.q !== undefined ? QUALITY[n.q].icon : '⚔️'} ${foeName(n.t)}</b><span>${clock(n.sec)}・每秒 ${num(dpsOf(n))}</span><em>${best ? '新紀錄' : bestOf(s, n.t, n.g) !== undefined ? `最快 ${clock(bestOf(s, n.t, n.g)!)}` : ''}</em></button><button class="fx" aria-label="關閉戰鬥統計">✕</button><div class="fbody">${fightBody(n)}${was && d ? `<small class="${d > 0 ? 'ok' : 'no'}">和上一場比，每秒傷害 ${d > 0 ? '+' : '−'}${num(Math.abs(d))}</small>` : ''}<small>圖鑑的「首領」分頁可以再看一次</small></div>`;
  document.body.append(el);
  const leave = (ms: number) => { clearTimeout(gone); gone = window.setTimeout(() => el.remove(), ms); };
  const head = el.querySelector<HTMLElement>('.fhead')!;
  head.onclick = () => { const on = el.classList.toggle('open'); head.setAttribute('aria-expanded', `${on}`); leave(30000); };
  el.querySelector<HTMLElement>('.fx')!.onclick = () => { clearTimeout(gone); el.remove(); };
  leave(16000);
}

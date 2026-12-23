import * as B from '../../shared/bond.ts';
import type { BondId } from '../../shared/bond.ts';
import { count } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import { questDay } from '../../shared/quests.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';

const btn = (act: string, v: string, label: string, on: boolean, main = false) => `<button data-act="${act}" data-v="${v}" class="${main ? 'main' : ''}" ${on ? '' : 'disabled'}>${label}</button>`;
export const hearts = (n: number) => `<span class="hearts" title="好感 ${n}/5">${'♥'.repeat(n)}<i>${'♥'.repeat(5 - n)}</i></span>`;
/** 交情面板；said 為剛才的回應 */
export function bondPanel(s: SaveData, id: BondId, said: string): string {
  const d = B.BONDS[id], b = B.bondOf(s, id), h = B.heartsOf(s, id), day = questDay(s.time), next = B.HEARTS[h + 1], now = B.HEARTS[h], e = B.errandOf(s, id), open = B.errandOpen(s, id), ready = B.errandReady(s, id);
  const gifts = [...d.love, ...d.like].map((g) => { const n = stock(s, g); return `<button data-act="bgift" data-v="${id}:${g}" ${n && b.gift !== day ? '' : 'disabled'} title="持有 ${n}">${item(g).icon} ${item(g).name}${d.love.includes(g) ? ' <b class="love">♥</b>' : ''}<small>持有 ${n}</small></button>`; }).join('');
  const task = !e ? '<p>委託全部完成。</p>' : `<div class="recipe ${open ? '' : 'locked'}"><div class="ic">${open ? '💬' : '🔒'}</div><div>${open ? e.name : '？？？'}<small>${open ? e.text : `好感 ${B.TASK_AT[b.task]} 顆心後會向你開口`}</small>${open ? `<small>${B.errandText(s, id)}</small><small>獎勵：🪙×${e.token}・${item(e.item[0]).icon} ${item(e.item[0]).name}×${e.item[1]}・好感 +${B.POINTS.task}</small>` : ''}</div>${b.on ? btn('bclaim', id, ready ? '完成' : '進行中', ready, true) : btn('bstart', id, '答應', open, true)}</div>`;
  const deal = d.deal, lock = h < B.DEAL_AT, got = b.deal === day;
  return `<div class="job"><b>${d.icon} ${d.name}</b> ${hearts(h)}<div class="bar" style="--c:#c2506a"><i style="width:${next ? (b.n - now) / (next - now) * 100 : 100}%"></i><span>${next ? `距離下一顆心還差 ${next - b.n}` : '無話不談'}</span></div><p class="say">${said || `「${B.line(s, id)}」`}</p>${btn('btalk', id, b.talk === day ? '今天聊過了' : `聊天（好感 +${B.POINTS.talk}）`, b.talk !== day, true)}</div>
    <div class="scroll"><h3>送禮<small>${b.gift === day ? '明天才能再送' : '每天一次，♥ 為最喜歡'}</small></h3><div class="gifts">${gifts}</div><h3>個人委託</h3>${task}
    <h3>交情的好處</h3><div class="recipe ${lock ? 'locked' : ''}"><div class="ic">${item(deal.id).icon}</div><div>私下交易：${item(deal.id).name} ×${deal.n}<small>${lock ? `好感 ${B.DEAL_AT} 顆心開放` : `🪙 ${deal.price}・每天一次`}</small></div>${btn('bdeal', id, got ? '明天再來' : '購買', !lock && !got && count(s.inv, 'token') >= deal.price)}</div>
    <div class="recipe ${h < 5 ? 'locked' : ''}"><div class="ic">🎁</div><div>${h < 5 ? '信物' : d.keep.name}<small>${h < 5 ? '好感 5 顆心時送給你，永久提供加成' : `已獲得：${d.keep.text}`}</small></div></div>${id === 'giver' || id === 'chen' ? '' : `<p class="note">每顆心讓這家店的費用再便宜 ${B.HEART_OFF * 100}%（目前 ${Math.round(h * B.HEART_OFF * 100)}%）。</p>`}</div>`;
}
/** 處理交情按鈕；不是交情的動作回傳 null */
export function bondAct(s: SaveData, act: string, v: string): { err?: string; msgs: string[]; said?: string; big?: boolean } | null {
  const [a, b] = v.split(':') as [BondId, string];
  if (!['btalk', 'bgift', 'bstart', 'bclaim', 'bdeal'].includes(act)) return null;
  if (act === 'bstart') { const err = B.errandStart(s, a); return err ? { err, msgs: [] } : { msgs: ['答應了對方的委託'] }; }
  if (act === 'bdeal') { const err = B.dealBuy(s, a); return err ? { err, msgs: [] } : { msgs: ['成交！'] }; }
  const r = act === 'btalk' ? B.talk(s, a) : act === 'bgift' ? B.gift(s, a, b) : B.errandClaim(s, a);
  if (typeof r === 'string') return { err: r, msgs: [] };
  const d = B.BONDS[a], said = r.text.startsWith('「') || act === 'bclaim' ? r.text : `「${r.text}」`;
  return { said, big: !!r.up || act === 'bclaim', msgs: [`${d.name.split('・').at(-1)}的好感 +${r.n}`, ...(r.up ? [r.up === 5 ? `收到信物「${d.keep.name}」：${d.keep.text}` : `好感升到 ${r.up} 顆心`] : [])] };
}

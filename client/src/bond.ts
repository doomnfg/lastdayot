import * as B from '../../shared/bond.ts';
import type { BondId } from '../../shared/bond.ts';
import { count } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import { questDay } from '../../shared/quests.ts';
import type { SaveData } from '../../shared/save.ts';
import { TREAT, treatLock } from '../../shared/town.ts';
import { stock } from '../../shared/stock.ts';

const btn = (act: string, v: string, label: string, on: boolean, main = false) => `<button data-act="${act}" data-v="${v}" class="${main ? 'main' : ''}" ${on ? '' : 'disabled'}>${label}</button>`;
export const hearts = (n: number) => `<span class="hearts" title="好感 ${n}/5">${'♥'.repeat(n)}<i>${'♥'.repeat(5 - n)}</i></span>`;
/** 三、五顆心的店鋪好處 */
const perks = (id: BondId, h: number, mini = false) => { const d = B.BONDS[id]; return `${(d.perks ?? []).map(([n, t]) => `<div class="recipe ${h < n ? 'locked' : ''}"><div class="ic">${h < n ? '🔒' : '✨'}</div><div>${t}<small>${h < n ? `好感 ${n} 顆心開放` : '已生效'}</small></div></div>`).join('')}${mini ? '' : `<div class="recipe ${h < 5 ? 'locked' : ''}"><div class="ic">🎁</div><div>${h < 5 ? '信物' : d.keep.name}<small>${h < 5 ? `好感 5 顆心：${d.keep.text}` : `已獲得：${d.keep.text}`}</small></div></div>${d.off ? `<p class="note">每顆心讓費用再便宜 ${B.HEART_OFF * 100}%（目前 ${Math.round(h * B.HEART_OFF * 100)}%）。</p>` : ''}`}`; };
/** 交情面板；said 為剛才的回應 */
export function bondPanel(s: SaveData, id: BondId, said: string): string {
  const d = B.BONDS[id], b = B.bondOf(s, id), h = B.heartsOf(s, id), day = questDay(s.time), next = B.HEARTS[h + 1], now = B.HEARTS[h], e = B.errandOf(s, id), open = B.errandOpen(s, id), ready = B.errandReady(s, id);
  const gifts = [...d.love, ...d.like].map((g) => { const n = stock(s, g); return `<button data-act="bgift" data-v="${id}:${g}" ${n && b.gift !== day ? '' : 'disabled'} title="持有 ${n}">${item(g).icon} ${item(g).name}${d.love.includes(g) ? ' <b class="love">♥</b>' : ''}<small>持有 ${n}</small></button>`; }).join('');
  const task = !e ? '<p>委託全部完成。</p>' : `<div class="recipe ${open ? '' : 'locked'}"><div class="ic">${open ? '💬' : '🔒'}</div><div>${open ? e.name : '？？？'}<small>${open ? e.text : `好感 ${B.TASK_AT[b.task]} 顆心後會向你開口`}</small>${open ? `<small>${B.errandText(s, id)}</small><small>獎勵：🪙×${e.token}・${item(e.item[0]).icon} ${item(e.item[0]).name}×${e.item[1]}・好感 +${B.POINTS.task}</small>` : ''}</div>${b.on ? btn('bclaim', id, ready ? '完成' : '進行中', ready, true) : btn('bstart', id, '答應', open, true)}</div>`;
  const deal = d.deal, lock = h < B.DEAL_AT, got = b.deal === day;
  return `<div class="job"><b>${d.icon} ${d.name}</b> ${hearts(h)}<div class="bar" style="--c:#c2506a"><i style="width:${next ? (b.n - now) / (next - now) * 100 : 100}%"></i><span>${next ? `距離下一顆心還差 ${next - b.n}` : '無話不談'}</span></div><p class="say">${said || `「${B.line(s, id)}」`}</p>${btn('btalk', id, b.talk === day ? '今天聊過了' : `聊天（好感 +${B.POINTS.talk}）`, b.talk !== day, true)}</div>
    <div class="scroll"><h3>送禮<small>${b.gift === day ? '明天才能再送' : '每天一次，♥ 為最喜歡'}</small></h3><div class="gifts">${gifts}</div><h3>個人委託</h3>${task}
    <h3>交情的好處</h3><div class="recipe ${lock ? 'locked' : ''}"><div class="ic">${item(deal.id).icon}</div><div>私下交易：${item(deal.id).name} ×${deal.n}<small>${lock ? `好感 ${B.DEAL_AT} 顆心開放` : `🪙 ${deal.price}・每天一次`}</small></div>${btn('bdeal', id, got ? '明天再來' : '購買', !lock && !got && count(s.inv, 'token') >= deal.price)}</div>
    ${perks(id, h, true)}<div class="recipe ${h < 5 ? 'locked' : ''}"><div class="ic">🎁</div><div>${h < 5 ? '信物' : d.keep.name}<small>${h < 5 ? '好感 5 顆心時送給你，永久提供加成' : `已獲得：${d.keep.text}`}</small></div></div>${!d.off ? '' : `<p class="note">每顆心讓這家店的費用再便宜 ${B.HEART_OFF * 100}%（目前 ${Math.round(h * B.HEART_OFF * 100)}%）。</p>`}</div>`;
}
/** 店面上方的一行：幾顆心、聊聊的入口 */
export function bondStrip(s: SaveData, id: BondId): string {
  const d = B.BONDS[id], h = B.heartsOf(s, id), day = questDay(s.time), b = B.bondOf(s, id), ready = B.errandReady(s, id), ask = !b.on && B.errandOpen(s, id), extra = id === 'dealer' && treatLock(s) === null ? `<button class="main" data-act="treat" data-v="">領取今天的 🪙 ${TREAT}</button>` : '';
  return `<div class="bondstrip"><span>${d.icon} <b>${d.name.split('・').at(-1)}</b> ${hearts(h)}</span>${extra}<button data-act="bondopen" data-v="${id}">💬 聊聊${ready ? ' ❗' : ask ? ' ❕' : b.talk !== day ? '' : ' ✓'}</button></div>`;
}
/** 把店面上方的一行放到標題下面；on 時改成交情面板 */
export const withBond = (s: SaveData, id: BondId, html: string, on: boolean, title: string, said: string) => (on ? `<h2>${title}</h2><div class="tabs"><button data-act="bondtab" data-v="0">‹ 回到${title}</button></div>${bondPanel(s, id, said)}` : html.replace('</h2>', `</h2>${bondStrip(s, id)}`));
/** 依建築分組的名冊；還不認識的人只有剪影 */
export function rosterPanel(s: SaveData): string {
  const groups = new Map<string, BondId[]>(); for (const id of [...B.BOND_IDS].sort((a, b) => ORDER.indexOf(GROUP[a]) - ORDER.indexOf(GROUP[b]))) { const k = GROUP[id]; groups.set(k, [...groups.get(k) ?? [], id]); }
  const full = B.FAMILY.filter((id) => B.heartsOf(s, id) >= 5).length;
  const card = (id: BondId) => {
    const d = B.BONDS[id], ok = B.known(s, id), h = B.heartsOf(s, id), mark = B.errandReady(s, id) ? '❗' : '';
    if (!ok) return `<div class="bcard unk"><i>👤</i><b>？？？</b><small>${id === 'chen' ? '還在外面的某個地方' : `升格為${d.tier === 1 ? '鎮' : '城'}後認識`}</small></div>`;
    return `<button class="bcard ${h >= 5 ? 'full' : ''}" data-act="bondwho" data-v="${id}"><i>${d.icon}</i><b>${d.name}${mark}</b>${hearts(h)}<small>${h >= 5 ? d.keep.text : d.at}</small></button>`;
  };
  return `<p class="note">每天聊天、送禮，幫忙兩件私事。交情越深，那家店對你越好；五顆心會送你信物。已和 <b>${full}/${B.FAMILY.length}</b> 位村民達到五顆心。</p><div class="scroll">${[...groups].map(([k, ids]) => `<h3>${k}</h3><div class="bondgrid">${ids.map(card).join('')}</div>`).join('')}</div>`;
}
const GROUP: Record<BondId, string> = { giver: '冒險者公會', master: '冒險者公會', judge: '冒險者公會', chief: '河谷村', store: '河谷村', smith: '河谷村', clinic: '河谷村', tavern: '休息與娛樂', inn: '休息與娛樂', dealer: '休息與娛樂', baker: '鎮的新店', scholar: '鎮的新店', banker: '城的建築', priest: '城的建築', auctioneer: '城的建築', chen: '避難所' };
const ORDER = ['冒險者公會', '河谷村', '休息與娛樂', '鎮的新店', '城的建築', '避難所'];
/** 從名冊點進去：公會裡的人可以直接聊，其他人只能看近況 */
export function bondPage(s: SaveData, id: BondId, said: string): string {
  const back = '<div class="tabs"><button data-act="bondwho" data-v="">‹ 回到名冊</button></div>';
  if (B.BONDS[id].at === '冒險者公會') return back + bondPanel(s, id, said);
  const d = B.BONDS[id], h = B.heartsOf(s, id), b = B.bondOf(s, id), e = B.errandOf(s, id);
  return `${back}<div class="job"><b>${d.icon} ${d.name}</b> ${hearts(h)}<p class="say">「${B.line(s, id)}」</p><small>人在${d.at}，過去才能聊天、送禮與交付委託。</small></div><div class="scroll"><h3>喜歡的東西</h3><p>${[...d.love, ...d.like].map((g) => `<span class="likes">${item(g).icon} ${item(g).name}${d.love.includes(g) ? ' <b class="love">♥</b>' : ''}</span>`).join('')}</p><h3>個人委託</h3><p>${!e ? '全部完成。' : b.on ? `${e.name}：${B.errandText(s, id)}${B.errandReady(s, id) ? '　<b class="okk">可以交付了</b>' : ''}` : B.errandOpen(s, id) ? '有事想拜託你，過去聊聊。' : `好感 ${B.TASK_AT[b.task]} 顆心後會向你開口。`}</p><h3>交情的好處</h3>${perks(id, h)}</div>`;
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

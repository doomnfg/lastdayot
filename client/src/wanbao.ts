import { affix } from '../../shared/affix.ts';
import { gearName, starCls } from '../../shared/forge.ts';
import { gemText, isGem } from '../../shared/gem.ts';
import type { Stack } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { villageDay, VIPS, vipOf } from '../../shared/village.ts';
import * as W from '../../shared/wanbao.ts';

/** 萬寶閣的櫃台：日常貨單由 village.ts 畫，這裡是貴客卡、珍寶櫃、鎮店之寶與高價收購 */
type Tab = 'day' | 'rare' | 'grand' | 'sell';
const TABS: Record<Tab, string> = { day: '日常雜貨', rare: '珍寶櫃', grand: '鎮店之寶', sell: '高價收購' };
const at = { tab: 'day' as Tab, ask: '' };
const money = (n: number) => `🪙 ${n.toLocaleString()}`;
const title = (x: Stack) => `<span class="${starCls(x.u)}">${gearName(x)}</span>${x.n > 1 ? ` ×${x.n}` : ''}`;
/** 寶石顯示鑲嵌效果，裝備顯示詞綴，其餘用物品說明 */
const about = (x: Stack) => (isGem(x.id) ? `武器：${gemText(x.id, 'machete')}・防具：${gemText(x.id, 'plate_vest')}` : [...(x.a ?? []).map((a) => `${affix(a).name}：${affix(a).desc}`), item(x.id).desc].filter(Boolean).join('・'));
const btn = (act: string, v: string | number, label: string, on: boolean, cls = '') => `<button data-act="${act}" data-v="${v}" class="${cls}" ${on ? '' : 'disabled'}>${label}</button>`;

/** 貴客卡與每期贈禮 */
function card(s: SaveData): string {
  const k = vipOf(s), next = VIPS[k], spent = s.village.wan?.spent ?? 0, from = VIPS[k - 1]?.need ?? 0, [id, n] = W.giftOf(s), lock = W.giftLock(s);
  return `<div class="vip v${k}"><b>${k ? `${VIPS[k - 1].name}貴客` : '貴客卡'}</b><span>${k ? `折扣 ${Math.round(VIPS[k - 1].off * 100)}%` : `消費滿 ${VIPS[0].need} 金幣發卡`}</span><div class="bar" style="--c:#c9a24a"><i style="width:${next ? Math.min(100, ((spent - from) / (next.need - from)) * 100) : 100}%"></i><span>${next ? `${spent.toLocaleString()} / ${next.need.toLocaleString()}（${next.name} ${Math.round(next.off * 100)}%）` : `累積消費 ${spent.toLocaleString()}`}</span></div>${k === VIPS.length ? `<small>本期贈禮：${item(id).icon} ${item(id).name} ×${n}</small>${btn('wangift', '', lock ?? '領取', !lock, lock ? '' : 'main')}` : ''}</div>`;
}
function rare(s: SaveData, open: boolean): string {
  const have = stock(s, 'token');
  return `<p class="note">每天六件，每件只有一份，明天 6:00 換貨。</p><div class="wares">${W.rareOf(villageDay(s)).map((x, i) => { const p = W.tagPrice(s, x), left = W.rareLeft(s, i); return `<div class="ware ${left ? '' : 'sold'}"><span class="gl">${item(x.id).icon}</span><b>${title(x)}</b><small>${about(x)}</small>${btn('wanbuy', i, left ? money(p) : '已售出', open && left && have >= p, 'main')}</div>`; }).join('')}</div>`;
}
function grand(s: SaveData, open: boolean): string {
  const have = stock(s, 'token'), k = W.weekOf(s), x = W.grandOf(k), price = W.tagPrice(s, x), down = W.downOf(price), h = W.holdOf(s), late = W.holdLate(s), lock = W.grandLock(s), next = W.grandOf(k + 1);
  const order = h ? `<div class="job hold"><b>${item(W.grandOf(h.k).id).icon} 保留中：${title(W.grandOf(h.k))}</b><p>${late ? '保留期限過了，訂金可以全數退回。' : `已付訂金 ${money(h.paid)}，尾款 ${money(h.price - h.paid)}。保留到${h.k === k ? '下一期' : '這一期'}結束。`}</p><div class="row">${late ? '' : btn('wanhold', 'pay', `付清尾款 ${money(h.price - h.paid)}`, open && have >= h.price - h.paid, 'main')}${btn('wanhold', 'drop', '退回訂金', open)}</div></div>` : '';
  return `${order}<div class="showpiece"><span class="gl">${item(x.id).icon}</span><div><small class="tagline">本期鎮店之寶・還有 ${W.weekLeft(s)} 天</small><h3>${title(x)}</h3><p>${about(x)}</p><strong>${money(price)}</strong><div class="row">${btn('wangrand', '', lock ?? '買下', open && !lock && have >= price, 'main')}${lock || h ? '' : btn('wanhold', 'down', `付訂金 ${money(down)}`, open && have >= down)}</div></div></div><p class="note">訂金是售價的 ${W.WAN.hold * 100}%，以現在的價格保留到下一期結束，反悔可以全數退回。下一期：${item(next.id).icon} ${item(next.id).name}</p>`;
}
function sell(s: SaveData, open: boolean): string {
  const list = W.salesFor(s), left = W.salesLeft(s);
  return `<p class="note">收裝備、寶石與未鑑定遺物，價錢比雜貨收購高兩成；擺攤或拍賣能賣得更好，但要等。今天還收 ${left} 件。上鎖與穿在身上的不會列出。</p>${list.map(({ key, st, price }) => { const v = `${key}|${st.id}`, ask = at.ask === v; return `<div class="recipe"><div class="ic">${item(st.id).icon}</div><div>${title(st)}<small>${st.d !== undefined ? `耐久 ${st.d}/${item(st.id).dur}・` : ''}每件 ${money(price)}</small></div>${btn('wansell', v, ask ? `確定賣出 ${money(price)}` : '賣出', open && left > 0, ask ? 'main' : '')}</div>`; }).join('') || '<p>背包和家裡沒有可以賣的裝備或寶石。</p>'}`;
}
export function wanPanel(s: SaveData, open: boolean, daily: () => string): string {
  const t = at.tab, h = W.holdOf(s);
  return `${card(s)}<div class="tabs wantabs">${(Object.keys(TABS) as Tab[]).map((k) => `<button data-act="wantab" data-v="${k}" class="${t === k ? 'on' : ''}">${TABS[k]}${k === 'grand' && h ? ' 📌' : ''}</button>`).join('')}</div>${t === 'day' ? daily() : `<div class="scroll wan">${t === 'rare' ? rare(s, open) : t === 'grand' ? grand(s, open) : sell(s, open)}</div>`}`;
}
export function wanAct(s: SaveData, act: string, v: string): { err?: string; msgs: string[]; big?: boolean } | null {
  const done = (err: string | null, msg: string, big = false) => (err ? { err, msgs: [] } : { msgs: [msg], big });
  if (act === 'wantab') { at.tab = v as Tab; at.ask = ''; return { msgs: [] }; }
  if (act === 'wanbuy') { const k = vipOf(s), x = W.rareOf(villageDay(s))[Number(v)], r = done(W.buyRare(s, Number(v)), `買下了${x ? gearName(x) : ''}`); return upgraded(s, k, r); }
  if (act === 'wangrand') { const k = vipOf(s); return upgraded(s, k, done(W.buyGrand(s), `鎮店之寶「${gearName(W.grandOf(W.weekOf(s)))}」是你的了`, true)); }
  if (act === 'wanhold') { const k = vipOf(s); return v === 'down' ? done(W.reserve(s), '付了訂金，阿滿把它收進了後面的櫃子') : v === 'pay' ? upgraded(s, k, done(W.collectHold(s), '付清尾款，東西是你的了', true)) : done(W.dropHold(s), '訂金退回來了'); }
  if (act === 'wansell') { if (at.ask !== v) { at.ask = v; return { msgs: [] }; } at.ask = ''; const [key, id] = v.split('|'), x = W.salesFor(s).find((o) => o.key === key && o.st.id === id); return done(W.sellWan(s, key, id), `賣出${x ? gearName(x.st) : ''}，得到 ${x?.price ?? 0} 金幣`); }
  if (act === 'wangift') { const [id, n] = W.giftOf(s); return done(W.takeGift(s), `收下貴客禮：${item(id).name} ×${n}`); }
  return null;
}
type Out = { err?: string; msgs: string[]; big?: boolean };
const upgraded = (s: SaveData, before: number, r: Out): Out => { const k = vipOf(s); return k > before ? { ...r, big: true, msgs: [...r.msgs, `升為${VIPS[k - 1].name}貴客，全店折扣 ${Math.round(VIPS[k - 1].off * 100)}%`] } : r; };

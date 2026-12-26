import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { goodsOf, lotMax, M_BUYS, M_DAYS, M_FEE, M_OPEN, M_POSTS, payout, priceRange, sellable, takePlain, worth } from '../../shared/market.ts';
import type { Deal, Market } from '../../shared/market.ts';
import { pay, stock } from '../../shared/stock.ts';
import type { Game } from './game.ts';
import { ApiError, market, newRun } from './net.ts';
import { sfx } from './audio.ts';
import { modal } from './ui.ts';

type Tab = 'buy' | 'sell' | 'mine';
const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
const left = (at: number) => { const h = Math.max(0, Math.ceil((at + M_DAYS * 864e5 - Date.now()) / 36e5)); return h > 24 ? `剩 ${Math.floor(h / 24)} 天` : `剩 ${h} 小時`; };
const el = (tag: string, cls: string, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };

/** 送出一筆交易。物品或金幣已先從存檔扣下並記在 s.deals；Server 明確拒絕時退回，連不上時保留到下次重送 */
async function settle(g: Game, player: number, d: Deal, save: () => void): Promise<string | null> {
  const done = () => { g.s.deals = g.s.deals!.filter((x) => x.run !== d.run); if (!g.s.deals.length) delete g.s.deals; };
  try {
    const r = await market.deal(player, d);
    done();
    if (d.op === 'buy') g.give(d.item, d.n); else if (r.gain) g.give(...r.gain);
    save(); return null;
  } catch (e) {
    if (!(e instanceof ApiError) || ![400, 404, 409].includes(e.status)) return `${why(e)}。交易已記下，重新開啟市集會自動完成。`;
    done();
    if (d.op === 'buy') g.give('token', d.price); else if (d.op === 'post') g.give(d.item, d.n);
    save(); return why(e);
  }
}
/** 玩家市集；其他玩家的暱稱一律以純文字放入 */
export async function marketPage(g: Game, player: number, save: () => void, close: () => void) {
  let tab: Tab = 'buy', data: Market | null = null, busy = false, find = '', cat = '', pick: ItemId | null = null, sure = 0;
  const m = modal(`<div class="card wide market"><h2>🏪 玩家市集<small class="purse"></small></h2><div class="tabs">${([['buy', '購買'], ['sell', '出售'], ['mine', '我的掛單']] as [Tab, string][]).map(([k, n]) => `<button type="button" data-mt="${k}">${n}</button>`).join('')}</div><div class="mbody"></div><p class="err" role="status"></p><div class="row"><button type="button" class="mre">重新整理</button><button type="button" class="main mno">關閉</button></div></div>`);
  const box = m.querySelector<HTMLElement>('.mbody')!, out = m.querySelector<HTMLElement>('.err')!, live = () => box.isConnected;
  const say = (t: string, good = false) => { out.textContent = t; out.classList.toggle('good', good); };
  const deal = async (d: Deal, ok: string) => {
    if (busy) return;
    if (g.s.deals?.length) { say('上一筆交易還沒完成，請先按「重新整理」'); return; }
    busy = true; (g.s.deals ??= []).push(d); save(); draw(); say('處理中…');
    const err = await settle(g, player, d, save);
    busy = false;
    if (err) sfx.error(); else sfx.craft();
    if (!live()) return;
    try { data = await market.read(player); } catch { /* 保留舊清單，下次重新整理 */ }
    if (live()) { draw(); say(err ?? ok, !err); }
  };
  const lotRow = (id: ItemId, n: number, price: number, note: string) => {
    const row = el('div', 'lot'), d = item(id), info = el('div', 'info');
    const ic = el('i', 'ic'); ic.innerHTML = d.icon; info.append(el('b', '', `${d.name} ×${n}`), el('small', '', note)); row.append(ic, info, el('em', '', `🪙 ${price}`)); return row;
  };
  const act = (row: HTMLElement, text: string, off: boolean, go: () => void) => { const b = el('button', '', text) as HTMLButtonElement; b.type = 'button'; b.disabled = off || busy; b.onclick = go; row.append(b); };
  const buy = () => {
    const bar = el('div', 'filter'), q = document.createElement('input'), sel = document.createElement('select'), list = el('div', 'lots');
    q.placeholder = '搜尋物品'; q.value = find; q.setAttribute('aria-label', '搜尋物品'); sel.setAttribute('aria-label', '類別');
    for (const c of ['', ...new Set(data!.lots.map((x) => item(x.item).cat))]) { const o = document.createElement('option'); o.value = c; o.textContent = c || '全部類別'; sel.append(o); }
    sel.value = cat; if (sel.value !== cat) { cat = ''; sel.value = ''; }
    const fill = () => {
      const have = stock(g.s, 'token'), rows = data!.lots.filter((x) => (!cat || item(x.item).cat === cat) && item(x.item).name.includes(find.trim())).sort((a, b) => a.price / a.n / worth(a.item) - b.price / b.n / worth(b.item));
      list.replaceChildren(...rows.map((x) => {
        const row = lotRow(x.item, x.n, x.price, `${x.own ? '你的掛單' : x.name}・單價 ${(x.price / x.n).toFixed(x.price / x.n < 10 ? 1 : 0)}・${left(x.at)}`);
        act(row, x.own ? '自己的' : sure === x.id ? '確定購買？' : have < x.price ? '金幣不足' : '購買', x.own || have < x.price || !data!.buys, () => {
          if (sure !== x.id) { sure = x.id; fill(); return; }
          sure = 0;
          if (!pay(g.s, { token: x.price })) { say('金幣不足'); return; }
          void deal({ op: 'buy', run: newRun(), id: x.id, item: x.item, n: x.n, price: x.price }, `買到 ${item(x.item).name} ×${x.n}`);
        });
        return row;
      }));
      if (!rows.length) list.textContent = data!.lots.length ? '沒有符合的掛單。' : '目前沒有人掛單，到「出售」成為第一個吧。';
    };
    q.oninput = () => { find = q.value; fill(); }; sel.onchange = () => { cat = sel.value; fill(); };
    bar.append(q, sel); fill(); box.append(el('p', 'note', `今天還能買 ${data!.buys} / ${M_BUYS} 筆。清單依價格划算程度排列。`), bar, list);
  };
  const sell = () => {
    const goods = goodsOf(g.s), full = !data!.posts;
    if (pick && !goods.some(([id]) => id === pick)) pick = null;
    box.append(el('p', 'note', `今天還能掛 ${data!.posts} 筆（每天 ${M_POSTS} 筆、同時最多 ${M_OPEN} 筆，保留 ${M_DAYS} 天）。賣出收 ${M_FEE * 100}% 手續費；磨損、強化、改裝或上鎖的物品不能掛單。`));
    const grid = el('div', 'goods');
    grid.append(...goods.map(([id, n]) => { const b = el('button', id === pick ? 'on' : '') as HTMLButtonElement, ic = el('i', 'ic'); b.type = 'button'; ic.innerHTML = item(id).icon; b.append(ic, el('span', '', item(id).name), el('small', '', `×${n}`)); b.onclick = () => { pick = id; draw(); }; return b; }));
    if (!goods.length) grid.textContent = '背包裡沒有可以掛單的物品；在避難所時會連同箱櫃一起列出。';
    if (pick) {
      const id = pick, most = Math.min(sellable(g.s, id), lotMax(id)), f = el('div', 'sellform'), n = document.createElement('input'), p = document.createElement('input'), tip = el('small', ''), lab = (t: string, x: HTMLElement) => { const l = el('label', '', t); l.append(x); return l; };
      n.type = p.type = 'number'; n.min = '1'; n.max = String(most); n.value = String(most); n.inputMode = p.inputMode = 'numeric';
      const fit = (reset: boolean) => { const k = Math.max(1, Math.min(most, Math.floor(Number(n.value) || 1))), [lo, hi] = priceRange(id, k); p.min = String(lo); p.max = String(hi); if (reset) p.value = String(Math.max(lo, Math.min(hi, Math.round(worth(id) * k)))); tip.textContent = `價格範圍 ${lo}–${hi}，賣出後實拿 ${payout(Math.max(1, Number(p.value) || 1))} 金幣`; };
      n.oninput = () => fit(true); p.oninput = () => fit(false); fit(true);
      f.append(el('b', '', item(id).name), lab(`數量（最多 ${most}）`, n), lab('總價（金幣）', p), tip);
      act(f, full ? '今天已滿' : '掛單', full, () => {
        const k = Number(n.value), price = Number(p.value), [lo, hi] = priceRange(id, Math.max(1, k));
        if (!Number.isInteger(k) || k < 1 || k > most) { say(`數量需在 1 到 ${most} 之間`); return; }
        if (!Number.isInteger(price) || price < lo || price > hi) { say(`價格需在 ${lo} 到 ${hi} 金幣之間`); return; }
        if (!takePlain(g.s, id, k)) { say('物品數量不足'); return; }
        g.ui.dirty(); void deal({ op: 'post', run: newRun(), item: id, n: k, price }, '已上架，賣出後到「我的掛單」領取金幣');
      });
      box.append(f);
    }
    box.append(grid);
  };
  const mine = () => {
    const list = el('div', 'lots');
    list.append(...data!.mine.map((x) => {
      const row = lotRow(x.item, x.n, x.price, x.state === 'sold' ? `已賣出，可領 ${payout(x.price)} 金幣` : x.state === 'late' ? '到期未賣出' : `販售中・${left(x.at)}`);
      if (x.state === 'sold') row.classList.add('sold');
      act(row, x.state === 'sold' ? '領取金幣' : '收回物品', false, () => void deal({ op: 'take', run: newRun(), id: x.id }, x.state === 'sold' ? '金幣已入袋' : '已收回，放不下的會掉在腳邊'));
      return row;
    }));
    if (!data!.mine.length) list.textContent = '你沒有掛單。';
    box.append(list);
  };
  const draw = () => {
    m.querySelectorAll<HTMLElement>('[data-mt]').forEach((b) => { b.classList.toggle('on', b.dataset.mt === tab); const k = data?.mine.filter((x) => x.state === 'sold').length; if (b.dataset.mt === 'mine') b.textContent = `我的掛單${k ? `（${k} 筆賣出）` : ''}`; });
    m.querySelector('.purse')!.textContent = `🪙 ${stock(g.s, 'token')}`;
    box.replaceChildren(); if (!data) { box.textContent = '讀取中…'; return; }
    ({ buy, sell, mine })[tab]();
  };
  const load = async () => {
    if (busy) return;
    busy = true;
    let note = '';
    for (const d of [...g.s.deals ?? []]) { const err = await settle(g, player, d, save); note = err ?? '上次沒完成的交易已處理好'; if (err && g.s.deals?.includes(d)) break; }
    try { data = await market.read(player); } catch (e) { note = `無法讀取市集：${why(e)}`; }
    busy = false;
    if (live()) { draw(); if (!data) box.textContent = ''; say(note, note.startsWith('上次')); }
  };
  m.querySelectorAll<HTMLElement>('[data-mt]').forEach((b) => { b.onclick = () => { if (busy) return; tab = b.dataset.mt as Tab; sure = 0; say(''); draw(); }; });
  m.querySelector<HTMLElement>('.mre')!.onclick = () => { say(''); void load(); };
  m.querySelector<HTMLElement>('.mno')!.onclick = () => { if (!busy) close(); };
  draw(); await load();
}

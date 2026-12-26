import { affix } from '../../shared/affix.ts';
import { AUCTION, consign, consignLeft, lotDone, lotsOf, nextBid, NONE, offersFor, openLot, quitters, rivalBid, RIVALS, STARTS, stepOf, valueOf, winLot, YOU, youBid } from '../../shared/auction.ts';
import type { Show } from '../../shared/auction.ts';
import { gearName } from '../../shared/forge.ts';
import type { Stack } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';
import { villageDay } from '../../shared/village.ts';
import { sfx } from './audio.ts';
import { modal } from './ui.ts';
import type { UI } from './ui.ts';

const pick = { key: '', start: 0.9 };
const title = (x: Stack) => `${gearName(x)}${x.n > 1 ? ` ×${x.n}` : ''}`, traits = (x: Stack) => (x.a ?? []).map((a) => affix(a).name).join('、');
const money = (n: number) => `🪙 ${Math.round(n).toLocaleString()}`;
/** 拍賣會的面板：今天的拍品與委託 */
export function auctionPanel(s: SaveData): string {
  const left = consignLeft(s), offers = offersFor(s), me = offers.find((x) => x.key === pick.key); if (!me) pick.key = '';
  const lots = lotsOf(villageDay(s)).map((x, i) => { const done = lotDone(s, i), top = i === AUCTION.lots - 1; return `<div class="recipe ${top ? 'grand' : ''}"><div class="ic">${item(x.id).icon}</div><div>${top ? '<em class="gr">壓軸</em> ' : ''}<b>${title(x)}</b><small>${traits(x) ? `詞綴：${traits(x)}・` : ''}估價 ${money(valueOf(x))}・起標 ${money(valueOf(x) * 0.5)}</small></div><button data-act="aucgo" data-v="${i}" ${done ? 'disabled' : 'class="main"'}>${done ? '已結標' : '進場競標'}</button></div>`; }).join('');
  const form = me ? `<div class="job lotform"><b>${item(me.st.id).icon} ${title(me.st)}</b><p>估價 ${money(valueOf(me.st))}${traits(me.st) ? `・詞綴：${traits(me.st)}` : ''}</p><div class="tabs">${STARTS.map(([k, t]) => `<button data-act="aucstart" data-v="${k}" class="${pick.start === k ? 'on' : ''}">${t}<small>${money(valueOf(me.st) * k)}</small></button>`).join('')}</div><small>起標越高越可能流標。流標時東西會還你，但仍用掉一次名額；成交收 ${AUCTION.fee * 100}% 手續費。</small><button class="main" data-act="aucsell" data-v="" ${left ? '' : 'disabled'}>${left ? '委託拍賣' : '今天的名額用完了'}</button></div>` : '';
  return `<h2>友克鑫拍賣會</h2><p class="note">拍賣官賽蓮：「各位貴賓，舉牌之前請先摸摸自己的錢包。」　持有 ${money(stock(s, 'token'))}</p>
    <div class="scroll"><h3>今天的拍品</h3><p class="note">每件每天只拍一次，進場後離席就算放棄。得標才付款，背包要先空出一格。</p>${lots}
    <h3>委託拍賣（今天還可以 ${left} 件）</h3>${form}${offers.length ? `<div class="lotpick">${offers.map(({ key, st }) => `<button data-act="aucpick" data-v="${key}" class="${pick.key === key ? 'on' : ''}" title="${title(st)}">${item(st.id).icon}<small>${title(st)}</small><em>🪙${Math.round(valueOf(st))}</em></button>`).join('')}</div>` : '<p>沒有可以委託的東西。</p>'}<p class="note">攤位不收的異世界、節慶與套裝裝備，這裡也收。已鎖定的東西不會列出。</p></div>`;
}
export function auctionAct(_s: SaveData, act: string, v: string): { err?: string; msg: string } | null {
  if (act === 'aucpick') { pick.key = pick.key === v ? '' : v; return { msg: '' }; }
  if (act === 'aucstart') { pick.start = Number(v); return { msg: '' }; }
  return null;
}
const sleep = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });
const any = <T>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
/** 拍賣現場的畫面 */
class Stage {
  m: HTMLElement; show: Show; live = true; private says: string[]; private note = '';
  constructor(st: Stack, show: Show, buttons: string, sub: string) {
    this.show = show; this.says = show.rivals.map(() => '');
    this.m = modal(`<div class="card auc"><small class="tagline">友克鑫拍賣會・${sub}</small><div class="lot"><span class="big">${item(st.id).icon}</span><div><h2>${title(st)}</h2><small>${traits(st) ? `詞綴：${traits(st)}・` : ''}估價 ${money(show.value)}</small></div></div><div class="price" aria-live="polite"><b></b><span></span></div><div class="knock"><i></i><i></i><i></i></div><div class="seats"></div><p class="mc" aria-live="polite"></p><div class="row">${buttons}</div></div>`);
    this.draw();
  }
  get open() { return this.live && this.m.querySelector('.auc') !== null; }
  q<T extends HTMLElement>(k: string) { return this.m.querySelector<T>(k)!; }
  mc(t: string) { this.note = t; this.draw(); }
  say(i: number, t: string) { this.says = this.says.map((x, k) => (k === i ? t : this.show.rivals[k].out ? x : '')); this.draw(); }
  knock(n: number) { this.m.querySelectorAll('.knock i').forEach((e, i) => e.classList.toggle('on', i < n)); }
  draw() {
    if (!this.open) return; const x = this.show, who = x.lead === NONE ? '起標價，等待出價' : x.lead === YOU ? '你領先' : `${RIVALS[x.rivals[x.lead].who].name} 領先`;
    this.q('.price b').textContent = money(x.price); this.q('.price span').textContent = who; this.q('.price').classList.toggle('me', x.lead === YOU);
    this.q('.seats').innerHTML = x.rivals.map((r, i) => `<div class="${r.out ? 'out' : ''} ${i === x.lead ? 'lead' : ''}"><em>${RIVALS[r.who].icon}</em><b>${RIVALS[r.who].name}</b><small>${this.says[i] || (r.out ? '已放棄' : '觀望中')}</small></div>`).join(''); this.q('.mc').textContent = this.note;
  }
  quit(list: number[]) { for (const i of list) this.say(i, RIVALS[this.show.rivals[i].who].out); }
  end(text: string, good: boolean) { this.live = true; this.q('.mc').textContent = text; this.q('.mc').classList.add(good ? 'good' : 'bad'); this.q('.row').innerHTML = '<button class="main" id="aucend">回到會場</button>'; }
}
export function openAuction(ui: UI, act: string, v: string) {
  const g = ui.g, s = g.s; if (g.paused || ui.mapOpen) return;
  const enter = () => { g.keys.clear(); ui.mapOpen = true; g.paused = true; };
  const leave = () => { document.getElementById('aucend')!.onclick = () => { ui.closeMap(); }; ui.dirty(); };
  if (act === 'aucsell') {
    const r = consign(s, pick.key, pick.start); if ('err' in r) { sfx.error(); return ui.toast(r.err, 'bad'); }
    pick.key = ''; ui.save(); ui.dirty(); enter(); void replay(); return;
    async function replay() {
      if ('err' in r) return; const st = new Stage(r.st, r.show, '<button id="aucskip">直接看結果</button>', '你的委託'); let fast = false; document.getElementById('aucskip')!.onclick = () => { fast = true; };
      const wait = async (ms: number) => { for (let k = 0; k < ms && !fast && st.open; k += 100) await sleep(100); };
      st.mc('拍賣官賽蓮：「下一件，由在場的貴賓委託！」'); await wait(1300);
      for (const b of r.bids) { if (!st.open) return; r.show.price = b.price; r.show.lead = b.i; if (!fast) sfx.coin(); st.say(b.i, `${money(b.price)}！${any(RIVALS[r.show.rivals[b.i].who].say)}`); for (const i of b.quit) r.show.rivals[i].out = true; st.mc(`拍賣官賽蓮：「${money(b.price)}，還有人加價嗎？」`); if (b.quit.length) { await wait(400); st.quit(b.quit); } await wait(1000); }
      for (let k = 1; k <= 3 && st.open; k++) { if (!fast) sfx.chop(); st.knock(k); st.mc(['一次……', '兩次……', r.price ? '成交！' : '流標！'][k - 1]); await wait(800); }
      if (!st.open) return; if (r.price) { sfx.fanfare(); st.end(`成交價 ${money(r.price)}，扣除手續費 ${money(r.fee)}，實收 ${money(r.price - r.fee)}。`, true); } else { sfx.error(); st.end('沒有人出價，流標了。東西還在你手上，下次可以把起標價放低一點。', false); } leave();
    }
  }
  const o = openLot(s, Number(v)); if ('err' in o) { sfx.error(); return ui.toast(o.err, 'bad'); }
  ui.save(); enter(); void bid(o);
  async function bid({ st: lot, show, R }: Exclude<ReturnType<typeof openLot>, { err: string }>) {
    const st = new Stage(lot, show, '<button class="main" id="aucbid"></button><button id="aucbig"></button><button id="aucout">放棄</button>', '競標中'), $ = (k: string) => document.getElementById(k) as HTMLButtonElement; let count = 0, calm = 0, out = false;
    const coin = stock(s, 'token'), sync = () => { if (!st.open || !$('aucbid')) return; const a = nextBid(show), b = a + stepOf(show) * 3, mine = show.lead === YOU; $('aucbid').textContent = mine ? '你目前領先' : `出價 ${money(a)}`; $('aucbid').disabled = out || mine || a > coin; $('aucbig').textContent = `氣勢加價 ${money(b)}`; $('aucbig').disabled = out || mine || b > coin; $('aucout').disabled = out || mine; };
    const go = (big: boolean) => { if (!st.open || out || show.lead === YOU || nextBid(show) + (big ? stepOf(show) * 3 : 0) > coin) return; const p = youBid(show, big); count = 0; calm = big ? 2 : 1; st.knock(0); sfx.coin(); st.mc(big ? `你高舉號碼牌：${money(p)}！全場安靜了一下。` : `你出價 ${money(p)}。`); st.quit(quitters(show)); sync(); };
    $('aucbid').onclick = () => go(false); $('aucbig').onclick = () => go(true); $('aucout').onclick = () => { out = true; st.mc('你放下了號碼牌。'); sync(); };
    st.mc(`拍賣官賽蓮：「${item(lot.id).name}，起標價 ${money(show.price)}！」（你有 ${money(coin)}）`); sync();
    while (count < 3) {
      for (let k = 0, n = out ? 5 : count ? 16 : 13; k < n && st.open; k++) await sleep(100);
      if (!st.open) break;
      if (calm > 0) { calm--; continue; }
      const i = R() < 0.82 ? rivalBid(show, R) : null;
      if (i !== null) { count = 0; st.knock(0); sfx.pick(); st.say(i, `${money(show.price)}！${any(RIVALS[show.rivals[i].who].say)}`); st.quit(quitters(show)); st.mc(show.lead === YOU ? '' : `拍賣官賽蓮：「${money(show.price)}，還有人加價嗎？」`); }
      else { count++; st.knock(count); sfx.chop(); st.mc(['一次……', '兩次……', '成交！'][count - 1]); }
      sync();
    }
    const mine = show.lead === YOU, err = mine ? winLot(s, lot, show.price) : null; ui.dirty(); if (mine && !err) ui.save();
    if (!st.open) { if (mine) ui.toast(err ?? `得標：${title(lot)}，付了 ${money(show.price)}`, err ? 'bad' : 'good'); return; }
    if (err) { sfx.error(); st.end(err, false); } else if (mine) { sfx.fanfare(); st.end(`恭喜得標！以 ${money(show.price)} 買下${title(lot)}，已放進背包。`, true); } else { sfx.error(); st.end(show.lead === NONE ? '沒有人出價，這件拍品收回了。' : `由${RIVALS[show.rivals[show.lead].who].name}以 ${money(show.price)} 得標。`, false); }
    leave();
  }
}

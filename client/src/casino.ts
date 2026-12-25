import { cardText, handName, isRed } from '../../shared/cards.ts';
import type { Card } from '../../shared/cards.ts';
import * as C from '../../shared/casino.ts';
import * as K from '../../shared/poker.ts';
import type { SaveData } from '../../shared/save.ts';
import { MACHINES } from '../../shared/slots.ts';
import { shopOpen, usedToday, useToday } from '../../shared/village.ts';
import { sfx } from './audio.ts';

/** 賭場與酒館牌桌的畫面和流程；代幣進出都透過 Host */
export interface Host { s: SaveData; give(id: string, n: number): void; toast(msg: string, kind?: 'info' | 'bad' | 'good'): void; save(): void; dirty(): void }
export type Game = 'bj' | 'wheel' | 'dice' | 'slot';
const GAMES: Record<Game, string> = { bj: '🃏 二十一點', wheel: '🎡 輪盤', dice: '🎲 骰寶', slot: '🎰 拉霸機' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const card = (c: Card | null) => (c === null ? '<i class="pc back"></i>' : `<i class="pc ${isRed(c) ? 'red' : ''}">${cardText(c)}</i>`);
const blank = '<i class="pc none"></i>';
const PIPS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const die = (n: number) => `<i class="die">${Array.from({ length: 9 }, (_, i) => `<u class="${PIPS[n].includes(i) ? 'on' : ''}"></u>`).join('')}</i>`;
const color = (n: number) => (!n ? 'zero' : C.REDS.includes(n) ? 'red' : 'black');
const STEP = 360 / C.WHEEL.length;
const at = (r: number, deg: number) => { const a = (deg - 90) * Math.PI / 180; return `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`; };
const SECTORS = C.WHEEL.map((n, i) => `<path d="M0 0L${at(95, (i - 0.5) * STEP)}A95 95 0 0 1 ${at(95, (i + 0.5) * STEP)}Z" class="${color(n)}"/><text transform="rotate(${(i * STEP).toFixed(2)}) translate(0 -83)">${n}</text>`).join('');

export class Casino {
  game: Game = 'bj';
  /** 選中的拉霸機 */
  machine = 0;
  private host: Host;
  private chip = 5;
  private bets: Record<'wheel' | 'dice', C.Bets> = { wheel: {}, dice: {} };
  private last: Record<'wheel' | 'dice', C.Bets> = { wheel: {}, dice: {} };
  private bjBet = 10;
  private bj: C.Bj | null = null;
  /** 正在開獎；結果已決定，時間到才派彩 */
  private run: { k: 'wheel' | 'dice'; start: number; end: number; back: number; bet: number; out: number[]; tick: number } | null = null;
  private seen: { wheel: number | null; dice: number[] | null } = { wheel: null, dice: null };
  private msg = '';
  table: K.Table | null = null;
  private think = 0;
  constructor(host: Host) { this.host = host; }

  /** 上次沒有正常離桌時，把留在桌上的籌碼退回 */
  refund() {
    const s = this.host.s, n = s.poker;
    if (n === undefined) return;
    delete s.poker;
    if (n) { this.host.give('token', n); this.host.toast(`退回上次留在牌桌上的 ${n} 代幣`, 'good'); }
  }
  /** 關閉面板：把進行中的賭局結清 */
  leave() {
    if (this.run) this.settle();
    if (this.bj && !this.bj.done) { C.bjStand(this.bj); this.payBj(); this.host.toast(`二十一點自動停牌：${this.bj.text}`); }
    this.bj = null; this.msg = '';
    if (this.table) this.cashOut();
  }
  private pay(n: number, bet: number) {
    if (n) this.host.give('token', n);
    if (n > bet) (n >= bet * 5 ? sfx.jackpot : sfx.coin)();
    this.host.save(); this.host.dirty();
  }

  // ---------- 賭場 ----------
  html(slot: () => string): string {
    const have = C.purse(this.host.s), tabs = (Object.keys(GAMES) as Game[]).map((k) => `<button data-act="cgame" data-v="${k}" class="${this.game === k ? 'on' : ''}" ${this.busy && this.game !== k ? 'disabled' : ''}>${GAMES[k]}</button>`).join('');
    const body = this.game === 'bj' ? this.bjHtml(have) : this.game === 'wheel' ? this.wheelHtml(have) : this.game === 'dice' ? this.diceHtml(have)
      : `<div class="tabs">${MACHINES.map((m, i) => `<button data-act="cslot" data-v="${i}" class="${this.machine === i ? 'on' : ''}">${m.name}</button>`).join('')}</div>${slot()}`;
    return `<h2>河谷賭場<small class="purse">🪙 ${have}</small></h2><div class="tabs">${tabs}</div>${body}`;
  }
  get busy() { return !!this.run || (!!this.bj && !this.bj.done); }
  private bjHtml(have: number) {
    const g = this.bj, p = g && C.points(g.me), up = g && (g.done ? g.dealer : [g.dealer[0]]);
    const table = `<div class="play"><div class="show felt"><small>莊家${up ? `・${C.points(up).n} 點` : '・17 點以上停牌'}</small><div class="hand">${g ? g.dealer.map((c, i) => card(g.done || !i ? c : null)).join('') : blank + blank}</div>
      <p class="spinmsg" role="status">${g ? g.done ? `${g.text}${g.back ? `・拿回 ${g.back}` : ''}` : '要補牌嗎？' : '越接近 21 點越好，超過就爆牌'}</p>
      <div class="hand">${g ? g.me.map(card).join('') : blank + blank}</div><small>你${p ? `・${p.soft && p.n < 21 ? '軟 ' : ''}${p.n} 點・下注 ${g!.bet}` : ''}</small></div><div class="ctl">`;
    if (g && !g.done) return `${table}<div class="acts"><button class="main" data-act="cbj" data-v="hit">補牌</button><button class="main" data-act="cbj" data-v="stand">停牌</button><button data-act="cbj" data-v="double" ${g.me.length === 2 && have >= g.bet ? '' : 'disabled'}>加倍（再下 ${g.bet}）</button></div></div></div>`;
    return `${table}<div class="acts bet"><button data-act="cbjbet" data-v="-">－</button><b>下注 ${this.bjBet}</b><button data-act="cbjbet" data-v="+">＋</button></div>
      <button class="main spin" data-act="cbj" data-v="deal" ${have >= this.bjBet ? '' : 'disabled'}>${g ? '再來一局' : '發牌'}</button><p class="note">贏了賠 1 倍；起手兩張就 21 點賠 1.5 倍；平手退回。加倍後只能再補一張。</p></div></div>`;
  }
  private chips(k: 'wheel' | 'dice', have: number) {
    const n = C.betTotal(this.bets[k]), old = C.betTotal(this.last[k]), off = !!this.run;
    return `<div class="chips">${C.CHIPS.map((c) => `<button data-act="cchip" data-v="${c}" class="${this.chip === c ? 'on' : ''}" aria-pressed="${this.chip === c}">${c}</button>`).join('')}<button class="mini" data-act="cclear" ${n && !off ? '' : 'disabled'}>清除</button><button class="mini" data-act="cagain" ${!n && old && old <= have && !off ? '' : 'disabled'}>同上次</button></div>
      <button class="main spin" data-act="cgo" ${n && !off ? '' : 'disabled'}>${off ? '開獎中…' : n ? `${k === 'wheel' ? '轉動' : '開骰'}（下注 ${n}）` : '先選籌碼，再點要押的項目'}</button>`;
  }
  private cell(k: 'wheel' | 'dice', id: string, name: string, cls = '', note = '') {
    const n = this.bets[k][id], r = !this.run && this.seen[k], win = k === 'wheel' ? r !== null && r !== false && C.rouletteBack({ [id]: 1 }, r as number) : r && C.sicboBack({ [id]: 1 }, r as number[]);
    return `<button data-act="cbet" data-v="${id}" class="cell ${cls} ${win ? 'win' : ''}" ${this.run ? 'disabled' : ''}>${name}${note ? `<small>${note}</small>` : ''}${n ? `<em>${n}</em>` : ''}</button>`;
  }
  private wheelHtml(have: number) {
    const run = this.run?.k === 'wheel' ? this.run : null, n = run ? run.out[0] : this.seen.wheel, stop = n === null ? 0 : -C.WHEEL.indexOf(n) * STEP;
    const spin = run && !still() ? `class="go" style="--a:${(stop + 1800).toFixed(2)}deg;animation-delay:-${Math.round(performance.now() - run.start)}ms"` : `style="transform:rotate(${stop.toFixed(2)}deg)"`;
    const say = run ? '轉動中…' : this.msg || '押中單一數字賠 35 倍';
    return `<div class="play"><div class="show"><div class="wheel"><svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="99" class="rim"/><g ${spin}>${SECTORS}<circle r="58" class="hub"/></g><path d="M0 -86L-6 -100L6 -100Z" class="pin"/></svg><b class="${run || n === null ? '' : color(n)}">${run || n === null ? '?' : n}</b></div><p class="spinmsg" role="status">${say}</p></div>
      <div class="ctl">${this.chips('wheel', have)}<div class="scroll"><div class="cells six">${Object.entries(C.OUTSIDE).map(([id, d]) => this.cell('wheel', id, d.name, d.odds === 2 ? 'two' : id === 'red' ? 'red' : id === 'black' ? 'black' : '', `${d.odds}:1`)).join('')}</div>
      <div class="cells six nums">${this.cell('wheel', 'n0', '0', 'zero all')}${Array.from({ length: 36 }, (_, i) => this.cell('wheel', `n${i + 1}`, `${i + 1}`, color(i + 1))).join('')}</div></div></div></div>`;
  }
  private diceHtml(have: number) {
    const run = this.run?.k === 'dice' ? this.run : null, d = this.seen.dice;
    const c = (id: string, cls = '') => this.cell('dice', id, C.SICBO[id].name, cls, C.SICBO[id].note);
    return `<div class="play"><div class="show"><div class="dice ${run ? 'go' : ''}">${(d ?? [1, 2, 3]).map(die).join('')}</div><p class="spinmsg" role="status">${run ? '搖骰中…' : this.msg || '押大小：11–17 為大、4–10 為小'}</p></div>
      <div class="ctl">${this.chips('dice', have)}<div class="scroll"><div class="cells two">${c('small', 'tall')}${c('big', 'tall')}</div><div class="cells three">${c('odd')}${c('any')}${c('even')}</div>
      <p class="note">三顆相同（圍骰）時，大小單雙都由莊家通吃。</p><div class="cells six">${[1, 2, 3, 4, 5, 6].map((n) => this.cell('dice', `s${n}`, die(n), 'face')).join('')}</div><p class="note">押單顆點數：出現幾顆就賠幾倍。下面是押總點數。</p><div class="cells seven">${Array.from({ length: 14 }, (_, i) => this.cell('dice', `t${i + 4}`, `${i + 4}`, '', C.SICBO[`t${i + 4}`].note)).join('')}</div></div></div></div>`;
  }
  private payBj() { const g = this.bj!; this.pay(g.back, g.bet); if (!g.back) sfx.error(); }
  private settle() {
    const r = this.run!; this.run = null;
    if (r.k === 'wheel') this.seen.wheel = r.out[0]; else this.seen.dice = r.out;
    const what = r.k === 'wheel' ? `開出 ${r.out[0]} ${{ zero: '', red: '紅', black: '黑' }[color(r.out[0])]}` : `${r.out.join('、')}，共 ${r.out.reduce((a, b) => a + b, 0)} 點${new Set(r.out).size === 1 ? '（圍骰）' : ''}`;
    this.msg = `${what}・${r.back ? `拿回 ${r.back}（${r.back >= r.bet ? '+' : ''}${r.back - r.bet}）` : '沒中'}`;
    this.pay(r.back, r.bet); if (!r.back) sfx.error();
  }

  /** 處理按鈕；不屬於賭場或牌桌的動作回傳 false */
  act(act: string, v: string): boolean {
    const s = this.host.s, bad = (m: string) => { sfx.error(); this.host.toast(m, 'bad'); return true; };
    if (act.startsWith('pk')) return this.pokerAct(act, v);
    if (!act.startsWith('c') || !['cgame', 'cslot', 'cbj', 'cbjbet', 'cchip', 'cclear', 'cagain', 'cbet', 'cgo'].includes(act)) return false;
    this.host.dirty();
    const k = this.game === 'dice' ? 'dice' : 'wheel';
    if (act === 'cgame') { if (!this.busy) { this.game = v as Game; this.msg = ''; } }
    else if (act === 'cslot') this.machine = Number(v);
    else if (act === 'cbjbet') { const l = [1, 5, 10, 20, 30, 50, 75, C.MAX_BET], i = l.indexOf(this.bjBet) + (v === '+' ? 1 : -1); this.bjBet = l[Math.max(0, Math.min(l.length - 1, i))]; }
    else if (act === 'cbj') {
      if (v === 'deal') {
        if (this.busy) return true;
        const err = C.stake(s, this.bjBet); if (err) return bad(err);
        this.bj = C.bjDeal(this.bjBet); this.host.save(); sfx.card();
      } else if (!this.bj || this.bj.done) return true;
      else if (v === 'hit') { C.bjHit(this.bj); sfx.card(); }
      else if (v === 'stand') C.bjStand(this.bj);
      else { if (this.bj.me.length !== 2) return true; const err = C.stake(s, this.bj.bet); if (err) return bad(err); C.bjDouble(this.bj); }
      if (this.bj?.done) this.payBj();
    } else if (this.run) return true;
    else if (act === 'cchip') this.chip = Number(v);
    else if (act === 'cclear') this.bets[k] = {};
    else if (act === 'cagain') this.bets[k] = { ...this.last[k] };
    else if (act === 'cbet') { const err = C.addBet(this.bets[k], v, this.chip, C.purse(s)); if (err) return bad(err); sfx.chip(); }
    else {
      const bet = C.betTotal(this.bets[k]), err = C.stake(s, bet); if (err) return bad(err);
      const out = k === 'wheel' ? [C.rouletteSpin()] : C.rollDice(), now = performance.now();
      this.last[k] = this.bets[k]; this.bets[k] = {};
      this.run = { k, start: now, end: now + (still() ? 0 : k === 'wheel' ? 2600 : 1100), back: k === 'wheel' ? C.rouletteBack(this.last[k], out[0]) : C.sicboBack(this.last[k], out), bet, out, tick: 0 };
      this.host.save();
    }
    return true;
  }
  /** 每格畫面呼叫：開獎動畫與電腦對手的行動 */
  frame(now = performance.now()) {
    const r = this.run;
    if (r) {
      const k = Math.floor(now / (r.k === 'dice' ? 90 : 130));
      if (now >= r.end) this.settle();
      else if (k !== r.tick) { r.tick = k; sfx.reel(); if (r.k === 'dice') { const el = document.querySelector('.dice'); if (el) el.innerHTML = C.rollDice().map(die).join(''); } }
    }
    const t = this.table;
    if (t && !t.over && t.turn > 0 && now >= this.think) { K.act(t, K.think(t)); sfx.chip(); this.after(now); }
  }

  // ---------- 德州撲克 ----------
  private after(now = performance.now()) {
    const t = this.table!, me = t.seats[0];
    this.host.s.poker = me.chips; this.think = now + (me.folded ? 300 : 850); this.host.dirty();
    if (t.over) { if (t.wins[0] > me.put) sfx.jackpot(); this.host.save(); }
  }
  private cashOut() {
    const t = this.table!, n = t.seats[0].chips;
    this.table = null; delete this.host.s.poker;
    if (n) this.host.give('token', n);
    this.host.toast(n ? `離開牌桌，帶走 ${n} 代幣` : '籌碼輸光了，離開牌桌', n ? 'good' : 'info');
    this.host.save(); this.host.dirty();
  }
  private pokerAct(act: string, v: string): boolean {
    const s = this.host.s, t = this.table; this.host.dirty();
    if (act === 'pksit') {
      const buy = K.BUYINS[Number(v)];
      if (t || !buy) return true;
      const err = !shopOpen('tavern', s.time) ? '酒館還沒開門' : usedToday(s, 'poker') >= K.SEATS ? '今天的牌局結束了，明天再來' : C.stake(s, buy);
      if (err) { sfx.error(); this.host.toast(err, 'bad'); return true; }
      useToday(s, 'poker'); this.table = K.newTable(buy); K.deal(this.table); sfx.card(); this.after(); this.host.save();
    } else if (!t) return true;
    else if (act === 'pkleave') this.cashOut();
    else if (act === 'pknext') { if (K.deal(t)) { sfx.card(); this.after(); this.host.save(); } }
    else if (act === 'pkdo' && !t.over && t.turn === 0) {
      K.act(t, v === 'fold' ? { k: 'fold' } : v === 'call' ? { k: 'call' } : { k: 'raise', to: Number(v) });
      sfx.chip(); this.after(); this.host.save();
    }
    return true;
  }
  pokerHtml(): string {
    const s = this.host.s, t = this.table, have = C.purse(s);
    if (!t) {
      const open = shopOpen('tavern', s.time), left = K.SEATS - usedToday(s, 'poker');
      return `<p class="note">🪙 ${have}・今天還能入座 ${Math.max(0, left)} 次</p><div class="scroll"><p>無限注德州撲克，和三位常客同桌。每人兩張手牌，加上五張公共牌，取最好的五張比大小。${open ? '' : '<br><b class="no">酒館 10:00–2:00 營業，現在還沒開門。</b>'}</p>
        ${K.FOES.map((f) => `<div class="recipe"><div class="ic">${f.icon}</div><div>${f.name}<small>${f.talk}</small></div></div>`).join('')}
        <h3>選擇帶上桌的代幣</h3><div class="acts">${K.BUYINS.map((n, i) => `<button class="main" data-act="pksit" data-v="${i}" ${open && left > 0 && have >= n ? '' : 'disabled'}>${n}</button>`).join('')}</div>
        <p class="note">每位對手帶的籌碼和你一樣多。隨時可以離桌，把剩下的籌碼換回代幣；牌局中途離開視同蓋牌。</p>
        <h3>牌型大小（由大到小）</h3><p class="note">同花順 › 四條 › 葫蘆 › 同花 › 順子 › 三條 › 兩對 › 一對 › 高牌</p></div>`;
    }
    const me = t.seats[0], mine = t.turn === 0 && !t.over, pot = K.pot(t), o = mine ? K.options(t, 0) : null, foes = t.seats.slice(1);
    const seat = (x: K.Seat, i: number) => `<div class="seat ${t.turn === i ? 'on' : ''} ${x.folded ? 'out' : ''} ${t.over && t.wins[i] ? 'win' : ''}"><b>${x.icon} ${x.name}${t.dealer === i ? ' <u title="莊家">D</u>' : ''}</b><div class="hand">${x.cards.length ? x.cards.map((c) => card(t.over && t.showdown && !x.folded ? c : null)).join('') : ''}</div><small>🪙 ${x.chips}${x.bet ? `・注 ${x.bet}` : ''}</small><small class="did">${x.chips || x.put || !t.over ? x.say || '　' : '出局'}</small></div>`;
    const won = t.over ? t.seats.flatMap((x, i) => (t.wins[i] ? [`${x.name}${i ? '' : '贏得'} ${i ? `贏得 ${t.wins[i]}` : t.wins[i]}`] : [])).join('、') : '';
    const text = t.over ? won : mine ? (o!.call ? `輪到你：跟注要 ${o!.call}` : '輪到你') : `${t.seats[t.turn].name}思考中…`;
    const end = t.over && (me.chips <= 0 ? '你的籌碼輸光了' : K.alive(t) < 2 ? '你贏光了整桌籌碼！' : '');
    const raise = o?.canRaise ? [...new Map([['最少', o.min], ['半池', t.high + Math.round((pot + o.call) / 2)], ['一池', t.high + pot + o.call], ['全下', o.max]].filter(([, n]) => (n as number) >= o.min && (n as number) <= o.max).map(([l, n]) => [n as number, l as string])).entries()] : [];
    const acts = t.over ? `<div class="acts">${end ? '' : '<button class="main" data-act="pknext">下一手</button>'}<button class="${end ? 'main' : ''}" data-act="pkleave">離桌${me.chips ? `（帶走 ${me.chips}）` : ''}</button></div>`
      : `<div class="acts"><button data-act="pkdo" data-v="fold" ${mine && o!.call ? '' : 'disabled'}>蓋牌</button><button class="main" data-act="pkdo" data-v="call" ${mine ? '' : 'disabled'}>${o?.call ? `${o.call === me.chips ? '全下跟注' : '跟注'} ${o.call}` : '過牌'}</button></div>
        <div class="acts raise">${raise.length ? raise.map(([n, l]) => `<button data-act="pkdo" data-v="${n}">${l === '全下' ? '全下' : `${t.high ? '加到' : '下注'}`} ${n}<small>${l}</small></button>`).join('') : '<small class="note">　</small>'}</div>`;
    return `<p class="note">第 ${t.hand} 手・盲注 ${Math.floor(t.blind / 2)}／${t.blind}</p><div class="scroll play"><div class="show felt"><div class="seats">${foes.map((x, i) => seat(x, i + 1)).join('')}</div>
      <div class="hand board">${[0, 1, 2, 3, 4].map((i) => (t.board[i] === undefined ? blank : card(t.board[i]))).join('')}</div><small>底池 <b>${pot}</b></small><p class="spinmsg" role="status">${text}${end ? `<br>${end}` : ''}</p></div>
      <div class="ctl"><div class="felt own"><div class="hand mine ${me.folded ? 'out' : ''}">${me.cards.map(card).join('')}</div><small>${t.dealer === 0 ? '<u title="莊家">D</u> ' : ''}你・🪙 ${me.chips}${me.bet ? `・注 ${me.bet}` : ''}${me.folded ? '・已蓋牌' : `・${handName([...me.cards, ...t.board])}`}</small></div>${acts}</div></div>`;
  }
}

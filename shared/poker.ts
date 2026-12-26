import { handName, handValue, rankOf, shuffled, suitOf } from './cards.ts';
import type { Card } from './cards.ts';

/** 無限注德州撲克；0 號座位是玩家，其餘為電腦。電腦只依自己的手牌與公共牌判斷，不會看別人的牌 */
type Roll = () => number;
export interface Style { name: string; icon: string; /** 愈高愈不願意跟注 */ tight: number; /** 加注傾向 */ bold: number; /** 詐唬機率 */ bluff: number; talk: string }
export const FOES: Style[] = [
  { name: '老周', icon: '🧔', tight: 0.09, bold: 0.35, bluff: 0.03, talk: '穩健，沒有好牌不進場' },
  { name: '小蠻', icon: '👩‍🎤', tight: -0.04, bold: 0.75, bluff: 0.16, talk: '兇狠，常常加注，也愛詐唬' },
  { name: '獨眼龍', icon: '🏴‍☠️', tight: -0.1, bold: 0.25, bluff: 0.05, talk: '什麼牌都想跟著看' },
];
export const BUYINS = [50, 100, 200];
/** 每天可以入座幾次；對手輸光不會補籌碼 */
export const SEATS = 3;
/** 桌上籌碼的上限，用來檢查存檔 */
export const POKER_MAX = BUYINS[BUYINS.length - 1] * (FOES.length + 1);
export interface Seat { name: string; icon: string; style: Style | null; chips: number; bet: number; put: number; cards: Card[]; folded: boolean; acted: boolean; say: string }
export interface Table { seats: Seat[]; blind: number; deck: Card[]; board: Card[]; dealer: number; turn: number; high: number; raise: number; /** 這手牌已結束 */ over: boolean; wins: number[]; hand: number; showdown: boolean }
export type Move = { k: 'fold' } | { k: 'call' } | { k: 'raise'; to: number };

export function newTable(buy: number): Table {
  const seat = (style: Style | null): Seat => ({ name: style?.name ?? '你', icon: style?.icon ?? '🙂', style, chips: buy, bet: 0, put: 0, cards: [], folded: true, acted: false, say: '' });
  return { seats: [seat(null), ...FOES.map(seat)], blind: Math.max(2, Math.round(buy / 25)), deck: [], board: [], dealer: FOES.length, turn: -1, high: 0, raise: 0, over: true, wins: [], hand: 0, showdown: false };
}
const live = (t: Table) => t.seats.filter((s) => !s.folded);
export const pot = (t: Table) => t.seats.reduce((a, s) => a + s.put, 0);
export const alive = (t: Table) => t.seats.filter((s) => s.chips > 0).length;
const next = (t: Table, i: number, ok: (s: Seat) => boolean) => { for (let k = 1; k <= t.seats.length; k++) { const j = (i + k) % t.seats.length; if (ok(t.seats[j])) return j; } return -1; };
function put(s: Seat, n: number) { const x = Math.min(n, s.chips); s.chips -= x; s.bet += x; s.put += x; return x; }

/** 發新的一手牌；玩家或所有對手沒有籌碼時回傳 false */
export function deal(t: Table, r: Roll = Math.random): boolean {
  if (!t.over || t.seats[0].chips <= 0 || alive(t) < 2) return false;
  t.deck = shuffled(r); t.board = []; t.over = false; t.showdown = false; t.wins = t.seats.map(() => 0); t.hand++;
  for (const s of t.seats) { s.folded = s.chips <= 0; s.bet = s.put = 0; s.acted = false; s.say = ''; s.cards = s.folded ? [] : [t.deck.pop()!, t.deck.pop()!]; }
  const inHand = (s: Seat) => !s.folded;
  t.dealer = next(t, t.dealer, inHand);
  // 只剩兩人時由莊家下小盲
  const small = live(t).length === 2 ? t.dealer : next(t, t.dealer, inHand), big = next(t, small, inHand);
  put(t.seats[small], Math.floor(t.blind / 2)); t.seats[small].say = '小盲'; put(t.seats[big], t.blind); t.seats[big].say = '大盲';
  t.high = t.blind; t.raise = t.blind; t.turn = big;
  advance(t);
  return true;
}
/** 目前輪到的人可以怎麼做 */
export function options(t: Table, i = t.turn) {
  const s = t.seats[i], call = Math.min(s.chips, t.high - s.bet), max = s.bet + s.chips, min = Math.min(max, t.high + t.raise);
  return { call, min, max, /** 其他人都已全下時加注沒有意義；籌碼只夠跟注時也不能加注；沒有重新開放下注時同樣不能 */ canRaise: max > t.high && !s.acted && t.seats.some((o, k) => k !== i && !o.folded && o.chips > 0) };
}
export function act(t: Table, m: Move): void {
  if (t.over || t.turn < 0) return;
  const s = t.seats[t.turn], o = options(t);
  if (m.k === 'fold') { s.folded = true; s.say = '蓋牌'; }
  else if (m.k === 'raise' && o.canRaise) {
    const to = Math.max(o.min, Math.min(o.max, Math.round(m.to))), up = to - t.high;
    put(s, to - s.bet); s.say = s.chips ? `加注到 ${to}` : `全下 ${to}`;
    // 不足額的全下只需要跟注，不重新開放加注
    if (up >= t.raise) { t.raise = up; for (const x of t.seats) if (x !== s) x.acted = false; }
    t.high = Math.max(t.high, to);
  } else { const n = put(s, o.call); s.say = !n ? '過牌' : s.chips ? `跟注 ${n}` : `全下 ${n}`; }
  s.acted = true;
  advance(t);
}
function advance(t: Table) {
  if (live(t).length === 1) return settle(t);
  const wait = (s: Seat) => !s.folded && s.chips > 0 && (!s.acted || s.bet < t.high);
  // 只剩一人還有籌碼且不必跟注時，直接發完公共牌
  const able = live(t).filter((s) => s.chips > 0), idle = able.length === 0 || (able.length === 1 && able[0].bet >= Math.max(...live(t).filter((s) => s !== able[0]).map((s) => s.bet)));
  const j = idle ? -1 : next(t, t.turn, wait);
  if (j >= 0) { t.turn = j; return; }
  if (t.board.length === 5) return settle(t);
  t.deck.pop();
  for (let k = t.board.length ? 1 : 3; k > 0; k--) t.board.push(t.deck.pop()!);
  for (const s of t.seats) { s.bet = 0; s.acted = false; if (!s.folded && s.chips) s.say = ''; }
  t.high = 0; t.raise = t.blind; t.turn = t.dealer;
  advance(t);
}
/** 這個座位的手牌要不要亮出來：一局結束時，沒蓋牌的人都開牌，包含其他人全蓋牌而獲勝的贏家 */
export const shown = (t: Table, i: number) => t.over && !t.seats[i].folded;
/** 依各人投入的金額分主池與邊池 */
function settle(t: Table) {
  const alone = live(t).length === 1; t.over = true; t.turn = -1; t.showdown = !alone;
  const val = t.seats.map((s) => (s.folded ? -1 : alone ? 0 : handValue([...s.cards, ...t.board]))), left = t.seats.map((s) => s.put);
  while (left.some((n) => n > 0)) {
    const min = Math.min(...left.filter((n) => n > 0)), who = t.seats.map((_, i) => i).filter((i) => left[i] > 0), sum = min * who.length;
    const best = Math.max(...who.map((i) => val[i])), win = best < 0 ? who : who.filter((i) => val[i] === best);
    who.forEach((i) => { left[i] -= min; });
    // 除不盡的零頭給莊家左手邊的第一位贏家
    const first = win.reduce((a, i) => ((i - t.dealer - 1 + 8) % 4 < (a - t.dealer - 1 + 8) % 4 ? i : a), win[0]);
    for (const i of win) t.wins[i] += Math.floor(sum / win.length) + (i === first ? sum % win.length : 0);
  }
  t.seats.forEach((s, i) => { s.chips += t.wins[i]; s.bet = 0; if (!s.folded) s.say = handName([...s.cards, ...t.board]); });
}

/** 以隨機模擬估計勝率；只使用自己的牌與公共牌 */
export function equity(mine: Card[], board: Card[], foes: number, r: Roll, n = 160): number {
  let win = 0;
  for (let k = 0; k < n; k++) {
    const d = shuffled(r, 1, [...mine, ...board]), b = [...board]; while (b.length < 5) b.push(d.pop()!);
    const me = handValue([...mine, ...b]); let best = 1, tie = 1;
    for (let f = 0; f < foes && best; f++) { const v = handValue([d.pop()!, d.pop()!, ...b]); if (v > me) best = 0; else if (v === me) tie++; }
    win += best / tie;
  }
  return win / n;
}
/** 電腦的決定 */
export function think(t: Table, r: Roll = Math.random): Move {
  const s = t.seats[t.turn], y = s.style ?? FOES[0], o = options(t), foes = live(t).length - 1, sum = pot(t);
  let e = equity(s.cards, t.board, foes, r) + (r() - 0.5) * 0.08;
  if (!t.board.length) { const [a, b] = s.cards; if (suitOf(a) === suitOf(b)) e += 0.02; if (Math.abs(rankOf(a) - rankOf(b)) === 1) e += 0.01; }
  const fair = 1 / (foes + 1), need = o.call / (sum + o.call || 1), bluff = r() < y.bluff;
  const size = () => { const f = bluff ? 0.6 : 0.4 + Math.min(1, Math.max(0, e - fair)) * 1.4 + r() * 0.2; return { k: 'raise', to: Math.max(o.min, t.high + Math.round((sum + o.call) * f)) } as Move; };
  if (o.canRaise && ((e > fair + 0.16 && e > need + 0.14 && r() < y.bold + (e > 0.75 ? 0.3 : 0)) || (bluff && o.call <= sum * 0.4))) return size();
  if (!o.call) return { k: 'call' };
  // 需要投入大半籌碼時更謹慎
  const risk = o.call > s.chips * 0.5 ? 0.06 : 0;
  return e >= need + y.tight * 0.6 + risk || (o.call <= t.blind && e > fair * (0.75 + y.tight)) ? { k: 'call' } : { k: 'fold' };
}

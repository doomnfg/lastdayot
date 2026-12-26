import { count } from '../../shared/inventory.ts';
import { item } from '../../shared/items.ts';
import * as P from '../../shared/peddler.ts';
import type { SaveData, ZoneState } from '../../shared/save.ts';

let sure = false;
/** 迷宮商人的面板 */
export function peddlerPanel(s: SaveData, st: ZoneState): string {
  const rack = P.shelf(st, s.maze.d), have = count(s.inv, 'token'), cash = P.cashOf(st, s.maze.d);
  const goods = P.waresOf(st.seed, s.maze.d).map((w, i) => { const d = item(w.id), c = P.wareCost(s, w), on = !!rack[i]; return `<div class="recipe ${on ? '' : 'locked'}"><div class="ic">${d.icon}</div><div>${d.name} ×${w.n}<small>${on ? `<span class="${have < c ? 'no' : ''}">🪙 ${c}</span>` : '賣完了'}</small></div><button data-act="pedbuy" data-v="${i}" ${on && have >= c ? '' : 'disabled'}>購買</button></div>`; }).join('');
  const mine = s.inv.map((x, i) => { const pay = P.canSell(s, i); return x && pay ? `<div class="recipe"><div class="ic">${item(x.id).icon}</div><div>${item(x.id).name} ×${x.n}<small class="${pay > cash ? 'no' : ''}">🪙 ${pay}</small></div><button data-act="pedsell" data-v="${i}" ${pay > cash ? 'disabled' : ''}>賣出</button></div>` : ''; }).join('');
  return `<h2>迷宮商人・多爾</h2><p class="note">${P.angry(s) ? '「聽說有人偷了同行的東西……今天一律兩倍價。」' : '「看看不用錢。拿了不付錢，我會追到這一層的盡頭。」'}</p><div class="job">你的金幣 🪙 <b>${have}</b>・店主的現金 🪙 <b>${cash}</b></div>
    <div class="scroll"><h3>今天的貨</h3>${goods}<h3>賣給店主（一次一整格）</h3>${mine || '<p class="note">背包裡沒有店主想收的東西。改造過、附魔過或磨損的裝備不收。</p>'}
    <h3>動歪腦筋</h3><div class="recipe"><div class="ic">🫳</div><div>抱走架上所有的貨<small>店主會立刻翻臉追殺你，實力遠比這一層的怪物強；三天內其他迷宮商人都漲價一倍。</small></div><button data-act="pedrob" class="${sure ? 'main' : ''}">${sure ? '確定要偷' : '偷走'}</button></div></div>`;
}
/** 處理商人的按鈕；偷竊時回傳 rob，由遊戲處理店主翻臉 */
export function peddlerAct(s: SaveData, st: ZoneState, act: string, v: string): { err?: string; msg: string; rob?: { id: string; n: number }[] } | null {
  if (act !== 'pedrob') sure = false;
  if (act === 'pedbuy') { const err = P.buyWare(s, st, Number(v)); return { err: err ?? undefined, msg: '成交！' }; }
  if (act === 'pedsell') { const r = P.sellSlot(s, st, Number(v)); return typeof r === 'string' ? { err: r, msg: '' } : { msg: `賣出，得到 ${r} 枚金幣` }; }
  if (act === 'pedrob') {
    if (!sure) { sure = true; return { msg: '再按一次就動手' }; }
    sure = false; const r = P.robShop(s, st); return typeof r === 'string' ? { err: r, msg: '' } : { msg: '「小偷！」', rob: r };
  }
  return null;
}

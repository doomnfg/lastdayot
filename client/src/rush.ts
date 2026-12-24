import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { ENDLESS, endlessOf, RUSH_BOSSES, RUSH_HEAL, RUSH_TIERS, rushBoss, rushGot } from '../../shared/rush.ts';
import type { SaveData } from '../../shared/save.ts';
import { rushRule, weekEnd } from '../../shared/weekly.ts';
import type { Board } from '../../shared/weekly.ts';
import { foeName } from '../../shared/world.ts';
import { modal } from './ui.ts';
import { clockText } from './weekly.ts';

const list = (l: [ItemId, number][]) => l.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('・');
/** 排行榜；暱稱由其他玩家輸入，一律以純文字放入 */
function table(b: Board): HTMLElement {
  const t = document.createElement('table'); t.className = 'ranks';
  t.innerHTML = '<tr><th>名次</th><th>玩家</th><th>打倒</th><th>時間</th></tr>';
  const add = (rank: number, name: string, n: number, sec: number, me: boolean) => { const r = t.insertRow(); if (me) r.className = 'me'; for (const x of [`${rank}`, name, `${n} 隻`, clockText(sec)]) r.insertCell().textContent = x; };
  b.rows.forEach((r, i) => add(i + 1, r.name, r.depth, r.seconds, b.me?.rank === i + 1));
  if (b.me && b.me.rank > b.rows.length) add(b.me.rank, b.me.name, b.me.depth, b.me.seconds, true);
  if (!b.rows.length) { const c = t.insertRow().insertCell(); c.colSpan = 4; c.textContent = '本週還沒有人挑戰，搶下第一名吧。'; }
  return t;
}
export function rushPanel(s: SaveData, b: Board, lock: string | null, start: () => void, close: () => void) {
  const r = rushRule(b.week), got = rushGot(s, b.week), left = Math.max(0, weekEnd(b.week) - Date.now());
  const m = modal(`<div class="card wide weekly"><h2>👹 首領連戰</h2><div class="rule"><b>${r.icon} ${r.name}</b><span>${r.text}</span><small>剩 ${Math.floor(left / 864e5)} 天 ${Math.floor(left / 36e5) % 24} 小時換新規則</small></div>
    <p>在競技場連續迎戰 ${RUSH_BOSSES.length} 隻首領，一隻比一隻強；每打倒一隻恢復 ${RUSH_HEAL * 100}% 生命。全部擊敗後可以結算，或繼續無限挑戰。先比打倒的數量，再比時間。裝備由主辦方提供，自己的角色、物品與時間不受影響。</p>
    <p class="tip">${RUSH_BOSSES.map((t, i) => `${i + 1}. ${foeName(t)}`).join('　')}</p>
    <div class="cols"><div><h3>排行榜</h3><div class="board"></div></div><div><h3>本週獎勵</h3>${RUSH_TIERS.map((t, i) => `<p class="tier ${i < got ? 'got' : ''}"><b>${i < got ? '✓' : ''} 打倒 ${t.d} 隻</b>${list(t.items)}</p>`).join('')}</div></div>
    <p class="err">${lock ?? ''}</p><div class="row"><button class="main" id="bsgo" ${lock ? 'disabled' : ''}>開始挑戰</button><button id="bsno">關閉</button></div></div>`);
  m.querySelector('.board')!.append(table(b));
  m.querySelector<HTMLElement>('#bsgo')!.onclick = start; m.querySelector<HTMLElement>('#bsno')!.onclick = close;
}
/** 打倒第九隻後的選擇：結算，或繼續無限挑戰 */
export function rushChoice(kills: number, sec: number, on: () => void, end: () => void) {
  const m = modal(`<div class="card weekly"><h2>🎉 全部擊敗！</h2><p class="total">打倒 ${kills} 隻・${clockText(sec)}</p>
    <p>要在這裡結算，還是繼續<b>無限挑戰</b>？</p>
    <p>・首領從頭輪流登場，下一隻是${foeName(rushBoss(kills))}<br>・每一隻生命 +${Math.round((ENDLESS.hpUp - 1) * 100)}%、傷害 +${Math.round((ENDLESS.dmgUp - 1) * 100)}%，也更快、攻擊更頻繁<br>・每一隻之前恢復 ${RUSH_HEAL * 100}% 生命，並修好裝備、補滿彈藥<br>・打倒 ${RUSH_TIERS.filter((t) => endlessOf(t.d - 1)).map((t) => t.d).join('、')} 隻有額外獎勵</p>
    <p class="tip">選擇繼續時，目前的 ${kills} 隻成績會先送出；之後倒下也不會失去。想提早結束，可從選單結算。</p>
    <div class="row"><button class="main" id="bson">繼續無限挑戰</button><button id="bsend">結算離開</button></div></div>`);
  m.querySelector<HTMLElement>('#bson')!.onclick = on; m.querySelector<HTMLElement>('#bsend')!.onclick = end;
}
export function rushResult(kills: number, sec: number, b: Board | null, prize: [ItemId, number][], err: string, retry: () => void, back: () => void) {
  const all = kills >= RUSH_BOSSES.length;
  const m = modal(`<div class="card wide weekly"><h2>${all ? '🎉 全部擊敗！' : '挑戰結束'}</h2><p class="total">打倒 ${kills > RUSH_BOSSES.length ? `${kills} 隻（無限挑戰 ${kills - RUSH_BOSSES.length} 隻）` : `${kills} / ${RUSH_BOSSES.length} 隻`}${kills ? `・${clockText(sec)}` : ''}</p>${b?.me ? `<p>目前排名第 ${b.me.rank} 名（最佳：${b.me.depth} 隻・${clockText(b.me.seconds)}）</p>` : ''}<p>${prize.length ? `獲得獎勵：${list(prize)}` : b || !kills ? '沒有新的獎勵。' : ''}</p><div class="board"></div><p class="err" role="alert"></p><div class="row">${err ? '<button class="main" id="bsre">重新送出成績</button>' : ''}<button id="bsok" class="${err ? '' : 'main'}">${err ? '放棄並返回' : '返回'}</button></div></div>`);
  if (b) m.querySelector('.board')!.append(table(b));
  m.querySelector('.err')!.textContent = err;
  const re = m.querySelector<HTMLElement>('#bsre'); if (re) re.onclick = retry;
  m.querySelector<HTMLElement>('#bsok')!.onclick = back;
}

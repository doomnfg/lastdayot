import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import type { SaveData } from '../../shared/save.ts';
import { TIERS, tierGot, weekEnd, weekRule } from '../../shared/weekly.ts';
import { rivalOf } from '../../shared/ghost.ts';
import type { GhostRow } from '../../shared/ghost.ts';
import type { Board } from '../../shared/weekly.ts';
import { modal } from './ui.ts';

export const clockText = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const list = (l: [ItemId, number][]) => l.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('・');
/** 排行榜；暱稱由其他玩家輸入，一律以純文字放入 */
function table(b: Board): HTMLElement {
  const t = document.createElement('table'); t.className = 'ranks';
  t.innerHTML = '<tr><th>名次</th><th>玩家</th><th>樓層</th><th>時間</th></tr>';
  const add = (rank: number, name: string, depth: number, sec: number, me: boolean) => { const r = t.insertRow(); if (me) r.className = 'me'; for (const x of [`${rank}`, name, `${depth}`, clockText(sec)]) r.insertCell().textContent = x; };
  b.rows.forEach((r, i) => add(i + 1, r.name, r.depth, r.seconds, b.me?.rank === i + 1));
  if (b.me && b.me.rank > b.rows.length) add(b.me.rank, b.me.name, b.me.depth, b.me.seconds, true);
  if (!b.rows.length) { const c = t.insertRow().insertCell(); c.colSpan = 4; c.textContent = '本週還沒有人挑戰，搶下第一名吧。'; }
  return t;
}
export function weeklyPanel(s: SaveData, b: Board, lock: string | null, rows: GhostRow[], me: number, start: (rival: number | null) => void, close: () => void) {
  const r = weekRule(b.week), got = tierGot(s, b.week), left = Math.max(0, weekEnd(b.week) - Date.now());
  const m = modal(`<div class="card wide weekly"><h2>每週挑戰</h2><div class="rule"><b>${r.icon} ${r.name}</b><span>${r.text}</span><small>剩 ${Math.floor(left / 864e5)} 天 ${Math.floor(left / 36e5) % 24} 小時</small></div>
    <p>每個人都用相同的裝備與等級，走同一座迷宮，比誰走得深；同層比誰快。不限次數，取最佳成績。自己的角色、物品與時間不受影響，中途關閉網頁則該次不計。</p>
    <div class="cols"><div><h3>排行榜</h3><div class="board"></div></div><div><h3>本週獎勵</h3>${TIERS.map((t, i) => `<p class="tier ${i < got ? 'got' : ''}"><b>${i < got ? '✓' : ''} 第 ${t.d} 層</b>${list([['token', t.token], ...t.items])}</p>`).join('')}</div></div>
    <label class="rival"><b>👻 幽靈對手</b><select id="wkghost"></select><small>${rows.length ? '迷宮裡會看到對手當時的走法，到每一層時顯示領先或落後幾秒。' : '本週還沒有走法紀錄；你跑完後，別人就能和你的幽靈比賽。'}</small></label>
    <p class="err">${lock ?? ''}</p><div class="row"><button class="main" id="wkgo" ${lock ? 'disabled' : ''}>開始挑戰</button><button id="wkno">關閉</button></div></div>`);
  m.querySelector('.board')!.append(table(b));
  const pick = m.querySelector<HTMLSelectElement>('#wkghost')!, best = rivalOf(rows, me);
  pick.append(new Option('不顯示', '0'), ...rows.map((x) => new Option(`${x.name}${x.id === me ? '（自己）' : ''}・第 ${x.depth} 層 ${clockText(x.seconds)}`, String(x.id)))); pick.value = String(best ?? 0); pick.disabled = !rows.length;
  m.querySelector<HTMLElement>('#wkgo')!.onclick = () => start(Number(pick.value) || null); m.querySelector<HTMLElement>('#wkno')!.onclick = close;
}
export function weeklyResult(depth: number, sec: number, b: Board | null, prize: [ItemId, number][], err: string, retry: () => void, back: () => void) {
  const m = modal(`<div class="card wide weekly"><h2>挑戰結束</h2><p class="total">抵達第 ${depth} 層・${clockText(sec)}</p>${b?.me ? `<p>目前排名第 ${b.me.rank} 名（最佳：第 ${b.me.depth} 層）</p>` : ''}${prize.length ? `<p>獲得獎勵：${list(prize)}</p>` : `<p>${b ? '沒有新的獎勵。' : ''}</p>`}<div class="board"></div><p class="err" role="alert"></p><div class="row">${err ? '<button class="main" id="wkre">重新送出成績</button>' : ''}<button id="wkok" class="${err ? '' : 'main'}">${err ? '放棄成績並返回' : '返回避難所'}</button></div></div>`);
  if (b) m.querySelector('.board')!.append(table(b));
  m.querySelector('.err')!.textContent = err;
  const re = m.querySelector<HTMLElement>('#wkre'); if (re) re.onclick = retry;
  m.querySelector<HTMLElement>('#wkok')!.onclick = back;
}

import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { modeBest, modeGot, MODES } from '../../shared/modes.ts';
import type { ModeId } from '../../shared/modes.ts';
import type { SaveData } from '../../shared/save.ts';
import { weekEnd } from '../../shared/weekly.ts';
import { modal } from './ui.ts';
import { clockText } from './weekly.ts';

const list = (l: [ItemId, number][]) => l.map(([id, n]) => `${item(id).icon} ${item(id).name}×${n}`).join('・');
export function modePanel(id: ModeId, s: SaveData, week: number, lock: string | null, start: () => void, close: () => void) {
  const d = MODES[id], got = modeGot(s, week, id), left = Math.max(0, weekEnd(week) - Date.now());
  const m = modal(`<div class="card wide weekly"><h2>${d.icon} ${d.name}</h2><p>${d.text}</p><p class="tip">${d.tips.map((t) => `・${t}`).join('<br>')}</p>
    <div class="rule"><b>最佳成績</b><span>${modeBest(s, id) ? `${modeBest(s, id)} ${d.unit}` : '還沒挑戰過'}</span><small>獎勵剩 ${Math.floor(left / 864e5)} 天 ${Math.floor(left / 36e5) % 24} 小時重置</small></div>
    <h3>本週獎勵</h3>${d.tiers.map((t, i) => `<p class="tier ${i < got ? 'got' : ''}"><b>${i < got ? '✓' : ''} ${t.d === 6 && id === 'express' ? '終點獲勝' : `${t.d} ${d.unit}`}</b>${list(t.items)}</p>`).join('')}
    <p class="note">裝備由模式提供，自己的角色、物品與時間不受影響。中途關掉網頁不會保留進度。</p>
    <p class="err">${lock ?? ''}</p><div class="row"><button class="main" id="mdgo" ${lock ? 'disabled' : ''}>開始</button><button id="mdno">關閉</button></div></div>`);
  m.querySelector<HTMLElement>('#mdgo')!.onclick = start; m.querySelector<HTMLElement>('#mdno')!.onclick = close;
}
export function modeResult(id: ModeId, score: number, sec: number, why: string, best: boolean, prize: [ItemId, number][], back: () => void) {
  const d = MODES[id], win = id === 'express' && score > 5;
  const m = modal(`<div class="card weekly"><h2>${win ? '🎉 抵達終點！' : `${d.icon} 挑戰結束`}</h2><p class="total">${win ? '打倒末班車長' : id === 'flame' ? `撐過 ${score} 夜` : `抵達 ${score} 站`}・${clockText(sec)}</p>${best ? '<p><b>新的最佳成績！</b></p>' : ''}<p>${why}</p>
    <p>${prize.length ? `獎勵：${list(prize)}` : score ? '本週這個階段的獎勵已經領過了，再往前推進就有新的。' : '還沒達到第一階獎勵，再試一次吧。'}</p><div class="row"><button class="main" id="mdok">返回避難所</button></div></div>`);
  m.querySelector<HTMLElement>('#mdok')!.onclick = back;
}

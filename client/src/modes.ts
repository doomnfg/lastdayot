import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { BANDS, bandOf, prizesOf, studyOwed } from '../../shared/modeprize.ts';
import type { Prize } from '../../shared/modeprize.ts';
import { DEPTHS, depthText, modeBest, modeGot, MODES, SOUVENIR, souvenirWon, topOf, wearSouvenir, wearsSouvenir } from '../../shared/modes.ts';
import type { ModeId } from '../../shared/modes.ts';
import type { SaveData } from '../../shared/save.ts';
import { titleText } from '../../shared/title.ts';
import { weekEnd } from '../../shared/weekly.ts';
import { sfx } from './audio.ts';
import { modal } from './ui.ts';
import { clockText } from './weekly.ts';

const TITLE_ID: Record<ModeId, string> = { flame: 'flame3', express: 'express3', cart: 'cart2' };
const list = (l: [ItemId, number][]) => l.map(([id, n]) => `<span>${item(id).icon} ${item(id).name}×${n}</span>`).join('');
const prizeText = (p: Prize) => `${list(p.items)}${p.gem ? `<span>💎 隨機${p.gem[0] === 3 ? '完美' : '精緻'}寶石×${p.gem[1]}</span>` : ''}${p.study ? `<span class="study">📘 自選技能熟練度 +${p.study}</span>` : ''}`;
/** 獎勵表；可切換看其他等級，預設是玩家自己的 */
export function modePanel(id: ModeId, s: SaveData, week: number, lock: string | null, start: () => void, close: () => void, act: { save: () => void; study: () => void }) {
  const d = MODES[id], mine = bandOf(s.player.level), left = Math.max(0, weekEnd(week) - Date.now()), k = SOUVENIR[id]; let look = mine;
  const draw = (top = 0) => {
    const got = modeGot(s, week, id), all = DEPTHS[id].length, won = souvenirWon(s, id), up = BANDS[mine + 1], owe = studyOwed(s).length, worn = wearsSouvenir(s, id);
    const m = modal(`<div class="card wide weekly modes"><h2>${d.icon} ${d.name}</h2><p>${d.text}</p><details class="tip"><summary>玩法提示</summary>${d.tips.map((t) => `・${t}`).join('<br>')}</details>
      <div class="rule"><b>最佳成績 ${modeBest(s, id) ? depthText(id, modeBest(s, id)) : '還沒挑戰過'}</b><span>本週已領 ${got}/${all} 階${got < all ? `，還有 ${all - got} 階可領` : '，全部領完了'}</span><small>${Math.floor(left / 864e5)} 天 ${Math.floor(left / 36e5) % 24} 小時後重置</small></div>
      ${owe ? `<div class="rule owe"><span>📘 有 ${owe} 次熟練度還沒選技能</span><button id="mdstudy" class="main">選一個技能</button></div>` : ''}
      <h3>本週獎勵</h3><p class="lead">你的等級：<b>${BANDS[mine].name}</b>（目前 ${s.player.level} 級）${up ? `・升到 ${up.lv} 級，獎勵提升到下一檔` : '・已是最高檔'}</p>
      <div class="bands" role="tablist">${BANDS.map((b, i) => `<button role="tab" data-band="${i}" aria-selected="${i === look}" class="${i === look ? 'on' : ''}">${b.name}${i === mine ? '<small>你的等級</small>' : ''}</button>`).join('')}</div>
      <ol class="tierlist">${prizesOf(id, look).map((t, i) => `<li class="${i < got ? 'got' : i === got ? 'next' : ''}"><b>${depthText(id, t.d)}</b><div>${prizeText(t)}</div><em>${i < got ? '✓ 已領' : i === got ? '下一階' : ''}</em></li>`).join('')}</ol>
      <div class="keep ${won ? 'won' : ''}"><i>${k.icon}</i><div><b>首次達成：${depthText(id, topOf(id))}</b><span>稱號「${k.title}」（${titleText(TITLE_ID[id])}）＋外觀「${k.name}」</span><small>${won ? '已達成；稱號到成就（J）領取。' : '永久保留，每週重置不影響。'}</small></div>${won ? `<button id="mdwear">${worn ? '脫下' : '穿上'}</button>` : ''}</div>
      <p class="note">裝備由模式提供，自己的角色、物品與時間不受影響。中途關掉網頁不會保留進度。</p>
      <div class="row foot">${lock ? `<span class="err">${lock}</span>` : ''}<button class="main" id="mdgo" ${lock ? 'disabled' : ''}>開始</button><button id="mdno">關閉</button></div></div>`), card = m.querySelector('.card')!;
    card.scrollTop = top;
    m.querySelector<HTMLElement>('#mdgo')!.onclick = start; m.querySelector<HTMLElement>('#mdno')!.onclick = close;
    m.querySelectorAll<HTMLElement>('[data-band]').forEach((b) => { b.onclick = () => { look = Number(b.dataset.band); draw(card.scrollTop); }; });
    m.querySelector<HTMLElement>('#mdstudy')?.addEventListener('click', act.study);
    m.querySelector<HTMLElement>('#mdwear')?.addEventListener('click', () => { wearSouvenir(s, id); sfx.pick(); act.save(); draw(card.scrollTop); });
  };
  draw();
}
export function modeResult(id: ModeId, score: number, sec: number, why: string, best: boolean, prize: [ItemId, number][], study: number[], back: () => void) {
  const d = MODES[id], win = id === 'express' && score > 5, any = prize.length || study.length;
  const m = modal(`<div class="card weekly modes"><h2>${win ? '🎉 抵達終點！' : `${d.icon} 挑戰結束`}</h2><p class="total">${id === 'flame' ? `撐過 ${score} 夜` : id === 'cart' ? `跑完 ${score} 段` : win ? depthText(id, score) : `抵達 ${score} 站`}・${clockText(sec)}</p>${best ? '<p><b>新的最佳成績！</b></p>' : ''}<p>${why}</p>
    ${any ? `<div class="loot">${list(prize)}${study.map((n) => `<span class="study">📘 自選技能熟練度 +${n}</span>`).join('')}</div>` : `<p>${score ? '本週這個階段的獎勵已經領過了，再往前推進就有新的。' : '還沒達到第一階獎勵，再試一次吧。'}</p>`}<div class="row"><button class="main" id="mdok">${study.length ? '返回避難所，選技能' : '返回避難所'}</button></div></div>`);
  m.querySelector<HTMLElement>('#mdok')!.onclick = back;
}

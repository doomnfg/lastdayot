import { item } from '../../shared/items.ts';
import type { ItemId } from '../../shared/items.ts';
import { awayGift, canSign, SIGN, sign, signStep, takeAway } from '../../shared/sign.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { modal } from './ui.ts';

const goods = (g: [ItemId, number][]) => g.map(([id, n]) => `<span title="${item(id).name}">${item(id).icon}<small>${item(id).name} ×${n}</small></span>`).join('');
/** 每日簽到與回歸禮 */
export function signPage(g: Game, save: () => void, close: () => void) {
  const s = g.s, now = Date.now(), able = canSign(s, now), at = signStep(s), done = able ? at : at || (s.sign?.n ? SIGN.length : 0), away = s.sign?.away;
  const m = modal(`<div class="card wide sign"><h2>🎁 每日簽到</h2>${away ? `<section class="away"><h3>歡迎回來，你離開了 ${away} 天</h3><div class="goods">${goods(awayGift(away))}</div><button class="main" id="sgback">收下回歸禮</button></section>` : ''}
    <div class="signdays">${SIGN.map((x, i) => `<div class="${i < done ? 'got' : i === at && able ? 'now' : ''}"><b>第 ${i + 1} 天</b>${goods(x)}${i < done ? '<em>✓ 已領</em>' : ''}</div>`).join('')}</div>
    <p class="note">每天可以領一次，漏掉也不會重算；第 7 天之後重新循環。</p><div class="row">${able ? `<button class="${away ? '' : 'main'}" id="sgin">領取第 ${at + 1} 天</button>` : ''}<button id="sgno" class="${able || away ? '' : 'main'}">${able || away ? '晚點再領' : '關閉'}</button></div></div>`);
  const take = (r: [ItemId, number][] | null) => { if (!r) return; for (const [id, n] of r) g.give(id, n); sfx.level(); save(); g.ui.toast(`獲得${r.map(([id, n]) => `${item(id).name} ×${n}`).join('、')}`, 'good'); if (canSign(s, Date.now()) || s.sign?.away) signPage(g, save, close); else close(); };
  const on = (id: string, go: () => void) => { const b = m.querySelector<HTMLElement>(`#${id}`); if (b) b.onclick = go; };
  on('sgback', () => take(takeAway(s))); on('sgin', () => take(sign(s, Date.now()))); on('sgno', close);
}

import { feeOf, free, fuseLock, fusePlan, FUSE_NAME, gemName } from '../../shared/fuse.ts';
import type { FuseRow, FuseTo } from '../../shared/fuse.ts';
import { item } from '../../shared/items.ts';
import { sfx } from './audio.ts';
import type { Game } from './game.ts';
import { modal } from './ui.ts';
import type { UI } from './ui.ts';

const why = (g: Game, to: FuseTo) => (g.orders.length ? '先等製作排程完成' : fuseLock(g.s, to));
/** 寶石加工台上方的兩顆按鈕；放在捲動區外面，不用捲到底 */
export const fuseBar = (g: Game) => `<div class="fusebar">${([2, 3] as const).map((to) => { const no = why(g, to); return `<button data-act="fuse" data-v="${to}" ${no ? 'disabled' : ''}>一鍵合成${FUSE_NAME[to]}<small>${no ?? `可合成 ${fusePlan(g.s, to).n} 次`}</small></button>`; }).join('')}</div>`;
/** 某一級用掉、得到、剩下幾顆 */
function lines(r: FuseRow, to: FuseTo): string {
  const at = (lv: 1 | 2 | 3, use: number, get: number) => (use || get ? `<tr><td>${item(`${r.k}${lv}`).icon} ${gemName(r.k, lv)}</td><td>${r.have[lv - 1]}</td><td class="use">${use ? `−${use}` : ''}</td><td class="get">${get ? `+${get}` : ''}</td><td><b>${r.left[lv - 1]}</b></td></tr>` : '');
  return at(1, r.to2 * 3, 0) + at(2, r.to3 * 3, r.to2) + (to === 3 ? at(3, 0, r.to3) : '');
}
export function openFuse(ui: UI, to: FuseTo) {
  const g = ui.g, no = why(g, to); if (g.paused || ui.mapOpen) return; if (no) { sfx.error(); return ui.toast(no, 'bad'); }
  const p = fusePlan(g.s, to), coin = free(g.s, 'token'), short = p.want > p.n;
  g.keys.clear(); ui.mapOpen = true; g.paused = true; sfx.pick();
  modal(`<div class="card fuse"><h2>一鍵合成${FUSE_NAME[to]}</h2><p class="note">每次用 3 顆合成 1 顆：精緻 ${feeOf(2)} 金幣${to === 3 ? `、完美 ${feeOf(3)} 金幣` : ''}。不足 3 顆的、鎖定的和已經鑲上的都不會動用。</p>
    <table><thead><tr><th>寶石</th><th>現有</th><th>用掉</th><th>得到</th><th>剩下</th></tr></thead><tbody>${p.rows.map((r) => lines(r, to)).join('')}</tbody></table>
    ${short ? `<p class="bad">錢只夠合成 ${p.n} 次（全部要 ${p.want} 次）</p>` : ''}
    <div class="row"><p class="sum"><b>共 ${p.n} 次，花費 🪙 ${p.coin.toLocaleString()}</b>　合成後剩 🪙 ${(coin - p.coin).toLocaleString()}</p><button class="main" id="fuseok">確認合成</button><button id="fuseno">取消</button></div></div>`);
  document.getElementById('fuseno')!.onclick = () => ui.closeMap();
  document.getElementById('fuseok')!.onclick = () => {
    const r = g.fuseGems(to); ui.closeMap(); if (r.err) return; sfx.rare();
    const sum = ([2, 3] as const).map((k) => [k, r.made.filter((x) => x.out.endsWith(String(k))).length] as const).filter(([, n]) => n);
    ui.toast(`合成完成：${sum.map(([k, n]) => `${FUSE_NAME[k]} ${n} 次`).join('、')}${r.extra ? `・大師之手多得 ${r.extra} 顆` : ''}${r.saved ? `・省下 ${r.saved} 次材料` : ''}`, 'good');
  };
}

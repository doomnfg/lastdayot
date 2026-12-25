import { saveKit } from '../../shared/follow.ts';
import { item } from '../../shared/items.ts';
import { sfx } from './audio.ts';
import { modal } from './ui.ts';
import type { UI } from './ui.ts';

const KEY = 'ld.kitall';
/** 清單外的物品也收進箱子 */
export const kitAll = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
/** 出門清單：調整數量、記住目前的背包 */
export function kitPage(ui: UI) {
  const g = ui.g, s = g.s; g.keys.clear(); ui.mapOpen = true; g.paused = true;
  const m = modal('<div class="card kit"><h2>🎒 出門清單</h2><p>按一次「補貨」，就從家裡的箱子補到這些數量，多的收回去。鎖定的物品與裝備不會動。</p><div class="kitlist"></div><label class="hidebox"><input type="checkbox"> 清單外的物品也收進箱子</label><div class="row"><button id="kitsave">記住目前背包</button><button class="main" id="kitgo">補貨</button><button id="kitno">關閉</button></div></div>');
  const box = m.querySelector<HTMLElement>('.kitlist')!, all = m.querySelector<HTMLInputElement>('input')!, on = (id: string, go: () => void) => { m.querySelector<HTMLElement>(`#${id}`)!.onclick = go; };
  all.checked = kitAll(); all.onchange = () => { try { localStorage.setItem(KEY, all.checked ? '1' : '0'); } catch { /* 只影響這次 */ } };
  const draw = () => {
    box.innerHTML = s.kit?.map(([id, n], i) => `<div><span class="ic">${item(id).icon}</span><b>${item(id).name}</b><button data-k="${i}" data-n="-1" aria-label="${item(id).name}減少">−</button><em>${n}</em><button data-k="${i}" data-n="1" aria-label="${item(id).name}增加">＋</button></div>`).join('') ?? '<p class="note">還沒有清單。先把要帶的東西放進背包，再按「記住目前背包」。</p>';
    m.querySelector<HTMLButtonElement>('#kitgo')!.disabled = !s.kit;
  };
  box.onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-k]'); if (!b || !s.kit) return;
    const k = s.kit[Number(b.dataset.k)], step = k[1] >= 50 ? 10 : k[1] > 10 || (k[1] === 10 && b.dataset.n === '1') ? 5 : 1;
    k[1] = Math.min(9999, k[1] + step * Number(b.dataset.n)); if (k[1] <= 0) s.kit.splice(s.kit.indexOf(k), 1); if (!s.kit.length) delete s.kit;
    sfx.pick(); ui.save(); draw();
  };
  on('kitsave', () => { const n = saveKit(s); if (n) sfx.build(); else sfx.error(); ui.save(); draw(); });
  on('kitgo', () => { ui.closeMap(); ui.packUp(); }); on('kitno', () => ui.closeMap());
  draw();
}

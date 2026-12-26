import { item } from '../../shared/items.ts';
import type { Meet, Result } from '../../shared/roadside.ts';
import { canPick } from '../../shared/roadside.ts';
import type { SaveData } from '../../shared/save.ts';
import { stock } from '../../shared/stock.ts';

/** 荒野巧遇的卡片 */
export const meetHtml = (s: SaveData, m: Meet) => `<div class="card meet"><small class="tagline">荒野巧遇</small><h2><em>${m.icon}</em> ${m.name}</h2><p>${m.text}</p><div class="opts">${m.opts.map((o, i) => `<button data-opt="${i}" ${canPick(s, o) ? '' : 'disabled'}>${o.label}${o.need ? `<small class="${canPick(s, o) ? '' : 'no'}">${item(o.need[0]).icon} ${item(o.need[0]).name} ${stock(s, o.need[0])}/${o.need[1]}</small>` : ''}</button>`).join('')}</div></div>`;
const sign = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);
export function resultHtml(m: Meet, r: Result): string {
  const got = [...(r.give ?? []).map(([id, n]) => `${item(id).icon} ${item(id).name} ×${n}`), ...(r.hp ? [`${r.hp > 0 ? '💚' : '💔'} 生命 ${r.hp > 0 ? '+' : '−'}${Math.round(Math.abs(r.hp) * 100)}%`] : []), ...(r.food ? [`🍖 飽食 ${sign(r.food)}`] : []), ...(r.water ? [`💧 水分 ${sign(r.water)}`] : []), ...(r.rep ? [`🏘️ 聲望 ${sign(r.rep)}`] : []), ...(r.merit ? [`🎖️ 功勳 +${r.merit}`] : []), ...(r.xp ? [`經驗 +${r.xp}`] : []), ...(r.min ? [`⏳ 過了 ${r.min} 分鐘`] : [])];
  return `<div class="card meet"><small class="tagline">荒野巧遇</small><h2><em>${m.icon}</em> ${m.name}</h2><p>${r.text}</p>${got.length ? `<div class="gotlist">${got.map((x) => `<span>${x}</span>`).join('')}</div>` : ''}${r.foes ? `<p class="no">⚔️ ${r.foes.length} 個敵人朝你撲來！</p>` : ''}<div class="row"><button class="main" id="stay">${r.foes ? '準備戰鬥' : '繼續上路'}</button></div></div>`;
}

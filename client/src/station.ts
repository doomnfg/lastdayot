import { item } from '../../shared/items.ts';
import type { Cost } from '../../shared/recipes.ts';
import type { SaveData } from '../../shared/save.ts';
import { floorOf, RAIL_COST, railPut, railStock } from '../../shared/shaft.ts';
import type { ZoneId } from '../../shared/zones.ts';

const W = 420, X0 = 14, LEN = W - X0 * 2;
/** 車站的修理圖：放入的材料變成實體，還缺的只畫虛線 */
export function railArt(s: SaveData, z: ZoneId): string {
  const cost = Object.entries(RAIL_COST[floorOf(z)]), got = (id: string) => railPut(s, z, id);
  const on = (yes: boolean, color: string) => (yes ? `fill="${color}" stroke="#0008"` : 'class="gap"');
  let ties = '', rails = '', extra = '';
  for (const [id, n] of cost) for (let i = 0; i < n!; i++) {
    const yes = i < got(id);
    if (id === 'plank') { const w = LEN / n!; ties += `<rect x="${X0 + w * i + w * 0.22}" y="24" width="${w * 0.56}" height="72" rx="2" ${on(yes, '#8a5f38')}/>`; }
    else if (id === 'iron_bar') { const per = Math.ceil(n! / 2), w = LEN / per; rails += `<rect x="${X0 + w * (i % per) + 1}" y="${i < per ? 36 : 76}" width="${w - 2}" height="8" rx="1.5" ${on(yes, '#aeb8bf')}/>`; }
    else if (id === 'nails') { const per = Math.ceil(n! / 2); extra += `<circle cx="${X0 + LEN / per * (i % per + 0.5)}" cy="${i < per ? 40 : 80}" r="4.5" ${on(yes, '#f0d9a0')}/>`; }
    else { const x = X0 + LEN / n! * (i + 0.5), c = id === 'copper_bar' ? '#e08a4a' : '#e6eef5'; extra += `<path d="M${x} 60v-46" ${yes ? `stroke="${c}" stroke-width="3"` : 'class="gap"'}/><circle cx="${x}" cy="12" r="8" ${on(yes, c)}/><rect x="${x - 11}" y="52" width="22" height="16" rx="3" ${on(yes, c)}/>`; }
  }
  return `<svg class="railart" viewBox="0 0 ${W} 108" role="img" aria-label="車站修理圖">${ties}${rails}${extra}</svg>`;
}
/** 每種材料一格：圖示、進度，以及手邊可以放的數量 */
export const railParts = (s: SaveData, z: ZoneId): string => partTiles(RAIL_COST[floorOf(z)], (id) => railPut(s, z, id), (id) => railStock(s, id));
/** 分次放入的材料格；車站、主線、投資與升級共用 */
export const partTiles = (cost: Cost, put: (id: string) => number, have: (id: string) => number, attr = ''): string => Object.entries(cost).map(([id, n]) => {
  const p = put(id), h = have(id), full = p >= n!, d = item(id);
  return `<button ${attr} class="part ${full ? 'full' : h ? 'can' : ''}" data-part="${id}" ${full || !h ? 'disabled' : ''} aria-label="${d.name}，已放 ${p}/${n}，手邊有 ${h}"><span class="ic">${d.icon}</span><b>${d.name}</b><i><s style="width:${p / n! * 100}%"></s></i><em>${p}/${n}</em><small class="${!full && !h ? 'no' : ''}">${full ? '✓ 已放滿' : h ? `可放 ${Math.min(h, n! - p)}・手邊 ${h}` : `還缺 ${n! - p}`}</small></button>`;
}).join('');

import type { Cost } from '../../shared/recipes.ts';
import type { SaveData } from '../../shared/save.ts';
import { putOf, restOf } from '../../shared/put.ts';
import { stock } from '../../shared/stock.ts';
import { partTiles } from './station.ts';

/** 分次放入的材料列；面板內用 data-act，對話框用 data-put 處理 */
export function partsRow(s: SaveData, key: string, cost: Cost): string {
  const put = putOf(s, key), rest = Object.keys(restOf(s, key, cost)), any = rest.some((id) => stock(s, id) > 0);
  return `<div class="deposit"><div class="parts">${partTiles(cost, (id) => put[id] ?? 0, (id) => stock(s, id), `data-act="put" data-v="${key}" data-put="${key}"`)}</div>${rest.length ? `<button data-act="put" data-v="${key}" data-put="${key}" ${any ? '' : 'disabled'}>全部放入</button>` : ''}</div>`;
}

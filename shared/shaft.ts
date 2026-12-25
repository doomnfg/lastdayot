import { count, removeItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { Cost } from './recipes.ts';
import type { SaveData, ZoneState } from './save.ts';
import { pay, putStores, stock, stores } from './stock.ts';
import { MINE } from './zones.ts';
import type { NodeType, ZoneId } from './zones.ts';

/** 礦車軌道：每層修好車站後可以互通，並把礦石送回避難所 */
export interface Rail { /** 修好的車站數，由 B1 開始 */ n: number; /** 挖到的礦石自動送回家 */ auto?: boolean; /** 下一座車站已經放入的材料 */ put?: Record<string, number> }
export const RAIL_COST: Cost[] = [{ iron_bar: 8, plank: 10, nails: 10 }, { iron_bar: 10, plank: 12, copper_bar: 4 }, { iron_bar: 12, plank: 14, silver_bar: 3 }];
export const STATION = { x: -1.15, z: 23.2 };
export const floorOf = (z: ZoneId) => MINE.indexOf(z);
export const railUp = (s: SaveData, z: ZoneId) => floorOf(z) >= 0 && (s.rail?.n ?? 0) > floorOf(z);
/** 這一層車站已經放入的數量 */
export const railPut = (s: SaveData, z: ZoneId, id: string) => (railUp(s, z) ? (RAIL_COST[floorOf(z)] as Record<string, number>)[id] ?? 0 : (s.rail?.n ?? 0) === floorOf(z) ? s.rail?.put?.[id] ?? 0 : 0);
/** 把材料放進這一層的車站，有多少放多少；不指定就全部都放。放滿後修好，要依序修 */
export function fixRail(s: SaveData, z: ZoneId, only?: string): { n: number; done: boolean } | string {
  const i = floorOf(z), n = s.rail?.n ?? 0;
  if (i < 0) return '這裡沒有軌道';
  if (n > i) return '這一站已經修好了';
  if (n < i) return `先修好 B${n + 1} 的車站`;
  const cost = RAIL_COST[i], put = { ...s.rail?.put }; let sum = 0;
  for (const [id, need] of Object.entries(cost)) {
    if (only && id !== only) continue;
    const k = Math.min(need - (put[id] ?? 0), railStock(s, id)); if (k <= 0) continue;
    takeRail(s, id, k); put[id] = (put[id] ?? 0) + k; sum += k;
  }
  if (!sum) return '身上和儲物箱都沒有還缺的材料';
  const done = Object.entries(cost).every(([id, need]) => (put[id] ?? 0) >= need), { put: _, ...rest } = s.rail ?? { n };
  s.rail = done ? { ...rest, n: i + 1 } : { ...rest, n, put };
  return { n: sum, done };
}
/** 修車站的材料：背包不夠時，用避難所儲物箱的 */
export const railStock = (s: SaveData, id: string) => stock(s, id) + (s.player.zone === 'home' ? 0 : stores(s).reduce((a, x) => a + count(x.slots, id), 0));
function takeRail(s: SaveData, id: string, n: number) {
  const k = Math.min(n, stock(s, id));
  if (k) pay(s, { [id]: k });
  let left = n - k;
  for (const x of stores(s)) { const m = Math.min(left, count(x.slots, id)); if (m) { removeItem(x.slots, id, m); left -= m; } }
}
export const HAUL: ItemId[] = ['stone', 'iron_ore', 'copper_ore', 'silver_ore', 'titan_ore', 'meteor_ore'];
/** 把背包裡的礦石送回儲物箱；回傳送走的數量 */
export function haul(s: SaveData): number {
  let sent = 0;
  for (const id of HAUL) { const n = count(s.inv, id); if (!n) continue; const left = putStores(s, id, n); if (n > left) { removeItem(s.inv, id, n - left); sent += n - left; } }
  return sent;
}

/** 礦坑事件：每層每次重生抽一種 */
export type ShaftEvent = 'cavein' | 'gas' | 'vault' | 'trapped';
export const EVENT_TEXT: Record<ShaftEvent, { icon: string; name: string; say: string }> = {
  cavein: { icon: '🪨', name: '坍方', say: '岩層發出不安的聲響，挖太多可能會塌下來' },
  gas: { icon: '☁️', name: '瓦斯區', say: '空氣裡有瓦斯味。別在綠霧裡拿火把、開槍或丟火' },
  vault: { icon: '💰', name: '隱藏寶庫', say: '礦工留下記號：這一層的礦脈後面藏著東西' },
  trapped: { icon: '🆘', name: '受困礦工', say: '有人在敲石頭求救！位置標在小地圖上' },
};
const KINDS = Object.keys(EVENT_TEXT) as ShaftEvent[];
/** 這一層的事件；完成後為 null */
export function shaftEvent(z: ZoneId, st: Pick<ZoneState, 'seed' | 'gone'>): ShaftEvent | null {
  if (floorOf(z) < 0 || st.gone.includes('ev:done')) return null;
  const n = (Math.imul((st.seed >>> 0) + floorOf(z) * 7919, 2654435761) >>> 0) % 5;
  return KINDS[n] ?? null;
}
/** 挖幾條礦脈會觸發坍方或挖到寶庫；坍方的逃生秒數與沒逃出去的傷害比例 */
export const CAVEIN = { after: 5, sec: 45, hurt: 0.55, veins: 4 }, VAULT_AFTER = 4;
export const GAS = { n: 4, r: 4.2, dmg: 42, tick: 2 };
/** 坍方後露出的礦脈 */
export const richest = (z: ZoneId): NodeType => (['copper', 'titan', 'meteor'] as NodeType[])[Math.max(0, floorOf(z))];
export const TRAPPED_ITEMS: [ItemId, number][][] = [[['token', 12], ['copper_ore', 10], ['dynamite', 2]], [['token', 18], ['silver_ore', 6], ['dynamite', 3]], [['token', 26], ['titan_ore', 6], ['dynamite', 4]]];
/** 封死的密室裡的礦脈 */
export const SEALED: NodeType[] = ['silver', 'titan', 'meteor'];
export const validRail = (x: unknown) => { const r = x as Rail; return typeof x === 'object' && x !== null && Number.isInteger(r.n) && r.n >= 0 && r.n <= RAIL_COST.length && (r.auto === undefined || typeof r.auto === 'boolean') && validPut(r); };
const validPut = (r: Rail) => { if (r.put === undefined) return true; const c = RAIL_COST[r.n] as Record<string, number> | undefined; return !!c && typeof r.put === 'object' && r.put !== null && !Array.isArray(r.put) && Object.entries(r.put).every(([id, k]) => Object.hasOwn(c, id) && Number.isInteger(k) && k >= 0 && k <= c[id]); };

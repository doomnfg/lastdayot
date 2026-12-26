import { giveItem } from './inventory.ts';
import { isItem, item } from './items.ts';
import type { ItemId } from './items.ts';
import { worth } from './market.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, sources, stock } from './stock.ts';
import { townTier } from './growth.ts';
import { repRank } from './village.ts';

/** 村莊擺攤：把多的物資放上攤位定價，依真實時間慢慢賣掉，關掉遊戲也會繼續賣 */
export interface Lot { id: ItemId; n: number; /** 單價相對參考價的倍率 */ p: number; /** 累積的銷售進度（件） */ acc: number }
export interface Stall { lots: Lot[]; cash: number; /** 上次結算的真實時間（毫秒） */ at: number; sold: number }
export const STALL = { slots: 3, /** 每格每小時賣出的參考價值（代幣） */ rate: 2.5, cap: 24, max: 200 };
export const PRICES = [0.7, 1, 1.5, 2, 3];
export const newStall = (now: number): Stall => ({ lots: [], cash: 0, at: now, sold: 0 });
/** 聲望越高，能用的攤位格越多（3 到 7 格）；升格成鎮與城各再多 1 格 */
export const stallSlots = (s: SaveData) => STALL.slots + repRank(s) + townTier(s);
/** 能上架的東西：可堆疊、有參考價的物品 */
export const canSell = (id: string) => isItem(id) && item(id).stack > 1 && worth(id) > 0;
export const goodsFor = (s: SaveData): [ItemId, number][] => [...new Set(sources(s).flatMap((l) => l.flatMap((x) => (x && canSell(x.id) ? [x.id as ItemId] : []))))].map((id): [ItemId, number] => [id, stock(s, id)]).filter(([, n]) => n > 0).sort((a, b) => worth(b[0]) * b[1] - worth(a[0]) * a[1]);
/** 每小時賣幾件：越便宜賣越快 */
export const pace = (l: Pick<Lot, 'id' | 'p'>) => STALL.rate / worth(l.id) / l.p ** 1.6;
export const priceEach = (l: Pick<Lot, 'id' | 'p'>) => worth(l.id) * l.p;
/** 結算到現在；回傳這段時間賣出的件數。一次最多補算 24 小時 */
export function settle(s: SaveData, now: number): number {
  const t = s.stall; if (!t) return 0;
  const h = Math.max(0, Math.min(STALL.cap, (now - t.at) / 36e5)); t.at = now; let out = 0;
  for (const l of t.lots) {
    l.acc += h * pace(l); const n = Math.min(l.n, Math.floor(l.acc + 1e-9));
    if (n > 0) { l.n -= n; l.acc -= n; t.cash += n * priceEach(l); t.sold += n; out += n; }
  }
  t.lots = t.lots.filter((l) => l.n > 0); return out;
}
export function putLot(s: SaveData, id: string, n: number, p: number, now: number): string | null {
  const t = (s.stall ??= newStall(now));
  if (!canSell(id)) return '這個物品不能上架';
  if (!PRICES.includes(p) || !Number.isInteger(n) || n < 1 || n > STALL.max) return `一次最多上架 ${STALL.max} 個`;
  settle(s, now); if (t.lots.length >= stallSlots(s)) return '攤位滿了';
  if (!pay(s, { [id]: n })) return `${item(id).name}不足`;
  t.lots.push({ id: id as ItemId, n, p, acc: 0 }); return null;
}
export function dropLot(s: SaveData, i: number, now: number): string | null {
  settle(s, now); const l = s.stall?.lots[i]; if (!l) return '已經賣完了';
  const back = snapshot(s); if (giveItem(s, l.id, l.n)) { back(); return '背包已滿'; } s.stall!.lots.splice(i, 1); return null;
}
/** 收下貨款；不滿 1 代幣的零頭留在攤位 */
export function collect(s: SaveData, now: number): number | string {
  settle(s, now); const t = s.stall, n = Math.floor((t?.cash ?? 0) + 1e-6); if (!t || n < 1) return '還沒有貨款';
  const back = snapshot(s); if (giveItem(s, 'token', n)) { back(); return '背包已滿'; } t.cash = Math.max(0, t.cash - n); return n;
}
export const validStall = (x: unknown) => { const t = x as Stall, num = (v: unknown, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= hi; return typeof t === 'object' && t !== null && num(t.cash, 1e7) && num(t.at, 1e14) && num(t.sold, 1e9) && Array.isArray(t.lots) && t.lots.length <= 12
  && t.lots.every((l) => typeof l === 'object' && l !== null && isItem(l.id) && Number.isInteger(l.n) && l.n > 0 && l.n <= STALL.max && PRICES.includes(l.p) && num(l.acc, 1e6)); };

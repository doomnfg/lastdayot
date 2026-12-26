import { addStack, giveItem, validSlot } from './inventory.ts';
import type { Stack } from './inventory.ts';
import { isItem, item } from './items.ts';
import type { ItemId } from './items.ts';
import { worth } from './market.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, sources, stock } from './stock.ts';
import { townTier } from './growth.ts';
import { repRank } from './village.ts';

/** 村莊擺攤：把多的物資放上攤位定價，依真實時間慢慢賣掉，關掉遊戲也會繼續賣 */
export interface Lot { id: ItemId; n: number; /** 單價相對參考價的倍率 */ p: number; /** 累積的銷售進度（件） */ acc: number; /** 裝備逐件記錄，保留耐久與強化；依序賣出 */ g?: Stack[] }
export interface Stall { lots: Lot[]; cash: number; /** 上次結算的真實時間（毫秒） */ at: number; sold: number }
export const STALL = { slots: 3, /** 每格每小時賣出的參考價值（金幣） */ rate: 2.5, cap: 24, max: 200, /** 裝備賣得比一般物資快 */ gear: 2, /** 同款裝備一格最多幾件 */ gears: 10 };
export const PRICES = [0.7, 1, 1.5, 2, 3];
export const newStall = (now: number): Stall => ({ lots: [], cash: 0, at: now, sold: 0 });
/** 聲望越高，能用的攤位格越多（3 到 7 格）；升格成鎮與城各再多 1 格 */
export const stallSlots = (s: SaveData) => STALL.slots + repRank(s) + townTier(s);
/** 能上架的東西：可堆疊、有參考價的物品 */
export const canSell = (id: string) => isItem(id) && item(id).stack > 1 && worth(id) > 0;
export const goodsFor = (s: SaveData): [ItemId, number][] => [...new Set(sources(s).flatMap((l) => l.flatMap((x) => (x && canSell(x.id) ? [x.id as ItemId] : []))))].map((id): [ItemId, number] => [id, stock(s, id)]).filter(([, n]) => n > 0).sort((a, b) => worth(b[0]) * b[1] - worth(a[0]) * a[1]);
/** 裝備的參考價：依耐久打折，強化、詞綴、附魔與寶石另外加價 */
export function gearWorth(x: Stack): number {
  const full = item(x.id).dur ?? 1;
  return worth(x.id) * (0.3 + 0.7 * Math.min(1, (x.d ?? full) / full)) * (1 + (x.u ?? 0) * 0.15 + (x.a?.length ?? 0) * 0.15 + (x.e ? 0.2 : 0)) + (x.g ?? []).reduce((a, k) => a + worth(k) * 0.6, 0);
}
/** 能上架的裝備：武器、防具與工具；沒有參考價的異世界、節慶與設計圖限定裝備不能賣 */
export const canGear = (id: string) => isItem(id) && !!item(id).dur && item(id).stack === 1 && worth(id) > 0;
/** 沒有強化、改造、詞綴、附魔或寶石 */
export const plain = (x: Stack) => !x.u && !x.a?.length && !x.e && !x.g?.length && !x.m?.length;
export interface GearAt { key: string; st: Stack }
/** 可以上架的裝備，不含已鎖定與穿在身上的 */
export const gearsFor = (s: SaveData): GearAt[] => sources(s).flatMap((l, a) => l.flatMap((x, i) => (x && !x.k && canGear(x.id) ? [{ key: `${a}:${i}`, st: x }] : []))).sort((a, b) => gearWorth(b.st) - gearWorth(a.st));
/** 選了一件之後，可以一起上架的同款；特別的裝備只賣自己這一件 */
export const alike = (s: SaveData, key: string): GearAt[] => { const all = gearsFor(s), me = all.find((x) => x.key === key); return !me ? [] : plain(me.st) ? [me, ...all.filter((x) => x !== me && x.st.id === me.st.id && plain(x.st))].slice(0, STALL.gears) : [me]; };
type Priced = Pick<Lot, 'id' | 'p' | 'g'>;
const base = (l: Priced) => (l.g?.length ? gearWorth(l.g[0]) : worth(l.id));
/** 每小時賣幾件：越便宜賣越快 */
export const pace = (l: Priced) => (STALL.rate * (l.g ? STALL.gear : 1)) / base(l) / l.p ** 1.6;
export const priceEach = (l: Priced) => base(l) * l.p;
/** 全部賣完還要幾小時、共得多少 */
export const lotHours = (l: Pick<Lot, 'id' | 'p' | 'g' | 'n' | 'acc'>) => (l.g ? l.g.reduce((a, x, i) => a + (i ? 1 : 1 - l.acc) / pace({ ...l, g: [x] }), 0) : (l.n - l.acc) / pace(l));
export const lotTotal = (l: Pick<Lot, 'id' | 'p' | 'g' | 'n'>) => (l.g ? l.g.reduce((a, x) => a + gearWorth(x) * l.p, 0) : l.n * priceEach(l));
/** 結算到現在；回傳這段時間賣出的件數。一次最多補算 24 小時 */
export function settle(s: SaveData, now: number): number {
  const t = s.stall; if (!t) return 0;
  const h = Math.max(0, Math.min(STALL.cap, (now - t.at) / 36e5)); t.at = now; let out = 0;
  for (const l of t.lots) {
    if (l.g) { // 每件價值不同，一件一件結算
      let rest = h;
      while (l.g.length) { const need = (1 - l.acc) / pace(l); if (rest < need - 1e-9) { l.acc += rest * pace(l); break; } rest = Math.max(0, rest - need); t.cash += priceEach(l); t.sold++; out++; l.acc = 0; l.g.shift(); }
      l.n = l.g.length; continue;
    }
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
/** 上架裝備；keys 為 gearsFor 給的位置，必須是同一款 */
export function putGear(s: SaveData, keys: string[], p: number, now: number): string | null {
  const t = (s.stall ??= newStall(now)), all = gearsFor(s), got = keys.map((k) => all.find((x) => x.key === k));
  if (!got.length || got.length > STALL.gears || new Set(keys).size !== keys.length || got.some((x) => !x || x.st.id !== got[0]!.st.id)) return '這件裝備不能上架';
  if (!PRICES.includes(p)) return '價格不正確';
  settle(s, now); if (t.lots.length >= stallSlots(s)) return '攤位滿了';
  const lists = sources(s); for (const k of keys) { const [a, i] = k.split(':').map(Number); lists[a][i] = null; }
  t.lots.push({ id: got[0]!.st.id as ItemId, n: got.length, p, acc: 0, g: got.map((x) => x!.st) }); return null;
}
export function dropLot(s: SaveData, i: number, now: number): string | null {
  settle(s, now); const l = s.stall?.lots[i]; if (!l) return '已經賣完了';
  const back = snapshot(s); if (l.g ? l.g.some((x) => addStack(s.inv, x) > 0) : giveItem(s, l.id, l.n)) { back(); return '背包已滿'; } s.stall!.lots.splice(i, 1); return null;
}
/** 收下貨款；不滿 1 金幣的零頭留在攤位 */
export function collect(s: SaveData, now: number): number | string {
  settle(s, now); const t = s.stall, n = Math.floor((t?.cash ?? 0) + 1e-6); if (!t || n < 1) return '還沒有貨款';
  const back = snapshot(s); if (giveItem(s, 'token', n)) { back(); return '背包已滿'; } t.cash = Math.max(0, t.cash - n); return n;
}
export const validStall = (x: unknown) => { const t = x as Stall, num = (v: unknown, hi: number) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= hi; return typeof t === 'object' && t !== null && num(t.cash, 1e7) && num(t.at, 1e14) && num(t.sold, 1e9) && Array.isArray(t.lots) && t.lots.length <= 12
  && t.lots.every((l) => typeof l === 'object' && l !== null && isItem(l.id) && Number.isInteger(l.n) && l.n > 0 && l.n <= STALL.max && PRICES.includes(l.p) && num(l.acc, 1e6)
    && (l.g === undefined || (Array.isArray(l.g) && l.g.length === l.n && l.n <= STALL.gears && l.g.every((g) => g !== null && g.id === l.id && canGear(g.id) && validSlot(g))))); };

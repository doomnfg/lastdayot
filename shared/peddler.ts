import { count, giveItem, newStack, removeItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import { item } from './items.ts';
import { worth } from './market.ts';
import type { SaveData, ZoneState } from './save.ts';
import { hash, rng } from './worldgen.ts';

/** 迷宮商人：賣六樣貨、收購多餘的東西。可以偷，但店主會翻臉追殺，三天內其他店都漲價 */
export interface Ware { id: ItemId; n: number; price: number }
const POOL: [ItemId, number, number, number][] = [ // 物品、數量、價格、最淺樓層
  ['bandage', 4, 6, 1], ['stew', 2, 9, 1], ['water', 4, 6, 1], ['medkit', 2, 20, 1], ['ammo_9mm', 30, 20, 1], ['shell', 15, 16, 1], ['repair_kit', 2, 14, 1], ['antidote', 2, 9, 1], ['splint', 2, 8, 1], ['grenade', 3, 16, 2],
  ['adrenaline', 1, 18, 3], ['parts', 4, 26, 3], ['whetstone', 1, 26, 3], ['ammo_rifle', 15, 32, 4], ['skill_book', 1, 60, 4], ['titan_ore', 6, 26, 5], ['blueprint', 2, 32, 6], ['meteor_ore', 5, 42, 8], ['helmet', 1, 30, 2], ['shotgun', 1, 95, 5], ['rifle', 1, 115, 8],
];
export const SHOP_N = 6, SHOP_KEY = 'shop', KEEPER = 'keeper', GRUDGE = 3 * 1440;
/** 收購價：參考價的四成 */
export const PAY = 0.4;
const STOLEN = 'shop:stolen';
/** 這家店的貨單：第一樣固定是回家捲軸 */
export function waresOf(seed: number, d: number): Ware[] {
  const R = rng((seed ^ hash(`wares${d}`)) >>> 0), pool = POOL.filter((x) => x[3] <= d), out: Ware[] = [{ id: 'home_scroll', n: 1, price: 12 }];
  while (out.length < SHOP_N && pool.length) { const [id, n, price] = pool.splice(Math.floor(R() * pool.length), 1)[0]; out.push({ id, n, price: Math.max(1, Math.round(price * (0.8 + R() * 0.4))) }); }
  return out;
}
/** 架上的貨與店主的現金；存在這一層的狀態裡，最後一格是現金 */
export const shelf = (st: ZoneState, d: number) => (st.loot[SHOP_KEY] ??= [...waresOf(st.seed, d).map((w) => ({ ...newStack(w.id), n: w.n })), { ...newStack('token'), n: Math.min(300, 40 + d * 4) }]);
export const cashOf = (st: ZoneState, d: number) => shelf(st, d)[SHOP_N]?.n ?? 0;
export const stolen = (st: ZoneState) => st.gone.includes(STOLEN);
export const angry = (s: SaveData) => s.time < (s.maze.grudge ?? 0);
export const wareCost = (s: SaveData, w: Ware) => w.price * (angry(s) ? 2 : 1);
export function buyWare(s: SaveData, st: ZoneState, i: number): string | null {
  const rack = shelf(st, s.maze.d), w = waresOf(st.seed, s.maze.d)[i];
  if (!w || !rack[i] || i >= SHOP_N || stolen(st)) return '已經賣完了';
  const cost = wareCost(s, w);
  if (count(s.inv, 'token') < cost) return '身上的金幣不足';
  const before = s.inv.map((x) => x && { ...x });
  removeItem(s.inv, 'token', cost);
  if (giveItem(s, w.id, w.n)) { s.inv = before; return '背包已滿'; }
  rack[i] = null;
  const c = rack[SHOP_N]; if (c) c.n = Math.min(999, c.n + cost); else rack[SHOP_N] = { ...newStack('token'), n: Math.min(999, cost) };
  return null;
}
/** 店主願意付的金幣；不收的回傳 0 */
export const offerFor = (id: string, n: number) => (id === 'token' ? 0 : Math.floor(worth(id) * n * PAY));
/** 賣掉背包裡的一整格；有改造、附魔或磨損的不收 */
export function sellSlot(s: SaveData, st: ZoneState, i: number): number | string {
  const x = s.inv[i], cash = cashOf(st, s.maze.d);
  if (!x || stolen(st)) return '沒有東西可賣';
  const pay = canSell(s, i);
  if (!pay) return '店主不收這個';
  if (pay > cash) return `店主只剩 ${cash} 枚金幣`;
  const before = s.inv.map((y) => y && { ...y });
  s.inv[i] = null;
  if (giveItem(s, 'token', pay)) { s.inv = before; return '背包已滿'; }
  const c = shelf(st, s.maze.d)[SHOP_N]!; c.n -= pay; if (!c.n) shelf(st, s.maze.d)[SHOP_N] = null;
  return pay;
}
export function canSell(s: SaveData, i: number): number {
  const x = s.inv[i];
  if (!x || Object.keys(x).some((k) => k !== 'id' && k !== 'n' && k !== 'd') || (x.d !== undefined && x.d < (item(x.id).dur ?? 0))) return 0;
  return offerFor(x.id, x.n);
}
/** 把架上剩下的貨全部抱走；放不下的留在地上由畫面處理 */
export function robShop(s: SaveData, st: ZoneState): { id: string; n: number }[] | string {
  if (stolen(st)) return '這裡已經沒有店了';
  const rack = shelf(st, s.maze.d), left: { id: string; n: number }[] = [];
  if (!rack.slice(0, SHOP_N).some(Boolean)) return '架上已經空了';
  for (const x of rack.slice(0, SHOP_N)) if (x) { const n = giveItem(s, x.id, x.n); if (n) left.push({ id: x.id, n }); }
  rack.fill(null); st.gone.push(STOLEN); s.maze.grudge = s.time + GRUDGE;
  return left;
}

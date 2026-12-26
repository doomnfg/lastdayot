import { below } from './cellar.ts';
import { RICH, RICH_MAX, WET } from './farm.ts';
import { TREES } from './orchard.ts';
import { giveItem } from './inventory.ts';
import type { Building, SaveData } from './save.ts';
import { pay, putStores, stock } from './stock.ts';
import type { ItemId } from './items.ts';
import { usedToday, useToday } from './village.ts';
import { irand } from './worldgen.ts';
import type { FruitTree } from './zones.ts';

/** 果園與酒窖：在家種果樹、施肥、灑水器、蜂箱與釀酒桶 */

// ---------- 果樹 ----------
/** 第一次結果與之後每次結果的遊戲分鐘、最多留幾次沒摘、育種要的水果數、每次摘果再得樹苗的機率 */
export const GROVE = { first: 2880, every: 1440, max: 3, fruit: 3, sapling: 0.1, seeds: 0.25 };
/** start：這一次開始生長的時間；out：等著摘的次數；young：還沒結過果 */
export interface Tree { k: FruitTree; start: number; out: number; young?: true }
export const TREE_IDS = Object.keys(TREES) as FruitTree[];
export const fruitOf = (k: FruitTree) => TREES[k].drops[0][0] as ItemId;
/** 這一次結果要多久；灑水器與肥料會加速 */
const span = (b: Building, young: boolean, rich: number) => (young ? GROVE.first : GROVE.every) * (b.wet ? WET : 1) * (rich > 0 ? RICH : 1);
export function growTree(b: Building, now: number): boolean {
  const t = b.tree; if (!t) return false;
  const was = t.out;
  while (t.out < GROVE.max) {
    const end = t.start + span(b, !!t.young, b.rich ?? 0);
    if (end > now) break;
    t.start = end; t.out++; delete t.young;
    if (b.rich && !--b.rich) delete b.rich;
  }
  if (t.out >= GROVE.max) t.start = now;
  return t.out !== was;
}
/** 這一次的進度與還要幾分鐘 */
export function treeLeft(b: Building, now: number): { f: number; min: number } {
  const t = b.tree!, len = span(b, !!t.young, b.rich ?? 0);
  return { f: Math.max(0, Math.min(1, (now - t.start) / len)), min: Math.max(0, t.start + len - now) };
}
export function plantTree(s: SaveData, b: Building, k: FruitTree): string | null {
  if (b.t !== 'grove' || !TREE_IDS.includes(k)) return '不能種在這裡';
  if (b.tree) return '這裡已經有樹了';
  if (!pay(s, { sapling: 1, [fruitOf(k)]: GROVE.fruit })) return '需要樹苗與想種的水果';
  b.tree = { k, start: Math.round(s.time), out: 0, young: true };
  return null;
}
export function pickTree(s: SaveData, b: Building, roll = Math.random): { id: ItemId; n: number; seeds: number; sapling: number } | string {
  growTree(b, s.time);
  const t = b.tree; if (!t?.out) return '還沒有成熟的果實';
  const [id, lo, hi] = TREES[t.k].drops[0]; let n = 0, seeds = 0, sapling = 0;
  while (t.out) {
    const k = irand(roll, lo, hi) + (b.bees ? 1 : 0), inv = structuredClone(s.inv);
    if (giveItem(s, id, k)) { s.inv = inv; break; }
    t.out--; n += k;
    if (roll() < GROVE.seeds) seeds++;
    if (roll() < GROVE.sapling) sapling++;
  }
  if (!n) return '背包已滿';
  const put = (x: ItemId, k: number) => (k ? k - putStores(s, x, giveItem(s, x, k)) : 0);
  s.stats.crafted[id] = (s.stats.crafted[id] ?? 0) + n;
  return { id: id as ItemId, n, seeds: put('seeds', seeds), sapling: put('sapling', sapling) };
}
/** 移走果樹，退回樹苗 */
export function digTree(s: SaveData, b: Building): string | null {
  if (!b.tree) return '這裡沒有樹';
  if (b.tree.out) return '先把成熟的果實摘下來';
  if (giveItem(s, 'sapling', 1)) return '背包已滿';
  delete b.tree; return null;
}

// ---------- 肥料、灑水器與蜂箱 ----------
/** 灑水器與蜂箱的照顧範圍（格） */
export const CARE_RANGE = 3;
export const RICH_PER = 3;
export function fertilize(s: SaveData, b: Building): string | null {
  if (b.t !== 'garden' && !b.tree) return '這裡不需要施肥';
  if ((b.rich ?? 0) + RICH_PER > RICH_MAX) return '已經夠肥沃了';
  if (!pay(s, { compost: 1 })) return '需要肥料 ×1';
  b.rich = (b.rich ?? 0) + RICH_PER; return null;
}
const near = (a: Building, b: Building) => Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) <= CARE_RANGE;
export const HIVE = { min: 720, cap: 12, most: 3 };
/** 蜂箱附近正在生長的作物與果樹 */
export const flowers = (s: SaveData, h: Building) => s.builds.filter((b) => (b.t === 'garden' ? !!b.job : !!b.tree) && near(b, h)).length;
/** 蜜蜂每一輪能採到的蜂蜜 */
export const honeyRate = (s: SaveData, h: Building) => Math.min(HIVE.most, flowers(s, h));
export function takeHoney(s: SaveData, b: Building): number | string {
  if (b.t !== 'hive' || !b.full) return '還沒有蜂蜜';
  const n = b.full - giveItem(s, 'honey', b.full);
  b.full -= n; if (n) s.stats.crafted.honey = (s.stats.crafted.honey ?? 0) + n;
  return n || '背包已滿';
}
/** 更新灑水器與蜂箱的照顧範圍，並結算果樹與蜂蜜；回傳需要重畫的建築 */
export function runYard(s: SaveData): Building[] {
  const water = s.builds.filter((b) => b.t === 'sprinkler'), hives = s.builds.filter((b) => b.t === 'hive'), glass = s.builds.filter((b) => b.t === 'greenhouse' && b.heat), out: Building[] = [];
  for (const b of s.builds) {
    if (b.t !== 'garden' && b.t !== 'grove') continue;
    if (water.some((w) => near(w, b))) b.wet = true; else delete b.wet;
    if (hives.some((h) => near(h, b))) b.bees = true; else delete b.bees;
    if (b.t === 'garden') { const h = Math.max(0, ...glass.filter((x) => near(x, b)).map((x) => x.heat!)); if (h) b.warm = h; else delete b.warm; }
    if (growTree(b, s.time)) out.push(b);
  }
  for (const h of hives) {
    h.last ??= Math.round(s.time);
    const n = honeyRate(s, h), k = Math.floor((s.time - h.last) / HIVE.min);
    if (!n || (h.full ?? 0) >= HIVE.cap) { h.last = Math.round(s.time); continue; }
    if (k > 0) { h.full = Math.min(HIVE.cap, (h.full ?? 0) + n * k); h.last += k * HIVE.min; out.push(h); }
  }
  return out;
}

// ---------- 釀酒桶 ----------
export const BREW = { fruit: 10, bottles: 5, juice: 240, cellar: 1.5 };
/** 酒的等級：需要的陳放分鐘 */
export const WINES: [ItemId, number][] = [['wine1', 1440], ['wine2', 4320], ['wine3', 10080]];
export const MASH: ItemId[] = [...TREE_IDS.map(fruitOf), 'strawberry', 'berries'];
export interface Brew { k: 'juice' | 'wine'; at: number; n: number }
/** 已陳放的分鐘；放在地下室比較快 */
export const brewAge = (s: SaveData, b: Building) => Math.max(0, s.time - b.brew!.at) * (below(b.x) ? BREW.cellar : 1);
/** 現在取出會得到什麼；還沒好為 null */
export function brewNow(s: SaveData, b: Building): ItemId | null {
  const age = brewAge(s, b);
  return b.brew!.k === 'juice' ? (age >= BREW.juice ? 'juice' : null) : WINES.filter(([, m]) => age >= m).at(-1)?.[0] ?? null;
}
/** 距離下一個階段的分鐘；已經最好時為 0 */
export function brewLeft(s: SaveData, b: Building): number {
  const age = brewAge(s, b), next = b.brew!.k === 'juice' ? BREW.juice : WINES.find(([, m]) => m > age)?.[1] ?? 0;
  return Math.max(0, next - age) / (below(b.x) ? BREW.cellar : 1);
}
export function startBrew(s: SaveData, b: Building, k: Brew['k'], fruit: ItemId): string | null {
  if (b.t !== 'cask' || !MASH.includes(fruit)) return '不能釀這個';
  if (b.brew) return '桶子裡還有東西';
  if (stock(s, fruit) < BREW.fruit) return '水果不夠';
  if (!pay(s, { [fruit]: BREW.fruit, empty_bottle: BREW.bottles })) return '空瓶不夠';
  b.brew = { k, at: Math.round(s.time), n: BREW.bottles };
  return null;
}
export function takeBrew(s: SaveData, b: Building): { id: ItemId; n: number } | string {
  const w = b.brew; if (!w) return '桶子是空的';
  const id = brewNow(s, b); if (!id) return '還沒釀好';
  const n = w.n - giveItem(s, id, w.n);
  if (!n) return '背包已滿';
  s.stats.crafted[id] = (s.stats.crafted[id] ?? 0) + n;
  if (!(w.n -= n)) delete b.brew;
  return { id, n };
}
/** 酒館收購：每瓶的金幣與每天的瓶數 */
export const BAR: [ItemId, number][] = [['juice', 1], ['wine1', 2], ['wine2', 4], ['wine3', 8]];
export const BAR_MAX = 10;
export const barLeft = (s: SaveData) => BAR_MAX - usedToday(s, 'bar');
export function sellDrink(s: SaveData, id: string): string | null {
  const o = BAR.find(([x]) => x === id);
  if (!o) return '酒館不收這個';
  if (barLeft(s) <= 0) return '今天收夠了';
  if (!pay(s, { [id]: 1 })) return '身上沒有這個';
  if (giveItem(s, 'token', o[1])) { giveItem(s, id, 1); return '背包已滿'; }
  useToday(s, 'bar'); return null;
}

const whole = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi, flag = (x: unknown) => x === undefined || x === true;
export function validYard(x: { t: unknown }): boolean {
  const b = x as Partial<Building>;
  const t = b.tree as Tree | undefined, w = b.brew as Brew | undefined, field = b.t === 'garden' || b.t === 'grove';
  return flag(b.wet) && flag(b.bees) && ((!b.wet && !b.bees && b.rich === undefined) || field) && (b.rich === undefined || whole(b.rich, 1, RICH_MAX))
    && (t === undefined || (b.t === 'grove' && typeof t === 'object' && t !== null && TREE_IDS.includes(t.k) && Number.isFinite(t.start) && t.start >= 0 && whole(t.out, 0, GROVE.max) && flag(t.young)))
    && (w === undefined || (b.t === 'cask' && typeof w === 'object' && w !== null && (w.k === 'juice' || w.k === 'wine') && Number.isFinite(w.at) && w.at >= 0 && whole(w.n, 1, BREW.bottles)));
}

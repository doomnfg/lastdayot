import type { Slot } from './inventory.ts';
import { count, removeItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { Stable } from './mount.ts';
import { clearPut, isFull, putIn, putOf } from './put.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { pay, stock } from './stock.ts';

/** 載具：在避難所的車庫一個部位一個部位組裝，開車要耗汽油 */
export type CarKind = 'moto' | 'buggy';
export type CarPart = 'frame' | 'engine' | 'wheels';
export type Kit = 'tank' | 'armor' | 'ram';
export interface CarDef { name: string; icon: string; lv: number; speed: number; dmg: number; seat: number; trait: string; /** 後車廂格數 */ slots: number; /** 一單位汽油能跑幾公尺 */ per: number; /** 撞擊的範圍與威力倍率 */ hit: { r: number; mul: number }; parts: Record<CarPart, Cost> }
export const CARS: Record<CarKind, CarDef> = {
  moto: { name: '機車', icon: '🏍️', lv: 10, speed: 3, dmg: 0, seat: 0.5, trait: '最快、最省油', slots: 10, per: 30, hit: { r: 1.25, mul: 0.7 },
    parts: { frame: { iron_bar: 14, scrap: 12, nails: 12 }, engine: { parts: 10, copper_bar: 8 }, wheels: { leather: 8, tape: 6 } } },
  buggy: { name: '改裝車', icon: '🚙', lv: 16, speed: 2.7, dmg: 0, seat: 0.42, trait: '後車廂大、撞擊更重', slots: 30, per: 20, hit: { r: 1.75, mul: 1 },
    parts: { frame: { iron_bar: 28, titan_bar: 6, scrap: 24 }, engine: { parts: 20, copper_bar: 14, energy_cell: 4 }, wheels: { leather: 16, tape: 12 } } },
};
export const CAR_IDS = Object.keys(CARS) as CarKind[];
export const isCar = (x: unknown): x is CarKind => typeof x === 'string' && Object.hasOwn(CARS, x);
export const CAR_PARTS: Record<CarPart, { name: string; icon: string }> = { frame: { name: '車架', icon: '🔩' }, engine: { name: '引擎', icon: '⚙️' }, wheels: { name: '輪胎', icon: '🛞' } };
export const PART_LIST = Object.keys(CAR_PARTS) as CarPart[];
export const KITS: Record<Kit, { name: string; icon: string; text: string; cost: Cost }> = {
  tank: { name: '大油箱', icon: '⛽', text: '油箱容量 +50%', cost: { boss_wing: 2, iron_bar: 10, copper_bar: 4 } },
  armor: { name: '裝甲板', icon: '🛡️', text: '開車時受到的傷害 −25%，重擊也不會被打落', cost: { boss_blade: 2, iron_bar: 16, scrap: 12 } },
  ram: { name: '撞角', icon: '🐏', text: '撞擊傷害變成約 2.5 倍', cost: { boss_horn: 2, iron_bar: 14, nails: 10 } },
};
export const KIT_IDS = Object.keys(KITS) as Kit[];
/** 一桶汽油的份量、油箱大小、裝甲減傷，以及同一個敵人再被撞到的間隔秒數 */
export const FUEL = { can: 25, tank: 100, big: 150, guard: 0.25, gap: 0.9 };
export interface CarState { /** 汽油，單位見 FUEL */ gas: number; kit: Kit[]; trunk: Slot[] }

export const carOf = (s: SaveData, k: CarKind): CarState | undefined => s.stable?.cars?.[k];
export const hasKit = (s: SaveData, k: CarKind, kit: Kit) => !!carOf(s, k)?.kit.includes(kit);
export const tankOf = (s: SaveData, k: CarKind) => (hasKit(s, k, 'tank') ? FUEL.big : FUEL.tank);
export const garageOf = (s: SaveData) => s.builds.find((b) => b.t === 'garage');
/** 正在開的車 */
export const driving = (s: SaveData): CarKind | null => (s.stable?.on && isCar(s.stable.sel) ? s.stable.sel : null);
/** 撞擊傷害 */
export const ramDmg = (s: SaveData, k: CarKind) => Math.round((hasKit(s, k, 'ram') ? 30 + s.player.level * 4 : 12 + s.player.level * 1.6) * CARS[k].hit.mul);

export const carKey = (k: CarKind, p: CarPart) => `car:${k}-${p}`;
export const partIn = (s: SaveData, k: CarKind, p: CarPart, id: string) => (carOf(s, k) ? (CARS[k].parts[p] as Record<string, number>)[id] ?? 0 : putOf(s, carKey(k, p))[id] ?? 0);
export const partDone = (s: SaveData, k: CarKind, p: CarPart) => !!carOf(s, k) || isFull(s, carKey(k, p), CARS[k].parts[p]);
/** 放材料進一個部位；三個部位都滿了就組好一台車 */
export function buildCar(s: SaveData, k: CarKind, p: CarPart, only?: string): { n: number; done: boolean } | string {
  if (!isCar(k) || !Object.hasOwn(CAR_PARTS, p)) return '沒有這個部位';
  if (!garageOf(s)) return '需要先蓋車庫';
  if (carOf(s, k)) return '已經組裝好了';
  if (s.player.level < CARS[k].lv) return `需要等級 ${CARS[k].lv}`;
  const n = putIn(s, carKey(k, p), CARS[k].parts[p], only);
  if (!n) return '手邊沒有還缺的材料';
  const done = PART_LIST.every((x) => partDone(s, k, x));
  if (done) {
    PART_LIST.forEach((x) => clearPut(s, carKey(k, x)));
    const st: Stable = (s.stable ??= { have: [] });
    (st.cars ??= {})[k] = { gas: FUEL.can, kit: [], trunk: Array.from({ length: CARS[k].slots }, () => null) }; st.sel = k; delete st.on;
  }
  return { n, done };
}
export function addKit(s: SaveData, k: CarKind, kit: Kit): string | null {
  const c = carOf(s, k);
  if (!c || !Object.hasOwn(KITS, kit)) return '還沒有這台車';
  if (c.kit.includes(kit)) return '已經裝上了';
  if (!pay(s, KITS[kit].cost)) return '材料不足';
  c.kit.push(kit); return null;
}
/** 加油：不浪費，裝得下整桶才倒；一次加到滿 */
export function refuel(s: SaveData, k: CarKind): { n: number } | string {
  const c = carOf(s, k); if (!c) return '還沒有這台車';
  const room = Math.floor((tankOf(s, k) - c.gas) / FUEL.can), n = Math.min(room, stock(s, 'gasoline'));
  if (room < 1) return '油箱幾乎是滿的';
  if (n < 1 || !pay(s, { gasoline: n })) return '沒有汽油。加油站與廢棄車輛找得到，熔爐也能用玉米煉製';
  c.gas += n * FUEL.can; return { n };
}
/** 開了 m 公尺；油用完時自動用背包裡的一桶，都沒有就回傳 false */
export function burnGas(s: SaveData, k: CarKind, m: number): boolean | 'can' {
  const c = carOf(s, k)!; c.gas = Math.max(0, c.gas - m / CARS[k].per);
  if (c.gas > 0) return true;
  if (count(s.inv, 'gasoline') < 1) return false;
  removeItem(s.inv, 'gasoline' as ItemId, 1); c.gas = FUEL.can; return 'can';
}
export function validCars(x: unknown, trunk: (v: unknown, n: number) => boolean): boolean {
  if (x === undefined) return true;
  if (typeof x !== 'object' || x === null || Array.isArray(x)) return false;
  return Object.entries(x as Record<string, CarState>).every(([k, c]) => isCar(k) && typeof c === 'object' && c !== null && typeof c.gas === 'number' && c.gas >= 0 && c.gas <= FUEL.big
    && Array.isArray(c.kit) && new Set(c.kit).size === c.kit.length && c.kit.every((q) => Object.hasOwn(KITS, q)) && Array.isArray(c.trunk) && c.trunk.length === CARS[k].slots && trunk(c.trunk, CARS[k].slots));
}

import type { Worker } from './crew.ts';
import { addStack, bagMul, newStack } from './inventory.ts';
import type { Slot, Stack } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { pay, stores } from './stock.ts';
import { kinOf } from './beast.ts';
import { gunZone } from './guns.ts';
import { rollLoot, rng } from './worldgen.ts';
import { ZONES } from './zones.ts';
import type { BoxType, ZoneId } from './zones.ts';

/** 派遣：倖存者離家搜刮，幾小時後帶物資回來，也可能受傷 */
export interface TripDef { z: ZoneId; hours: number; /** 受傷機率 */ risk: number; boxes: BoxType[]; /** 一定會帶回的材料：[物品, 最少, 最多] */ sure: [ItemId, number, number][]; note: string }
export const TRIPS: TripDef[] = [
  { z: 'forest', hours: 3, risk: 0.05, boxes: [], sure: [['wood', 14, 22], ['fiber', 8, 14], ['berries', 4, 8], ['raw_meat', 1, 3]], note: '原木、纖維與食物' },
  { z: 'quarry', hours: 4, risk: 0.1, boxes: [], sure: [['stone', 14, 22], ['iron_ore', 8, 14], ['charcoal', 3, 6]], note: '石塊、鐵礦石與木炭' },
  { z: 'gas', hours: 6, risk: 0.15, boxes: ['crate', 'cabinet', 'car'], sure: [['scrap', 4, 8]], note: '廢鐵、零件與日用品' },
  { z: 'hospital', hours: 8, risk: 0.2, boxes: ['medcab', 'medcab', 'sickbed'], sure: [['bandage', 2, 4]], note: '繃帶、藥品與急救包' },
  { z: 'harbor', hours: 10, risk: 0.22, boxes: ['icebox', 'icebox', 'crate'], sure: [['mackerel', 3, 6]], note: '海魚、魚餌與代幣' },
  { z: 'base', hours: 12, risk: 0.3, boxes: ['military', 'military', 'armory'], sure: [['parts', 2, 4]], note: '彈藥、零件與武器' },
  { z: 'funpark', hours: 12, risk: 0.28, boxes: ['prizebox', 'crate'], sure: [['cloth', 4, 8]], note: '代幣與獎品' },
  { z: 'mine', hours: 8, risk: 0.18, boxes: ['minecart'], sure: [['iron_ore', 8, 14], ['copper_ore', 8, 14]], note: '鐵礦石、銅礦石，偶爾有銀礦石' },
];
/** 出發要消耗的飽足；每小時 */
export const TRIP_FOOD = 3;
/** 受傷後要休養的遊戲分鐘；用一個急救包可以立刻治好 */
export const REST_MIN = 1440;
export const tripFood = (t: TripDef) => t.hours * TRIP_FOOD;
/** 守衛專長的人受傷機率減半 */
export const riskOf = (w: Worker, t: TripDef) => t.risk * (w.sp === 'guard' ? 0.5 : 1);
export const away = (w: Worker) => !!w.trip;
export const injured = (s: SaveData, w: Worker) => (w.hurt ?? 0) > s.time;
/** 玩家去過才派得出去 */
export const known = (s: SaveData, t: TripDef) => (s.stats.visited[t.z] ?? 0) > 0;
export function tripLock(s: SaveData, w: Worker, i: number): string | null {
  const t = TRIPS[i];
  if (!t) return '沒有這個地點';
  if (w.trip) return '已經出門了';
  if (w.bring?.length) return '先收下上次帶回的物資';
  if (injured(s, w)) return '受傷了，正在休養';
  if (!known(s, t)) return `你要先去過${placeOf(t)}`;
  if (w.food < tripFood(t) + 5) return `飽足不夠，需要 ${tripFood(t) + 5}`;
  return null;
}
export const placeOf = (t: TripDef) => ZONES[t.z].name.replace(' 1F', '');
/** 結果在出發時就由 seed 決定，重新載入不會改變 */
export function dispatch(s: SaveData, w: Worker, i: number, seed = Math.floor(Math.random() * 2 ** 31)): string | null {
  const err = tripLock(s, w, i);
  if (err) return err;
  const t = TRIPS[i];
  delete w.out; w.food -= tripFood(t);
  w.trip = { i, to: Math.round(s.time) + t.hours * 60, seed };
  return null;
}
/** 回到避難所：結算物資與受傷 */
export function finishTrip(s: SaveData, w: Worker) {
  const { i, to, seed } = w.trip!, t = TRIPS[i], R = rng(seed), hurt = R() < riskOf(w, t), out: Slot[] = Array(40).fill(null);
  const kin = kinOf(w), more = w.sp === 'gather' || kin === 'wolf' ? 1.5 : 1;
  for (const [id, lo, hi] of t.sure) addStack(out, newStack(id, Math.round((lo + Math.floor(R() * (hi - lo + 1))) * more)));
  addStack(out, newStack('token', 2 + Math.floor(R() * t.hours) + (kin === 'cat' ? 8 + Math.floor(R() * 9) : 0)));
  for (const b of w.sp === 'gather' && t.boxes.length ? [...t.boxes, t.boxes[0]] : t.boxes) for (const st of rollLoot(b, Math.floor(R() * 2 ** 31), true, undefined, gunZone(t.z))) if (st) addStack(out, st);
  let got = out.filter((x): x is Stack => !!x);
  // 受傷時只來得及帶回一半
  if (hurt) { got = got.filter((_, k) => k % 2 === 0); w.hurt = to + REST_MIN; }
  w.bring = got; w.last = to; delete w.trip;
  s.codex.tally.trip = (s.codex.tally.trip ?? 0) + 1;
}
/** 收下帶回的物資：先放儲物箱，再放背包；回傳放不下的格數 */
export function takeBring(s: SaveData, w: Worker): number {
  const left: Stack[] = [];
  for (const st of w.bring ?? []) {
    let x: Stack = { ...st };
    for (const b of [...stores(s), { slots: s.inv, mul: bagMul(s) }]) { const n = addStack(b.slots, x, b.mul); x = { ...x, n }; if (!n) break; }
    if (x.n) left.push(x);
  }
  if (left.length) w.bring = left; else delete w.bring;
  return left.length;
}
export function healWorker(s: SaveData, w: Worker): string | null {
  if (!injured(s, w)) return '不需要治療';
  if (!pay(s, { medkit: 1 })) return '需要急救包 ×1';
  delete w.hurt; return null;
}
/** 最近要回來的人 */
export const nextBack = (s: SaveData) => s.crew.filter((w) => w.trip).sort((a, b) => a.trip!.to - b.trip!.to)[0];
export const validTrip = (w: Record<string, unknown>, slot: (x: unknown) => boolean) => {
  const n = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0, t = w.trip as Worker['trip'];
  return (w.hurt === undefined || n(w.hurt)) && (w.bring === undefined || Array.isArray(w.bring) && w.bring.length <= 40 && w.bring.every((x) => !!x && slot(x)))
    && (t === undefined || typeof t === 'object' && t !== null && Number.isInteger(t.i) && !!TRIPS[t.i] && n(t.to) && n(t.seed));
};

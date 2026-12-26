import type { BuildType } from './recipes.ts';
import { isNight } from './rules.ts';
import type { Building, SaveData } from './save.ts';
import { stock } from './stock.ts';
import { pay } from './stock.ts';

/** 避難所的電力：每台發電機供應固定電量，全避難所共用 */
export const POWER = { supply: 6, tank: 48 * 60 };
/** 各設施的用電 */
export const DRAW: Partial<Record<BuildType, number>> = { spotlight: 2, fence: 1, siren: 1, greenhouse: 2 };
/** 燃料與能發電的遊戲分鐘 */
export const FUEL: Record<string, number> = { charcoal: 60, wood: 15, energy_cell: 120 };
export const LIGHT = { r: 9, range: 1.3 };
export const FENCE = { dmg: 20, stun: 0.6, odds: 0.35 };
export const SIREN = { r: 24, warn: 60 };
/** 溫室：每通電 1 分鐘存 gain 分鐘的熱，最多存 max 分鐘；離家時也繼續放熱 */
export const HEAT = { gain: 6, max: 36 * 60 };
/** 通電時蓄熱；heat 為保溫到什麼時候 */
export function warmUp(s: SaveData, b: Building, min: number) { b.heat = Math.min(s.time + HEAT.max, Math.max(b.heat ?? 0, s.time) + min * HEAT.gain); }
export const heatLeft = (s: SaveData, b: Building) => Math.max(0, (b.heat ?? 0) - s.time);
export const isPower = (t?: string) => t === 'generator' || (!!t && Object.hasOwn(DRAW, t));

/** 夜間與屍潮時自動運轉；day 為全天運轉 */
export const running = (s: SaveData, b: Building) => b.t === 'generator' && (b.fuel ?? 0) > 0 && (!!b.day || isNight(s.time) || s.horde.wave > 0);
export const supply = (s: SaveData) => s.builds.filter((b) => running(s, b)).length * POWER.supply;
export const demand = (s: SaveData) => s.builds.reduce((a, b) => a + (DRAW[b.t] ?? 0), 0);
/** 有電的設施；電不夠時先蓋的優先 */
export function powered(s: SaveData): Set<number> {
  let left = supply(s);
  const on = new Set<number>();
  if (left) for (const b of s.builds) { const n = DRAW[b.t]; if (n && n <= left) { left -= n; on.add(b.id); } }
  return on;
}
/** 消耗燃料；回傳剛燒完的發電機數 */
export function burn(s: SaveData, min: number): number {
  if (!demand(s)) return 0;
  let out = 0;
  for (const b of s.builds) if (running(s, b)) { b.fuel = Math.max(0, b.fuel! - min); if (!b.fuel) out++; }
  return out;
}
/** 加燃料；回傳放入的數量或原因 */
export function refuel(s: SaveData, b: Building, id: string, max = Infinity): number | string {
  const per = FUEL[id];
  if (b.t !== 'generator' || !per) return '不能當燃料';
  const n = Math.min(max, stock(s, id), Math.floor((POWER.tank - (b.fuel ?? 0)) / per));
  if (n <= 0) return stock(s, id) ? '油箱已滿' : '手邊沒有這種燃料';
  if (!pay(s, { [id]: n })) return '手邊沒有這種燃料';
  b.fuel = (b.fuel ?? 0) + n * per;
  return n;
}
export const validPower = (b: { t: unknown; fuel?: unknown; day?: unknown }) =>
  (b.fuel === undefined || (b.t === 'generator' && typeof b.fuel === 'number' && Number.isFinite(b.fuel) && b.fuel >= 0 && b.fuel <= POWER.tank)) && (b.day === undefined || (b.t === 'generator' && typeof b.day === 'boolean'));

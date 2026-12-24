import { giveItem } from './inventory.ts';
import { jobMax } from './rules.ts';
import { recipeById } from './recipes.ts';
import type { Cost } from './recipes.ts';
import type { Building, SaveData, ZoneState } from './save.ts';
import { pay } from './stock.ts';
import { outdoor } from './weather.ts';
import { ZONES } from './zones.ts';
import type { ZoneId } from './zones.ts';

/** 野外營火：每張野外地圖一座，記在該區域的狀態裡，區域重生時一起消失；異世界記在房間裡，傳送門關閉時消失。烹煮沿用避難所營火的配方與排程 */
export const CAMP_COST: Cost = { wood: 3, stone: 3 };
/** 收起時退回的材料 */
export const CAMP_BACK: Cost = { wood: 1, stone: 2 };
/** 戶外的探索地圖與異世界可以生火 */
export const canCamp = (z: ZoneId) => z === 'realm' || (z !== 'home' && ZONES[z].danger > 0 && outdoor(z));
/** 記著營火的狀態：異世界是目前的房間，其他是整張地圖 */
const areaOf = (s: SaveData): ZoneState | undefined => { const { zone } = s.player, now = s.realm?.now; return !canCamp(zone) ? undefined : zone === 'realm' ? now?.floors[now.d] : s.zones[zone]; };
/** 目前地圖上的營火 */
export const campOf = (s: SaveData): Building | undefined => areaOf(s)?.camp;
/** 異世界一次只能有一座：營火在別的房間時回傳房間編號 */
export function campRoom(s: SaveData): number | undefined {
  const now = s.player.zone === 'realm' ? s.realm?.now : undefined, k = now && Object.keys(now.floors).find((d) => now.floors[d].camp);
  return k === undefined || Number(k) === now!.d ? undefined : Number(k);
}
/** 在世界座標 x、z 架起營火；座標換算成建築用的格子座標，繪製與互動就能共用 */
export function pitchCamp(s: SaveData, x: number, z: number): Building | string {
  const st = areaOf(s), room = campRoom(s);
  if (!st) return '這裡不能生火';
  if (room) return `你的營火在第 ${room} 個房間，一次只能有一座`;
  if (st.camp) return '這張地圖已經有你的營火了，位置標在小地圖上';
  if (!pay(s, CAMP_COST)) return `材料不足：需要原木 ×${CAMP_COST.wood}、石塊 ×${CAMP_COST.stone}`;
  return st.camp = { id: s.nextId++, t: 'campfire', x: (x - 1) / 2, z: (z - 1) / 2, dir: 0, tier: 0, hp: 80 };
}
/** 收起營火，退回部分材料；還有東西在煮時不能收 */
export function strikeCamp(s: SaveData): string | null {
  const b = campOf(s);
  if (!b) return '這裡沒有營火';
  if (b.job) return '還有食物在火上，先取出來';
  const inv = structuredClone(s.inv);
  for (const [id, n] of Object.entries(CAMP_BACK)) if (giveItem(s, id, n)) { s.inv = inv; return '背包已滿'; }
  delete areaOf(s)!.camp;
  return null;
}
const int = (x: unknown, hi: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= hi;
export function validCamp(zone: string, x: unknown): boolean {
  if (x === undefined) return true;
  const b = x as Building, half = ZONES[zone as ZoneId].half, on = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v * 2 + 1) <= half;
  if (typeof x !== 'object' || x === null || !canCamp(zone as ZoneId) || b.t !== 'campfire' || !int(b.id, Number.MAX_SAFE_INTEGER) || !on(b.x) || !on(b.z) || b.dir !== 0 || b.tier !== 0 || b.hp !== 80 || b.box !== undefined) return false;
  const j = b.job;
  return j === undefined || (typeof j === 'object' && j !== null && recipeById.get(j.r)?.at === 'campfire' && int(j.left, 30) && int(j.out, 30) && j.left + j.out <= jobMax('campfire') && Number.isFinite(j.start) && j.start >= 0);
}

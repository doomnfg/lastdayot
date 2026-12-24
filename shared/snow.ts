import { count, giveItem, removeItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import { questDay } from './quests.ts';
import type { SaveData } from './save.ts';
import { snapshot } from './stock.ts';
import type { EnemyType } from './zones.ts';

/** 雪嶺營地：中央的暖爐要一直添燃料，營地靠捐獻升級 */
export interface Snow { /** 暖爐燒到什麼時候 */ until: number; /** 捐獻積分 */ pts: number; /** 已領到第幾級的獎勵 */ got: number; /** 供暖任務：日期與當天添加的分鐘數 */ day?: number; fed?: number; /** 已領今天的供暖獎勵、營地補給 */ paid?: number; aid?: number }
export const snowOf = (s: SaveData): Snow => (s.snow ??= { until: 0, pts: 0, got: 0 });
/** 每個燃料能燒的分鐘數；最多存 3 天 */
export const FUEL: Partial<Record<ItemId, number>> = { wood: 10, charcoal: 45 };
export const HEAT_MAX = 3 * 1440;
/** 暖爐的取暖範圍（公尺） */
export const HEAT_R = 13;
export const heatLeft = (s: SaveData) => Math.max(0, (s.snow?.until ?? 0) - s.time);
export const heated = (s: SaveData) => heatLeft(s) > 0;
/** 供暖任務：每天要添加的份量與獎勵 */
export const DUTY = { min: 480, token: 10, frost: 2, pts: 40 };
const today = (s: SaveData) => questDay(s.time);
export const dutyFed = (s: SaveData) => (s.snow?.day === today(s) ? s.snow.fed ?? 0 : 0);
export const dutyPaid = (s: SaveData) => s.snow?.paid === today(s);
/** 只用身上帶來的燃料；回傳實際用掉的數量 */
export function addFuel(s: SaveData, id: string, n: number): number | string {
  const each = FUEL[id as ItemId], w = snowOf(s);
  if (!each) return '這個不能當燃料';
  const have = count(s.inv, id), use = Math.min(n, have, Math.floor((HEAT_MAX - heatLeft(s)) / each));
  if (!have) return '身上沒有這種燃料';
  if (use < 1) return '暖爐已經塞滿了';
  if (!removeItem(s.inv, id, use)) return '身上沒有這種燃料';
  if (w.day !== today(s)) { w.day = today(s); w.fed = 0; }
  w.fed = (w.fed ?? 0) + use * each; w.until = Math.max(s.time, w.until) + use * each;
  return use;
}
export function claimDuty(s: SaveData): string | null {
  if (dutyPaid(s)) return '今天已經領過了';
  if (dutyFed(s) < DUTY.min) return '今天添加的燃料還不夠';
  const undo = snapshot(s);
  if (giveItem(s, 'token', DUTY.token) || giveItem(s, 'frost_core', DUTY.frost)) { undo(); return '背包已滿'; }
  const w = snowOf(s); w.paid = today(s); w.pts += DUTY.pts;
  return null;
}

/** 可以捐的物資與積分 */
export const GIFTS: [ItemId, number][] = [['wood', 1], ['cloth', 2], ['charcoal', 3], ['leather', 5], ['iron_bar', 6], ['canned', 6], ['bandage', 5], ['medkit', 18], ['stew', 12], ['frost_core', 15]];
export function donate(s: SaveData, id: string, n: number): number | string {
  const pts = GIFTS.find((x) => x[0] === id)?.[1], use = Math.min(n, count(s.inv, id));
  if (!pts) return '營地不收這個';
  if (use < 1 || !removeItem(s.inv, id, use)) return '身上沒有這種物資';
  snowOf(s).pts += use * pts;
  return use * pts;
}
export interface CampLv { need: number; name: string; perk: string; items: [ItemId, number][] }
export const CAMP: CampLv[] = [
  { need: 0, name: '破帳篷', perk: '', items: [] },
  { need: 150, name: '炊事帳', perk: '暖爐燒著時，每天可領一份營地補給', items: [['fur_cap', 1], ['stew', 3], ['token', 20]] },
  { need: 450, name: '禦寒訓練', perk: '在任何地方，體溫下降速度 −30%', items: [['wool_coat', 1], ['frost_core', 6]] },
  { need: 1000, name: '獵隊', perk: '對冰凍怪物的傷害 +20%', items: [['skill_book', 1], ['frost_core', 10], ['token', 40]] },
  { need: 1900, name: '補給線', perk: '營地補給的份量加倍', items: [['blueprint', 5], ['frost_core', 15], ['medkit', 3]] },
  { need: 3200, name: '雪嶺要塞', perk: '暖爐燒著時，靠近營地的冰凍怪物會持續受傷', items: [['skill_book', 3], ['frost_core', 25], ['token', 100]] },
];
export const CAMP_TOP = CAMP.length - 1;
export const campLv = (s: SaveData) => { const p = s.snow?.pts ?? 0; let i = CAMP_TOP; while (CAMP[i].need > p) i--; return i; };
export const campPay = (s: SaveData) => campLv(s) > (s.snow?.got ?? 0);
/** 依序領取升級獎勵 */
export function claimCamp(s: SaveData): string | null {
  if (!campPay(s)) return '還沒有可以領的獎勵';
  const w = snowOf(s), undo = snapshot(s);
  for (const [id, n] of CAMP[w.got + 1].items) if (giveItem(s, id, n)) { undo(); return '背包已滿，請先空出幾格'; }
  w.got++;
  return null;
}
/** 每天一份營地補給 */
export const AID: [ItemId, number][] = [['stew', 2], ['bandage', 2], ['frost_core', 1]];
export const aidLock = (s: SaveData) => (campLv(s) < 1 ? '營地 1 級開放' : !heated(s) ? '暖爐熄了' : s.snow?.aid === today(s) ? '今天已領' : null);
export function claimAid(s: SaveData): string | null {
  const lock = aidLock(s); if (lock) return lock;
  const undo = snapshot(s), k = campLv(s) >= 4 ? 2 : 1;
  for (const [id, n] of AID) if (giveItem(s, id, n * k)) { undo(); return '背包已滿'; }
  snowOf(s).aid = today(s);
  return null;
}

/** 冰凍怪物：打中會讓人失溫 */
export const FROZEN: EnemyType[] = ['frostbit', 'icefang', 'snowbeast', 'frostling', 'cryo', 'golem'];
const CHILL: Partial<Record<EnemyType, number>> = { frostbit: 8, icefang: 6, snowbeast: 18, frostling: 5, cryo: 8, golem: 6 };
/** 保暖愈好，被打中時失去的體溫愈少 */
export const chillOf = (t: EnemyType, warm: number) => (CHILL[t] ?? 0) * (1 - 0.75 * Math.min(1, warm / 80));
export const huntBonus = (s: SaveData, t: EnemyType) => (campLv(s) >= 3 && FROZEN.includes(t) ? 0.2 : 0);
/** 體溫下降的倍率 */
export const coldMul = (s: SaveData) => (campLv(s) >= 2 ? 0.7 : 1);
export const validSnow = (x: unknown): x is Snow => {
  const v = x as Snow, ok = (n: unknown, hi = Infinity) => Number.isFinite(n) && (n as number) >= 0 && (n as number) <= hi;
  return typeof x === 'object' && x !== null && ok(v.until) && ok(v.pts) && Number.isInteger(v.got) && ok(v.got, CAMP_TOP) && [v.day, v.fed, v.paid, v.aid].every((n) => n === undefined || ok(n));
};
/** 營地範圍：怪物不會出生在裡面 */
export const CAMP_AREA = { x: 14, z0: 6, z1: 27 };
export const inCamp = (x: number, z: number) => Math.abs(x) < CAMP_AREA.x + 1 && z > CAMP_AREA.z0 - 1 && z < CAMP_AREA.z1 + 1;
export const HEATER = { x: 0, z: 17 };

import type { Building, SaveData } from './save.ts';
import { adopt } from './events.ts';
import type { PetKind } from './events.ts';
import { giveItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { Cost } from './recipes.ts';
import { canPay, pay } from './stock.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 偷蛋：守護者睡在巢邊，被吵醒或蛋被拿走就會一路追到地圖邊緣 */
export type EggId = 'egg_griffin' | 'egg_drake';
export interface Nest { zone: ZoneId; x: number; z: number; guard: EnemyType; egg: EggId; name: string; /** 建議等級 */ lv: number }
export const NESTS: Nest[] = [
  { zone: 'savanna', x: -30, z: -29, guard: 'roc', egg: 'egg_griffin', name: '巨鷹巢', lv: 12 },
  { zone: 'quarry', x: 27, z: -27, guard: 'wyrm', egg: 'egg_drake', name: '岩龍巢', lv: 16 },
];
export const NEST_R = 4.5;
export const NEST_GUARD = 'nestguard', EGG_KEY = 'nestegg';
export const nestIn = (z: ZoneId) => NESTS.find((n) => n.zone === z);
export const EGG = {
  /** 吵醒守護者的警覺值上限 */ alarm: 100, /** 抱著蛋的移動速度 */ slow: 0.86, /** 被守護者打中幾次蛋會破 */ cracks: 3,
  /** 守護者至少比玩家慢多少，留下逃跑的機會 */ pace: 0.95, /** 孵化需要的遊戲分鐘 */ hours: 24,
  /** 重複孵出同一種時改給的金幣 */ dup: 240,
};
export const EGGS: Record<EggId, { kind: PetKind; name: string }> = { egg_griffin: { kind: 'griffin', name: '獅鷲' }, egg_drake: { kind: 'drake', name: '幼龍' } };
export const EGG_IDS = Object.keys(EGGS) as EggId[];
export const isEgg = (x: unknown): x is EggId => typeof x === 'string' && Object.hasOwn(EGGS, x);
/** 每秒增加的警覺值：愈近、動作愈大愈容易吵醒 */
export const alarmRate = (dist: number, move: 'still' | 'sneak' | 'walk' | 'run') => {
  if (dist > 11) return -14;
  const near = 1 - dist / 11;
  return move === 'still' ? -12 : move === 'sneak' ? near * 9 : move === 'walk' ? 14 + near * 40 : 26 + near * 70;
};
/** 孵化箱的保溫材料 */
export const HATCH_COST: Cost = { charcoal: 6, cloth: 4 };
export interface Hatch { id: EggId; at: number }
export const hatchLeft = (s: SaveData, b: Building) => (b.egg ? Math.max(0, b.egg.at + EGG.hours * 60 - s.time) : 0);
/** 放蛋；回傳錯誤 */
export function layEgg(s: SaveData, b: Building, id: EggId): string | null {
  if (b.t !== 'incubator') return '這裡不能孵蛋';
  if (b.egg) return '孵化箱裡已經有一顆蛋';
  if (!canPay(s, { [id]: 1, ...HATCH_COST })) return canPay(s, { [id]: 1 }) ? '保溫材料不足' : '沒有這種蛋';
  pay(s, { [id]: 1, ...HATCH_COST });
  b.egg = { id, at: s.time };
  return null;
}
export const validHatch = (b: { t: unknown; egg?: unknown }): boolean => {
  const e = b.egg as Hatch | undefined;
  return e === undefined || (b.t === 'incubator' && typeof e === 'object' && e !== null && isEgg(e.id) && Number.isFinite(e.at) && e.at >= 0);
};
/** 孵化；回傳錯誤，或孵出的種類（已經有同一種時 dup 為真，改給金幣） */
export function hatchEgg(s: SaveData, b: Building): string | { kind: PetKind; dup: boolean } {
  if (!b.egg) return '孵化箱是空的';
  if (hatchLeft(s, b)) return '還沒孵化';
  const { kind } = EGGS[b.egg.id], dup = !adopt(s, kind);
  delete b.egg;
  if (dup) giveItem(s, 'token', EGG.dup);
  return { kind, dup };
}
export const eggOf = (k: PetKind): ItemId | null => EGG_IDS.find((id) => EGGS[id].kind === k) ?? null;

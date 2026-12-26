import { sagaPerk } from './saga.ts';
import { townTier } from './growth.ts';
import { giveItem, newStack } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { count1 } from './codex.ts';
import { irand, rng } from './worldgen.ts';
import type { ItemId } from './items.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { pay } from './stock.ts';
import type { Grade } from './td.ts';
import { gainRep, shopLv, STORY, usedToday, useToday, villageDay } from './village.ts';
import type { ShopId } from './village.ts';
import type { EnemyType } from './zones.ts';

/** 村莊防衛戰：每天一場，守住村公所直到所有波次結束 */
export type Win = Exclude<Grade, 'F'>;
export interface SiegeDef { name: string; lv: number; waves: number; rep: number; token: number; xp: number; items: [ItemId, number][]; /** 首次守住的額外獎勵 */ first: [ItemId, number] }
export const SIEGE: SiegeDef[] = [
  { name: '普通', lv: 5, waves: 4, rep: 25, token: 15, xp: 180, items: [['medkit', 1], ['ammo_9mm', 20]], first: ['skill_book', 1] },
  { name: '困難', lv: 9, waves: 5, rep: 40, token: 28, xp: 340, items: [['medkit', 2], ['parts', 4], ['ammo_9mm', 40]], first: ['skill_book', 1] },
  { name: '惡夢', lv: 14, waves: 6, rep: 60, token: 45, xp: 600, items: [['adrenaline', 1], ['parts', 7], ['ammo_rifle', 18]], first: ['skill_book', 2] },
];
/** 完成幾個村長任務後開放 */
export const SIEGE_AFTER = 2;
export const HOUSE_HP: Record<ShopId, number> = { chief: 500, store: 300, clinic: 300, smith: 300, tavern: 300 };
/** 每投資一級，房屋耐久 +25% */
export const houseHp = (s: SaveData, id: ShopId) => Math.round(HOUSE_HP[id] * (1 + shopLv(s, id) * 0.25));
export const archers = (s: SaveData) => ARCHERS + usedToday(s, 'siege:bow') + (shopLv(s, 'chief') >= 2 ? 1 : 0) + (sagaPerk(s, 'guards') ? 2 : 0) + townTier(s);
export const GATE_HP = 250, GATE_PLUS = 350, ARCHERS = 2;
/** 開戰前可加強的防禦，當天有效 */
export const PREP: Record<'gate' | 'bow', { name: string; max: number; cost: Cost }> = {
  gate: { name: '加固大門', max: 1, cost: { plank: 10, nails: 15 } },
  bow: { name: '加派弓手', max: 2, cost: { token: 8 } },
};
export const prepared = (s: SaveData, k: keyof typeof PREP) => usedToday(s, `siege:${k}`);
export function prepare(s: SaveData, k: keyof typeof PREP): string | null {
  if (usedToday(s, 'siege')) return '今天已經打過防衛戰了';
  if (prepared(s, k) >= PREP[k].max) return '已經準備好了';
  if (!pay(s, PREP[k].cost)) return '材料不足';
  useToday(s, `siege:${k}`);
  return null;
}

/** 每波的敵人與出場順序（wave 從 0 起算）；最後一波在困難以上會有巨屍 */
export function siegeWave(diff: number, wave: number): EnemyType[] {
  // 特殊喪屍取代同數量的遊蕩者
  const special: [EnemyType, number][] = [['screamer', wave >= 2 ? 1 : 0], ['breaker', diff && wave ? diff : 0], ['stalker', diff >= 2 && wave >= 2 ? 2 : 0]];
  const last = wave === SIEGE[diff].waves - 1;
  const n: [EnemyType, number][] = [...special, ['walker', 5 + diff + wave - special.reduce((a, x) => a + x[1], 0)], ['runner', wave + diff * 2], ['bloater', Math.floor((wave + diff) / 2)], ['brute', last ? diff : 0]];
  // 各類敵人平均穿插，巨屍壓軸
  return n.flatMap(([t, k]) => Array.from({ length: k }, (_, i) => ({ t, at: t === 'brute' ? 2 + i : (i + 0.5) / k }))).sort((a, b) => a.at - b.at).map((x) => x.t);
}
/** 這一波有多少比例會翻過東西兩側圍牆 */
export const climbers = (diff: number, wave: number) => (wave < 2 ? 0 : 0.2 + diff * 0.08);

/** left：所有房屋剩餘耐久比例 */
export const siegeGrade = (left: number): Win => (left >= 0.9 ? 'S' : left >= 0.7 ? 'A' : left >= 0.45 ? 'B' : 'C');
const MUL: Record<Win, number> = { S: 1.25, A: 1, B: 0.75, C: 0.5 };
const RANK: Win[] = ['C', 'B', 'A', 'S'];
/** 各難度最佳評分；沒有紀錄代表還沒守住過 */
export const siegeBest = (s: SaveData, diff: number): Win | undefined => RANK[(s.village.best?.[diff] ?? 0) - 1];

export function siegeLock(s: SaveData, diff: number): string | null {
  if (s.village.story < SIEGE_AFTER) return `先完成村長的「${STORY[SIEGE_AFTER - 1].name}」`;
  return diff && !siegeBest(s, diff - 1) ? `先守住「${SIEGE[diff - 1].name}」` : null;
}
/** 開戰；每天一次，開始就算用掉 */
export function startSiege(s: SaveData, diff: number): string | null {
  if (!SIEGE[diff]) return '沒有這個難度';
  const err = siegeLock(s, diff) ?? (usedToday(s, 'siege') ? '今天已經打過了，明天 6:00 後再來' : null);
  if (!err) useToday(s, 'siege');
  return err;
}
export interface SiegeReward { rep: number; xp: number; items: [ItemId, number][]; left: Slot[]; first: boolean; up?: string }
/** 守住後領獎；背包放不下的以 left 回傳 */
export function claimSiege(s: SaveData, diff: number, g: Win): SiegeReward {
  const d = SIEGE[diff], k = MUL[g], best = s.village.best ?? [0, 0, 0], first = !best[diff], n = (v: number) => Math.max(1, Math.round(v * k));
  const items: [ItemId, number][] = [['token', n(d.token)], ...d.items.map(([id, v]): [ItemId, number] => [id, n(v)]), ...(first ? [d.first] : [])], left: Slot[] = [];
  best[diff] = Math.max(best[diff], RANK.indexOf(g) + 1);
  s.village.best = best;
  for (const [id, v] of items) { const over = giveItem(s, id, v); if (over) left.push(newStack(id, over)); }
  return { rep: n(d.rep), xp: n(d.xp), items, left, first, up: gainRep(s, n(d.rep)) };
}

// ---------- 村莊遇襲 ----------
/** 村莊遇襲：不定期發生，限時趕到就能支援；不影響每天一場的防衛戰 */
export const RAID_WAVES = 3, RAID_LAST = 360;
const RAID_CHANCE = 0.34;
export const RAID: { rep: number; token: number; xp: number; items: [ItemId, number][] }[] = [
  { rep: 35, token: 12, xp: 130, items: [['medkit', 1], ['canned', 3]] },
  { rep: 50, token: 20, xp: 240, items: [['medkit', 1], ['ammo_9mm', 25], ['parts', 2]] },
  { rep: 70, token: 32, xp: 400, items: [['adrenaline', 1], ['ammo_9mm', 40], ['parts', 4]] },
];
/** 這一天遇襲的時刻（遊戲分鐘）；平安的日子沒有 */
export function raidAt(day: number): number | null {
  const R = rng(day * 9277 + 31);
  return R() < RAID_CHANCE ? (day - 1) * 1440 + irand(R, 9, 14) * 60 : null;
}
/** 進行中、尚未支援的襲擊；left 為剩餘的遊戲分鐘 */
export function raidNow(s: SaveData): { day: number; left: number; diff: number } | null {
  const day = villageDay(s), at = raidAt(day);
  if (s.village.story < SIEGE_AFTER || at === null || s.time < at || s.time >= at + RAID_LAST || usedToday(s, 'raid')) return null;
  return { day, left: Math.ceil(at + RAID_LAST - s.time), diff: s.player.level >= 16 ? 2 : s.player.level >= 11 ? 1 : 0 };
}
export function claimRaid(s: SaveData, diff: number, g: Win): SiegeReward {
  const d = RAID[diff], n = (v: number) => Math.max(1, Math.round(v * MUL[g])), left: Slot[] = [];
  const items: [ItemId, number][] = [['token', n(d.token)], ...d.items.map(([id, v]): [ItemId, number] => [id, n(v)])];
  for (const [id, v] of items) { const over = giveItem(s, id, v); if (over) left.push(newStack(id, over)); }
  count1(s, 'raid');
  return { rep: n(d.rep), xp: n(d.xp), items, left, first: false, up: gainRep(s, n(d.rep)) };
}

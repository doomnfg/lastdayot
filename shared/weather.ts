import type { Slot } from './inventory.ts';
import type { SaveData } from './save.ts';
import { ZONES } from './zones.ts';
import type { ZoneId } from './zones.ts';

/** 天氣與季節完全由遊戲時間決定，不必存檔，讀檔後也不會改變 */
const DAY = 1440;
/** 每季天數 */
export const SEASON_DAYS = 7;
/** 天氣每 6 小時變化一次 */
export const BLOCK = 360;
export type Weather = 'clear' | 'rain' | 'fog' | 'snow';
export interface Season { name: string; icon: string; /** 作物生長速度 */ grow: number; /** 水分消耗 */ thirst: number; /** 採集雙倍機率 */ harvest: number; cold: boolean; odds: Record<Weather, number>; text: string }
export const SEASONS: Season[] = [
  { name: '春', icon: '🌸', grow: 1, thirst: 1, harvest: 0.1, cold: false, odds: { clear: 50, rain: 35, fog: 15, snow: 0 }, text: '多雨，採集時多 10% 機率獲得雙倍資源' },
  { name: '夏', icon: '☀️', grow: 1.3, thirst: 1.2, harvest: 0, cold: false, odds: { clear: 75, rain: 20, fog: 5, snow: 0 }, text: '作物生長加快 30%，水分消耗增加 20%' },
  { name: '秋', icon: '🍁', grow: 1, thirst: 1, harvest: 0.2, cold: false, odds: { clear: 55, rain: 20, fog: 25, snow: 0 }, text: '豐收季節，採集時多 20% 機率獲得雙倍資源' },
  { name: '冬', icon: '❄️', grow: 0.5, thirst: 1, harvest: 0, cold: true, odds: { clear: 45, rain: 0, fog: 15, snow: 40 }, text: '作物生長減半，在戶外體溫會下降，要穿暖並靠近火源' },
];
export const WEATHERS: Record<Weather, { name: string; icon: string; /** 敵人的發現距離 */ sight: number; /** 移動速度 */ speed: number; /** 集雨器速度 */ rain: number; text: string }> = {
  clear: { name: '晴', icon: '☀️', sight: 1, speed: 1, rain: 1, text: '沒有特別影響' },
  rain: { name: '雨', icon: '🌧️', sight: 0.85, speed: 1, rain: 3, text: '集雨器速度 3 倍，敵人較難發現你' },
  fog: { name: '霧', icon: '🌫️', sight: 0.6, speed: 1, rain: 1, text: '看不遠，敵人的發現距離也減少 40%' },
  snow: { name: '雪', icon: '🌨️', sight: 0.85, speed: 0.92, rain: 1, text: '移動變慢，體溫下降更快' },
};
export const seasonAt = (t: number) => Math.floor(t / DAY / SEASON_DAYS) % 4;
export const seasonOf = (t: number) => SEASONS[seasonAt(t)];
/** 本季還剩幾天（含今天） */
export const seasonLeft = (t: number) => SEASON_DAYS - Math.floor(t / DAY) % SEASON_DAYS;
const roll = (n: number) => { let h = Math.imul(n + 77, 2654435761); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32; };
export function weatherAt(t: number): Weather {
  if (t < DAY) return 'clear'; // 第一天讓新玩家熟悉環境
  const { odds } = seasonOf(t);
  let k = roll(Math.floor(t / BLOCK)) * 100;
  return (Object.keys(odds) as Weather[]).find((w) => (k -= odds[w]) < 0) ?? 'clear';
}
/** 山洞、地下樓層與迷宮不受天氣影響 */
export const outdoor = (z: ZoneId) => ZONES[z].layout !== 'cave' && z !== 'maze' && (!ZONES[z].up || !!ZONES[z].isle) && !ZONES[z].dark;
export const weatherIn = (z: ZoneId, t: number): Weather => (outdoor(z) ? weatherAt(t) : 'clear');
/** 接下來幾次天氣變化 */
export const forecast = (t: number, n = 3) => Array.from({ length: n }, (_, i) => { const at = (Math.floor(t / BLOCK) + 1 + i) * BLOCK; return { at, w: weatherAt(at) }; });

// ---------- 隨天氣變速的設施 ----------
const rates = { rain: (t: number) => WEATHERS[weatherAt(t)].rain, garden: (t: number) => seasonOf(t).grow };
export type Pace = keyof typeof rates | null;
export const paceOf = (t: string): Pace => (t === 'rain' || t === 'garden' ? t : null);
/** 從 start 開始，完成 work 分鐘份量的時間點 */
export function finishAt(start: number, work: number, pace: Pace): number {
  if (!pace) return start + work;
  for (let t = start; ;) {
    const end = (Math.floor(t / BLOCK) + 1) * BLOCK, v = rates[pace](t);
    if ((end - t) * v >= work) return t + work / v;
    work -= (end - t) * v; t = end;
  }
}
/** 從 start 到 now 累積的工作份量 */
export function workDone(start: number, now: number, pace: Pace): number {
  if (!pace) return now - start;
  let sum = 0;
  for (let t = start; t < now;) { const end = Math.min(now, (Math.floor(t / BLOCK) + 1) * BLOCK); sum += (end - t) * rates[pace](t); t = end; }
  return sum;
}

// ---------- 體溫 ----------
/** 防具的保暖值，合計達 WARM_FULL 就不怕冷 */
export const WARM: Record<string, number> = {
  cloth_cap: 8, leather_cap: 14, helmet: 8, medic_cap: 8, fur_cap: 20, santa_hat: 20, party_hat: 12, tiger_hat: 20, bamboo_hat: 12, rabbit_ears: 14, pumpkin_head: 18, cloth_shirt: 15, leather_vest: 28, plate_vest: 14, medic_coat: 22, fur_coat: 45,
  cloth_gloves: 8, leather_gloves: 12, combat_gloves: 12, medic_gloves: 8, sandals: 2, boots: 14, steel_boots: 12, medic_shoes: 10,
};
export const WARM_FULL = 80;
/** 吃熱食回復的體溫 */
export const HOT_FOOD: Record<string, number> = { cooked_meat: 10, cooked_fish: 10, veggie_soup: 30, stew: 35, grilled_squid: 10, steamed_grouper: 20, seafood_soup: 35 };
export const warmth = (equip: Slot[]) => equip.reduce((a, e) => a + (e ? WARM[e.id] ?? 0 : 0), 0);
export const warmOf = (s: SaveData) => s.player.warm ?? 100;
/** 低於此值移動變慢；歸零後持續失血 */
export const CHILLY = 30;
export interface Around { /** 附近有火源 */ fire: boolean; /** 在自己鋪的地板上 */ roof: boolean; /** 手持火把 */ torch: boolean }
/** 每分鐘體溫變化；正值為回暖 */
export function warmRate(s: SaveData, at: Around): number {
  const { zone } = s.player;
  if (at.fire) return 3;
  if (!seasonOf(s.time).cold || !outdoor(zone) || zone === 'village') return 0.8;
  const h = (s.time % DAY) / 60, night = h >= 20 || h < 5.5;
  return -0.25 * Math.max(0, 1 - warmth(s.equip) / WARM_FULL) * (night ? 1.4 : 1) * (weatherAt(s.time) === 'snow' ? 1.5 : 1) * (at.roof ? 0.4 : 1) * (at.torch ? 0.6 : 1);
}
/** 推進體溫；歸零時扣血 */
export function tickWarm(s: SaveData, min: number, at: Around) {
  const p = s.player;
  p.warm = Math.max(0, Math.min(100, warmOf(s) + warmRate(s, at) * min));
  if (p.warm <= 0) p.hp = Math.max(0, p.hp - 0.3 * min);
}
/** 長途趕路會流失部分體溫，但不會直接凍僵 */
export function travelCold(s: SaveData, min: number) {
  const r = warmRate(s, { fire: false, roof: false, torch: false });
  if (r < 0) s.player.warm = Math.max(Math.min(20, warmOf(s)), warmOf(s) + r * min * 0.5);
}

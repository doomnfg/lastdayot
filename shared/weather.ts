import { coldMul } from './snow.ts';
import type { Slot } from './inventory.ts';
import type { SaveData } from './save.ts';
import { ZONES } from './zones.ts';
import type { ZoneId } from './zones.ts';
import { CROP_BOOST, cropRate } from './crops.ts';
import { mealBonus } from './meal.ts';

/** 天氣與季節完全由遊戲時間決定，不必存檔，讀檔後也不會改變 */
const DAY = 1440;
/** 每季天數 */
export const SEASON_DAYS = 7;
/** 天氣每 6 小時變化一次 */
export const BLOCK = 360;
export type Weather = 'clear' | 'rain' | 'fog' | 'snow' | 'acid' | 'sand' | 'freeze';
type Common = 'clear' | 'rain' | 'fog' | 'snow';
export interface Season { name: string; icon: string; /** 作物生長速度 */ grow: number; /** 水分消耗 */ thirst: number; /** 採集雙倍機率 */ harvest: number; cold: boolean; odds: Record<Common, number>; text: string }
export const SEASONS: Season[] = [
  { name: '春', icon: '🌸', grow: 1, thirst: 1, harvest: 0.1, cold: false, odds: { clear: 50, rain: 35, fog: 15, snow: 0 }, text: '多雨，採集時多 10% 機率獲得雙倍資源' },
  { name: '夏', icon: '☀️', grow: 1.3, thirst: 1.2, harvest: 0, cold: false, odds: { clear: 75, rain: 20, fog: 5, snow: 0 }, text: '作物生長加快 30%，水分消耗增加 20%' },
  { name: '秋', icon: '🍁', grow: 1, thirst: 1, harvest: 0.2, cold: false, odds: { clear: 55, rain: 20, fog: 25, snow: 0 }, text: '豐收季節，採集時多 20% 機率獲得雙倍資源' },
  { name: '冬', icon: '❄️', grow: 0.5, thirst: 1, harvest: 0, cold: true, odds: { clear: 45, rain: 0, fog: 15, snow: 40 }, text: '作物生長減半，在戶外體溫會下降，要穿暖並靠近火源' },
];
export const WEATHERS: Record<Weather, { name: string; icon: string; /** 敵人的發現距離 */ sight: number; /** 移動速度 */ speed: number; /** 集雨器速度 */ rain: number; /** 作物生長速度 */ grow?: number; text: string }> = {
  clear: { name: '晴', icon: '☀️', sight: 1, speed: 1, rain: 1, text: '沒有特別影響' },
  rain: { name: '雨', icon: '🌧️', sight: 0.85, speed: 1, rain: 3, text: '集雨器速度 3 倍，敵人較難發現你' },
  fog: { name: '霧', icon: '🌫️', sight: 0.6, speed: 1, rain: 1, text: '看不遠，敵人的發現距離也減少 40%' },
  snow: { name: '雪', icon: '🌨️', sight: 0.85, speed: 0.92, rain: 1, text: '移動變慢，體溫下降更快' },
  acid: { name: '酸雨', icon: '☣️', sight: 0.85, speed: 1, rain: 0, grow: 0.5, text: '在戶外會持續扣血並腐蝕防具，集雨器停擺，作物生長減半' },
  sand: { name: '沙塵暴', icon: '🌪️', sight: 0.45, speed: 0.85, rain: 1, grow: 0.8, text: '幾乎看不見遠方，移動變慢，在戶外水分流失加快；喪屍也很難發現你' },
  freeze: { name: '寒流', icon: '🥶', sight: 0.85, speed: 0.92, rain: 1, grow: 0.3, text: '體溫下降速度 2.5 倍，穿再暖也擋不住（戴火焰護符例外），待在火源旁最安全' },
};
export const seasonAt = (t: number) => Math.floor(t / DAY / SEASON_DAYS) % 4;
export const seasonOf = (t: number) => SEASONS[seasonAt(t)];
/** 本季還剩幾天（含今天） */
export const seasonLeft = (t: number) => SEASON_DAYS - Math.floor(t / DAY) % SEASON_DAYS;
const roll = (n: number) => { let h = Math.imul(n + 77, 2654435761); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32; };
// ---------- 極端天氣 ----------
export type Extreme = 'acid' | 'sand' | 'freeze' | 'quake';
export const EXTREMES: Record<Extreme, { name: string; icon: string; ready: string }> = {
  acid: { name: '酸雨', icon: '☣️', ready: '待在屋內（自己鋪的地板上也算），或戴防毒面具' },
  sand: { name: '沙塵暴', icon: '🌪️', ready: '多帶水、留在屋內，或戴防毒面具' },
  freeze: { name: '寒流', icon: '🥶', ready: '準備柴火、熱食與保暖衣物，待在火源旁' },
  quake: { name: '地震', icon: '🫨', ready: '建築會受損，先升級牆壁並準備修理材料；震後地面會露出礦石' },
};
/** 每 4 天一輪，第 5 天起才會出現；季節決定種類，同一時間對每個存檔都一樣 */
export const EXTREME_SPAN = 4;
/** 抽到地震時真的發生的機率；沒發生就平安度過，不換成其他極端天氣 */
export const QUAKE_ODDS = 1 / 3;
const KINDS: Extreme[][] = [['acid', 'quake', 'acid'], ['sand', 'sand', 'quake'], ['acid', 'sand', 'quake'], ['freeze', 'freeze', 'quake']];
export function extremeOf(span: number): { k: Extreme; at: number; end: number } | null {
  if (span < 1 || roll(span * 37 + 5) >= 0.7) return null;
  const at = (span * EXTREME_SPAN + Math.floor(roll(span * 53 + 9) * EXTREME_SPAN)) * DAY + Math.floor(roll(span * 71 + 3) * 4) * BLOCK, list = KINDS[seasonAt(at)], k = list[Math.floor(roll(span * 97 + 1) * list.length)];
  if (k === 'quake' && roll(span * 113 + 7) >= QUAKE_ODDS) return null;
  // 地震在時段中間發生，只有一瞬間
  return k === 'quake' ? { k, at: at + 120, end: at + 121 } : { k, at, end: at + BLOCK };
}
const spanAt = (t: number) => Math.floor(t / DAY / EXTREME_SPAN);
/** 正在發生或下一次的極端天氣 */
export function nextExtreme(t: number): { k: Extreme; at: number; end: number } | null {
  for (let i = spanAt(t); i < spanAt(t) + 2; i++) { const e = extremeOf(i); if (e && e.end > t) return e; }
  return null;
}
/** 這段期間（不含 from、含 to）最後一次地震的時間 */
export function quakeIn(from: number, to: number): number | null {
  for (let i = spanAt(to); i >= Math.max(1, spanAt(from)); i--) { const e = extremeOf(i); if (e?.k === 'quake' && e.at > from && e.at <= to) return e.at; }
  return null;
}
export function weatherAt(t: number): Weather {
  if (t < DAY) return 'clear'; // 第一天讓新玩家熟悉環境
  const x = extremeOf(spanAt(t));
  if (x && x.k !== 'quake' && t >= x.at && t < x.end) return x.k;
  const { odds } = seasonOf(t);
  let k = roll(Math.floor(t / BLOCK)) * 100;
  return (Object.keys(odds) as Common[]).find((w) => (k -= odds[w]) < 0) ?? 'clear';
}
/** 山洞、地下樓層與迷宮不受天氣影響 */
export const outdoor = (z: ZoneId) => ZONES[z].layout !== 'cave' && z !== 'maze' && (!ZONES[z].up || !!ZONES[z].isle) && !ZONES[z].dark;
export const weatherIn = (z: ZoneId, t: number): Weather => (z === 'snowcamp' ? (weatherAt(t) === 'freeze' ? 'freeze' : 'snow') : outdoor(z) ? weatherAt(t) : 'clear');
/** 雪嶺終年是冬天 */
export const seasonIn = (z: ZoneId, t: number) => (z === 'snowcamp' ? 3 : seasonAt(t));
/** 接下來幾次天氣變化 */
export const forecast = (t: number, n = 3) => Array.from({ length: n }, (_, i) => { const at = (Math.floor(t / BLOCK) + 1 + i) * BLOCK; return { at, w: weatherAt(at) }; });

// ---------- 隨天氣變速的設施 ----------
/** 變速的來源：rain 為集雨器，garden 為沒有季節偏好的作物，其餘為作物的配方代號 */
export type Pace = string | null;
/** 溫室保溫中的菜圃：任何作物都當成當季，天氣只會加速、不會減速 */
const glassRate = (t: number) => CROP_BOOST * Math.max(1, seasonOf(t).grow) * Math.max(1, WEATHERS[weatherAt(t)].grow ?? 1);
/** p 為作物；保溫中的菜圃寫成「作物@保溫到什麼時候」 */
const rate = (p: string, t: number): number => { const k = p.indexOf('@'); return k < 0 ? baseRate(p, t) : t < Number(p.slice(k + 1)) ? Math.max(glassRate(t), baseRate(p.slice(0, k), t)) : baseRate(p.slice(0, k), t); };
const baseRate = (p: string, t: number) => (p === 'rain' ? WEATHERS[weatherAt(t)].rain : cropRate(p, seasonAt(t), seasonOf(t).grow) * (WEATHERS[weatherAt(t)].grow ?? 1));
export const paceOf = (t: string, recipe?: string, warm?: number): Pace => (t === 'rain' ? t : t === 'garden' ? `${recipe ?? t}${warm ? `@${Math.round(warm)}` : ''}` : null);
/** 速度不變的這一段到哪裡為止：下一次天氣變化，或保溫到期 */
const until = (p: string, t: number) => { const end = (Math.floor(t / BLOCK) + 1) * BLOCK, k = p.indexOf('@'), w = k < 0 ? 0 : Number(p.slice(k + 1)); return w > t && w < end ? w : end; };
/** 從 start 開始，完成 work 分鐘份量的時間點 */
export function finishAt(start: number, work: number, pace: Pace): number {
  if (!pace) return start + work;
  for (let t = start; ;) {
    const end = until(pace, t), v = rate(pace, t);
    if (v > 0 && (end - t) * v >= work) return t + work / v;
    work -= (end - t) * v; t = end;
  }
}
/** 從 start 到 now 累積的工作份量 */
export function workDone(start: number, now: number, pace: Pace): number {
  if (!pace) return now - start;
  let sum = 0;
  for (let t = start; t < now;) { const end = Math.min(now, until(pace, t)); sum += (end - t) * rate(pace, t); t = end; }
  return sum;
}

// ---------- 體溫 ----------
/** 防具的保暖值，合計達 WARM_FULL 就不怕冷 */
export const WARM: Record<string, number> = {
  flame_charm: 60,
  jade_robe: 34, jade_wraps: 10, jade_boots: 12, war_armor: 30, war_gauntlets: 12, war_boots: 14, bone_armor: 26, bone_claws: 10, bone_boots: 12, dragon_mail: 46, dragon_claws: 14, dragon_boots: 18,
  polar_hood: 24, polar_coat: 60, polar_gloves: 14, polar_boots: 20,
  cloth_cap: 8, leather_cap: 14, helmet: 8, medic_cap: 8, fur_cap: 20, santa_hat: 20, party_hat: 12, tiger_hat: 20, gas_mask: 14, bamboo_hat: 12, rabbit_ears: 14, jade_crown: 14, war_plume: 14, bone_crown: 14, dragon_horns: 16, pumpkin_head: 18, cloth_shirt: 15, leather_vest: 28, plate_vest: 14, medic_coat: 22, fur_coat: 45, wool_coat: 55,
  polar_belt: 6, medic_belt: 2, jade_belt: 3, war_belt: 4, bone_belt: 3, dragon_belt: 5, medic_pants: 10, jade_pants: 14, war_pants: 16, bone_pants: 12, dragon_pants: 20,
  rope_belt: 1, leather_belt: 2, tactical_belt: 3, titan_belt: 3, meteor_belt: 4, cloth_cloak: 10, hide_cloak: 24, night_cloak: 12, polar_cloak: 32, meteor_cloak: 18, cloth_pants: 8, leather_pants: 14, combat_pants: 12, polar_pants: 26, titan_pants: 12, meteor_pants: 16,
  cloth_gloves: 8, leather_gloves: 12, combat_gloves: 12, medic_gloves: 8, sandals: 2, boots: 14, steel_boots: 12, medic_shoes: 10,
  titan_helmet: 12, titan_vest: 20, titan_gloves: 12, titan_boots: 14, meteor_helmet: 16, meteor_vest: 32, meteor_gloves: 16, meteor_boots: 18,
};
export const WARM_FULL = 80;
/** 吃熱食回復的體溫 */
export const HOT_FOOD: Record<string, number> = { fried_egg: 8, cream_stew: 40, cooked_meat: 10, cooked_fish: 10, veggie_soup: 30, stew: 35, grilled_squid: 10, steamed_grouper: 20, seafood_soup: 35, grilled_corn: 10, baked_potato: 20, tomato_stew: 35, corn_soup: 35, herb_tea: 30, herb_steak: 15, farm_feast: 60, bread: 8, pumpkin_soup: 40, hotpot: 70, braised_crucian: 20, sweet_carp: 20, eel_rice: 25, shrimp_rice: 15, smoked_trout: 10, catfish_pot: 55, grilled_saury: 12, takoyaki: 20, lobster_feast: 25, puffer_pot: 45, spirit_soup: 45, iron_grill: 20, bone_broth: 50, twin_platter: 30, star_feast: 60 };
export const warmth = (equip: Slot[]) => equip.reduce((a, e) => a + (e ? WARM[e.id] ?? 0 : 0), 0);
export const warmOf = (s: SaveData) => s.player.warm ?? 100;
/** 火焰護符：寒流不再有失溫下限，冰系攻擊帶走的體溫減半 */
export const HEARTH = { chill: 0.5 };
export const hearth = (equip: Slot[]) => equip.some((e) => e?.id === 'flame_charm');
/** 冰系攻擊帶走體溫的倍率 */
export const chillCut = (equip: Slot[]) => (hearth(equip) ? HEARTH.chill : 1);
/** 低於此值移動變慢；歸零後持續失血 */
export const CHILLY = 30;
export interface Around { /** 附近有火源 */ fire: boolean; /** 在自己鋪的地板上 */ roof: boolean; /** 手持火把 */ torch: boolean }
/** 每分鐘體溫變化；正值為回暖 */
export function warmRate(s: SaveData, at: Around): number {
  const { zone } = s.player;
  if (at.fire) return 3;
  if ((!seasonOf(s.time).cold && zone !== 'snowcamp') || !outdoor(zone) || zone === 'village') return 0.8;
  const h = (s.time % DAY) / 60, night = h >= 20 || h < 5.5, now = weatherIn(zone, s.time), icy = now === 'freeze';
  return -0.25 * Math.max(icy && !hearth(s.equip) ? 0.3 : 0, 1 - warmth(s.equip) / WARM_FULL) * (night ? 1.4 : 1) * (icy ? 2.5 : now === 'snow' ? 1.5 : 1) * (at.roof ? 0.4 : 1) * (at.torch ? 0.6 : 1) * (1 - mealBonus(s, 'cozy')) * coldMul(s);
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

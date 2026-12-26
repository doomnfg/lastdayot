import { bondBonus } from './bond.ts';
import { mutByItem } from './mutate.ts';
import type { SaveData } from './save.ts';

/** 料理的限時加成：同時只有一種，再吃別的會換掉，吃一樣的重新計時 */
export interface Meal { /** skills.ts 的加成名稱；cozy 為體溫流失減少的比例 */ stat: string; v: number; min: number; text: string }
const LONG = 480, FEAST = 960;
export const MEALS: Record<string, Meal> = {
  grilled_corn: { stat: 'swift', v: 0.1, min: LONG, text: '移動速度 +10%' },
  baked_potato: { stat: 'cozy', v: 0.6, min: LONG, text: '體溫流失減少 60%' },
  tomato_stew: { stat: 'melee', v: 0.15, min: LONG, text: '近戰傷害 +15%' },
  corn_soup: { stat: 'stomach', v: 0.3, min: FEAST, text: '食物與水分消耗 −30%' },
  herb_tea: { stat: 'regen', v: 1.5, min: LONG, text: '自然恢復速度 +150%' },
  herb_steak: { stat: 'ranged', v: 0.15, min: LONG, text: '弓與槍械傷害 +15%' },
  farm_feast: { stat: 'guard', v: 0.2, min: FEAST, text: '受到的傷害 −20%' },
  veggie_soup: { stat: 'harvest', v: 0.15, min: LONG, text: '採集時多 15% 機率獲得雙倍資源' },
  stew: { stat: 'melee', v: 0.08, min: LONG, text: '近戰傷害 +8%' },
  seafood_soup: { stat: 'cozy', v: 0.5, min: LONG, text: '體溫流失減少 50%' },
  steamed_grouper: { stat: 'regen', v: 1, min: LONG, text: '自然恢復速度 +100%' },
  kimchi: { stat: 'stomach', v: 0.2, min: LONG, text: '食物與水分消耗 −20%' },
  pumpkin_soup: { stat: 'regen', v: 1.2, min: LONG, text: '自然恢復速度 +120%' },
  strawberry_jam: { stat: 'xp', v: 0.1, min: LONG, text: '獲得的經驗 +10%' },
  pudding: { stat: 'swift', v: 0.14, min: LONG, text: '移動速度 +14%' },
  cream_stew: { stat: 'melee', v: 0.2, min: LONG, text: '近戰傷害 +20%' },
  hotpot: { stat: 'melee', v: 0.18, min: FEAST, text: '近戰傷害 +18%' },
  braised_crucian: { stat: 'runner', v: 0.15, min: LONG, text: '奔跑與翻滾消耗的體力 −15%' },
  sweet_carp: { stat: 'harvest', v: 0.22, min: LONG, text: '採集時多 22% 機率獲得雙倍資源' },
  eel_rice: { stat: 'melee', v: 0.22, min: FEAST, text: '近戰傷害 +22%' },
  shrimp_rice: { stat: 'swift', v: 0.12, min: LONG, text: '移動速度 +12%' },
  smoked_trout: { stat: 'cozy', v: 0.6, min: FEAST, text: '體溫流失減少 60%' },
  catfish_pot: { stat: 'guard', v: 0.12, min: LONG, text: '受到的傷害 −12%' },
  grilled_saury: { stat: 'runner', v: 0.2, min: LONG, text: '奔跑與翻滾消耗的體力 −20%' },
  takoyaki: { stat: 'scavenge', v: 0.15, min: LONG, text: '開新箱子時多 15% 機率多一份物資' },
  lobster_feast: { stat: 'guard', v: 0.25, min: FEAST, text: '受到的傷害 −25%' },
  puffer_pot: { stat: 'xp', v: 0.2, min: LONG, text: '獲得的經驗 +20%' },
  spirit_soup: { stat: 'regen', v: 2.2, min: FEAST, text: '自然恢復速度 +220%' },
  iron_grill: { stat: 'guard', v: 0.3, min: FEAST, text: '受到的傷害 −30%' },
  bone_broth: { stat: 'melee', v: 0.3, min: FEAST, text: '近戰傷害 +30%' },
  twin_platter: { stat: 'ranged', v: 0.28, min: FEAST, text: '弓與槍械傷害 +28%' },
  star_feast: { stat: 'xp', v: 0.4, min: FEAST, text: '獲得的經驗 +40%' },
  // 水果
  fruit_salad: { stat: 'regen', v: 1.8, min: LONG, text: '自然恢復速度 +180%' },
  apple_pie: { stat: 'scavenge', v: 0.25, min: LONG, text: '開新箱子時多 25% 機率多一份物資' },
  banana_milk: { stat: 'runner', v: 0.25, min: LONG, text: '奔跑與翻滾消耗的體力 −25%' },
  cherry_jam: { stat: 'xp', v: 0.15, min: LONG, text: '獲得的經驗 +15%' },
  mango_ice: { stat: 'swift', v: 0.16, min: LONG, text: '移動速度 +16%' },
  coconut_curry: { stat: 'ranged', v: 0.25, min: FEAST, text: '弓與槍械傷害 +25%' },
  // 蜂蜜與酒
  honey_cake: { stat: 'harvest', v: 0.28, min: LONG, text: '採集時多 28% 機率獲得雙倍資源' },
  juice: { stat: 'runner', v: 0.15, min: LONG, text: '奔跑與翻滾消耗的體力 −15%' },
  wine1: { stat: 'cozy', v: 0.6, min: LONG, text: '體溫流失減少 60%' },
  wine2: { stat: 'melee', v: 0.24, min: LONG, text: '近戰傷害 +24%' },
  wine3: { stat: 'melee', v: 0.34, min: FEAST, text: '近戰傷害 +34%' },
  // 作物突變
  dew_salad: { stat: 'regen', v: 2.5, min: FEAST, text: '自然恢復速度 +250%' },
  frost_sorbet: { stat: 'guard', v: 0.28, min: FEAST, text: '受到的傷害 −28%' },
  bolt_curry: { stat: 'melee', v: 0.38, min: FEAST, text: '近戰傷害 +38%' },
  // 萬界交易的丹藥
  pill_spirit: { stat: 'regen', v: 3, min: FEAST, text: '自然恢復速度 +300%' },
  pill_power: { stat: 'melee', v: 0.4, min: FEAST, text: '近戰傷害 +40%' },
  pill_soul: { stat: 'xp', v: 0.5, min: FEAST, text: '獲得的經驗 +50%' },
  pill_guard: { stat: 'guard', v: 0.35, min: FEAST, text: '受到的傷害 −35%' },
  sashimi: { stat: 'ranged', v: 0.2, min: FEAST, text: '弓與槍械傷害 +20%' },
};
/** 「丹道」技能每級讓丹藥多持續的比例；料理不受影響 */
export const PILL_LONG = 0.2;
export const isPill = (id: string) => id.startsWith('pill_') && !!MEALS[id];
/** 現在吃下去會持續幾分鐘 */
export const mealMin = (s: SaveData, id: string) => Math.round(MEALS[id].min * (isPill(id) ? 1 + PILL_LONG * (s.skills.alchemy ?? 0) : 1 + bondBonus(s, 'meal')));
/** 持續時間的說明，單位為小時 */
export const mealHours = (s: SaveData, id: string) => Math.round(mealMin(s, id) / 6) / 10;
export interface MealState { id: string; until: number; /** 變種果實當配菜增加的比例 */ plus?: number }
export const mealNow = (s: SaveData): (Meal & MealState) | null => (s.meal && s.time < s.meal.until && MEALS[s.meal.id] ? { ...MEALS[s.meal.id], ...s.meal } : null);
export const mealBonus = (s: SaveData, stat: string) => { const m = mealNow(s); return m?.stat === stat ? m.v * (1 + (m.plus ?? 0)) : 0; };
/** 吃下去有沒有意義：沒有相同加成，或剩不到一小時 */
export const mealWorth = (s: SaveData, id: string) => { const m = mealNow(s); return !!MEALS[id] && (m?.id !== id || m.until - s.time < 60); };
/** 配菜有沒有用：正在吃料理，而且還沒加過同樣或更好的 */
export const sideWorth = (s: SaveData, id: string) => { const m = mealNow(s), f = mutByItem(id); return !!m && !!f && (m.plus ?? 0) < f.plus; };
export function eatMeal(s: SaveData, id: string) { if (sideWorth(s, id)) s.meal!.plus = mutByItem(id)!.plus; if (MEALS[id]) s.meal = { id, until: Math.round(s.time) + mealMin(s, id) }; }
export const validMeal = (x: unknown) => { const m = x as MealState; return typeof m === 'object' && m !== null && typeof m.id === 'string' && Object.hasOwn(MEALS, m.id) && Number.isFinite(m.until) && m.until >= 0 && (m.plus === undefined || (Number.isFinite(m.plus) && m.plus >= 0 && m.plus <= 1)); };

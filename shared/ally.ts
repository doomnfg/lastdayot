import { AMULET, BELT, CLOAK, isItem, item, LEGS, RIGHT } from './items.ts';
import type { ItemId } from './items.ts';
import { validLook } from './look.ts';
import type { LookState } from './look.ts';

/** 合作防守：朋友派角色分身來幫忙守一次屍潮。只複製外觀、等級與裝備種類，朋友本人不受影響 */
export interface Hero { level: number; /** 頭、身、腳、背包、手、腰帶、披風、褲子、護身符的裝備種類；舊資料只有前五項 */ wear: (string | null)[]; hand: string | null; look?: LookState }
export interface Ally { id: number; name: string; hero: Hero }
/** wear 各項對應的裝備欄 */
export const WEARS = [0, 1, 2, 3, 4, BELT, CLOAK, LEGS, AMULET];
const NAME_MAX = 40;
/** 從朋友的存檔挑出分身需要的資料；認不得的內容一律略過 */
export function heroOf(level: number, equip: unknown, look: unknown): Hero {
  const ids = (Array.isArray(equip) ? equip : []).map((e) => { const id = (e as { id?: unknown } | null)?.id; return typeof id === 'string' && isItem(id) ? id : null; });
  const h: Hero = { level: Math.max(1, Math.min(200, Math.floor(level) || 1)), wear: WEARS.map((i) => ids[i] ?? null), hand: ids[RIGHT] ?? null };
  if (look && validLook(look)) { const { saved: _, ...l } = look as LookState; h.look = l; }
  return h;
}
export const validAlly = (x: unknown): x is Ally => {
  const a = x as Ally, h = a?.hero;
  return typeof x === 'object' && x !== null && Number.isInteger(a.id) && a.id > 0 && typeof a.name === 'string' && a.name.length <= NAME_MAX && typeof h === 'object' && h !== null
    && Number.isInteger(h.level) && h.level >= 1 && h.level <= 200 && Array.isArray(h.wear) && [5, WEARS.length].includes(h.wear.length) && [...h.wear, h.hand].every((i) => i === null || (typeof i === 'string' && isItem(i))) && (h.look === undefined || validLook(h.look));
};
/** 分身的戰力：等級為主，武器為輔；有遠程武器就在後方射擊 */
export function heroPower(h: Hero): { hp: number; dmg: number; range: number; cd: number; shoot: boolean; arm: string } {
  const w = h.hand ? item(h.hand as ItemId).weapon : undefined, arm = w ? h.hand! : 'machete', shoot = !!w?.ammo;
  return { hp: 120 + h.level * 6, dmg: Math.round(Math.min(75, 12 + h.level * 0.9 + Math.min(60, w?.dmg ?? 18) * 0.35)), range: shoot ? 11 : 1.9, cd: shoot ? 1.1 : 0.8, shoot, arm };
}
/** 守住後自己多拿的獎勵，以及送給朋友的謝禮（走禮物信箱） */
export const allyBonus = (n: number): [ItemId, number][] => [['token', 8 + Math.min(20, n * 2)], ['medkit', 1]];
const THANKS: [ItemId, number][] = [['iron_bar', 8], ['medkit', 2], ['ammo_9mm', 20], ['skill_book', 1]];
export const allyThanks = (n: number) => THANKS[n % THANKS.length];

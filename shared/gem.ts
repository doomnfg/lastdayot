import { enchantOn } from './enchant.ts';
import type { EnchantId } from './enchant.ts';
import { canUpgrade } from './forge.ts';
import { giveItem, offhand } from './inventory.ts';
import type { Carry, Slot, Stack } from './inventory.ts';
import { isItem, item, LEFT } from './items.ts';
import type { ItemId } from './items.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { pay } from './stock.ts';

/** 寶石：同一顆鑲在武器與防具上效果不同；同類效果相加 */
export type GemKind = 'ruby' | 'sapphire' | 'emerald' | 'topaz' | 'amethyst';
type Stat = 'dmg' | 'hp' | 'elite' | 'guard' | 'crit' | 'regen' | 'haste' | 'speed' | 'leech' | 'luck';
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
interface GemDef { name: string; arms: [Stat, [number, number, number], (n: number) => string]; wear: [Stat, [number, number, number], (n: number) => string] }
export const GEMS: Record<GemKind, GemDef> = {
  ruby: { name: '紅寶石', arms: ['dmg', [0.06, 0.12, 0.2], (n) => `傷害 +${pct(n)}`], wear: ['hp', [8, 16, 28], (n) => `生命上限 +${n}`] },
  sapphire: { name: '藍寶石', arms: ['elite', [0.08, 0.15, 0.25], (n) => `對巨型與首領傷害 +${pct(n)}`], wear: ['guard', [0.02, 0.04, 0.07], (n) => `減傷 +${pct(n)}`] },
  emerald: { name: '綠寶石', arms: ['crit', [0.04, 0.08, 0.13], (n) => `${pct(n)} 機率造成兩倍傷害`], wear: ['regen', [0.2, 0.4, 0.7], (n) => `自然恢復 +${pct(n)}`] },
  topaz: { name: '黃玉', arms: ['haste', [0.04, 0.08, 0.12], (n) => `攻擊間隔 −${pct(n)}`], wear: ['speed', [0.02, 0.04, 0.06], (n) => `移動速度 +${pct(n)}`] },
  amethyst: { name: '紫水晶', arms: ['leech', [0.02, 0.04, 0.06], (n) => `造成傷害的 ${pct(n)} 轉為生命`], wear: ['luck', [0.05, 0.1, 0.16], (n) => `擊倒敵人時 ${pct(n)} 機率多掉 1 枚金幣`] },
};
export const GEM_KINDS = Object.keys(GEMS) as GemKind[];
export const GEM_IDS = GEM_KINDS.flatMap((k) => [1, 2, 3].map((n) => `${k}${n}` as ItemId));
export const isGem = (id: unknown): id is ItemId => typeof id === 'string' && /^(ruby|sapphire|emerald|topaz|amethyst)[123]$/.test(id) && isItem(id);
const split = (id: string) => ({ d: GEMS[id.slice(0, -1) as GemKind], lv: Number(id.at(-1)) - 1 });
const side = (gear: string) => (item(gear).cat === '武器' ? 'arms' : 'wear');
/** 寶石鑲在某件裝備上的效果說明 */
export const gemText = (id: string, gear: string) => { const { d, lv } = split(id), [, v, f] = d[side(gear)]; return f(v[lv]); };

/** 每件裝備最多幾個孔，以及打第幾個孔的花費 */
export const HOLES: Cost[] = [{ token: 30, parts: 4 }, { token: 90, parts: 10 }, { token: 220, parts: 16, blueprint: 3 }];
export const canSocket = (id: string) => canUpgrade(id);
export const validGems = (id: string, h: unknown, g: unknown) => (h === undefined ? g === undefined : Number.isInteger(h) && (h as number) >= 1 && (h as number) <= HOLES.length && canSocket(id))
  && (g === undefined || (Array.isArray(g) && g.length > 0 && g.length <= (h as number) && g.every(isGem)));

export function drill(s: SaveData, st: Slot | undefined): string | null {
  if (!st || !canSocket(st.id)) return '這件物品不能打孔';
  const n = st.h ?? 0;
  if (n >= HOLES.length) return '已經打滿了';
  if (!pay(s, HOLES[n])) return '材料不足';
  st.h = n + 1;
  return null;
}
export function socket(s: SaveData, st: Slot | undefined, gem: string): string | null {
  if (!st || !isGem(gem)) return '不能鑲嵌';
  if ((st.g?.length ?? 0) >= (st.h ?? 0)) return '沒有空的孔';
  if (!pay(s, { [gem]: 1 })) return `沒有${item(gem).name}`;
  st.g = [...(st.g ?? []), gem];
  return null;
}
/** 取下寶石，不會損壞 */
export function unsocket(s: Carry, st: Slot | undefined, i: number): string | null {
  const gem = st?.g?.[i];
  if (!st || !gem) return '沒有寶石';
  if (giveItem(s, gem)) return '背包已滿';
  st.g = st.g!.filter((_, k) => k !== i);
  if (!st.g.length) delete st.g;
  return null;
}
/** 一件裝備上某種效果的合計 */
export const gemOn = (st: Pick<Stack, 'id' | 'g'>, stat: Stat) => (st.g ?? []).reduce((a, id) => { const { d, lv } = split(id), [k, v] = d[side(st.id)]; return a + (k === stat ? v[lv] : 0); }, 0);
/** 身上裝備的合計；拿雙手武器時左手不算 */
/** 身上防具某種附魔的合計；拿雙手武器時左手不算 */
export const enchantSum = (equip: Slot[], k: EnchantId) => equip.reduce((a, st, i) => a + (!st?.e || (i === LEFT && st !== offhand(equip)) ? 0 : enchantOn(st.e, k)), 0);
export const gemSum = (equip: Slot[], stat: Stat) => equip.reduce((a, st, i) => a + (!st?.g || (i === LEFT && st !== offhand(equip)) ? 0 : gemOn(st, stat)), 0);

/** 依迷宮深度決定寶石等級：第 10 層起可能出現精緻，第 20 層起可能出現完美 */
export function rollGem(depth: number, r: () => number = Math.random): ItemId {
  const x = r(), top = depth >= 20 ? Math.min(0.2, 0.05 + (depth - 20) * 0.01) : 0, mid = depth >= 10 ? Math.min(0.5, 0.2 + (depth - 10) * 0.02) : 0;
  return `${GEM_KINDS[Math.floor(r() * GEM_KINDS.length)]}${x < top ? 3 : x < top + mid ? 2 : 1}` as ItemId;
}
/** 擊倒敵人掉落寶石的機率；守衛必掉，迷宮一般敵人愈深愈高，其他地方的首領偶爾掉落 */
export const gemChance = (maze: number, guard: boolean, boss: boolean) => (guard ? 1 : maze ? (maze < 3 ? 0 : Math.min(0.08, 0.015 + maze * 0.002)) : boss ? 0.4 : 0);

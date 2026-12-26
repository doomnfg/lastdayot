import { validFace } from './face.ts';
import type { Face } from './face.ts';
import { count, removeItem } from './inventory.ts';
import { EQUIP_ORDER } from './items.ts';
import type { EquipSlot } from './items.ts';
import type { RealmId } from './realm.ts';
import type { SaveData } from './save.ts';

/** 外觀：裝備染色與便服配色；只影響樣子，不影響數值 */
export type Gear = Extract<EquipSlot, 'head' | 'body' | 'hands' | 'feet' | 'bag' | 'belt' | 'cloak' | 'legs'>;
export type DyePart = Gear | 'shirt' | 'pants' | 'hair';
export const DYE_NAME: Record<DyePart, string> = { head: '頭盔', body: '護甲', hands: '手套', belt: '腰帶', legs: '褲子', feet: '靴子', cloak: '披風', bag: '背包', shirt: '便服上衣', pants: '便服褲', hair: '頭髮' };
export const GEARS: Gear[] = ['head', 'body', 'hands', 'belt', 'legs', 'feet', 'cloak', 'bag'];
export const DYE_PARTS = Object.keys(DYE_NAME) as DyePart[];
/** 存檔記錄索引，只能在尾端新增 */
export const COLORS: [string, string][] = [
  ['雪白', '#e8e6df'], ['鐵灰', '#7c8288'], ['墨黑', '#26262b'], ['磚紅', '#a83a30'], ['橘', '#d9762e'], ['芥黃', '#d3a52f'], ['草綠', '#5f8f3e'],
  ['軍綠', '#4b5338'], ['青', '#2f8f8a'], ['天藍', '#5a9fd6'], ['深藍', '#2d4470'], ['紫', '#75509c'], ['粉紅', '#d9809c'], ['棕', '#7a5230'],
];
export const DYE_COST = 5;
/** 便服與頭髮免費 */
export const dyePrice = (p: DyePart) => ((GEARS as DyePart[]).includes(p) ? DYE_COST : 0);
export interface LookState { dye: Partial<Record<DyePart, number>>; /** 不顯示頭部裝備 */ bare?: boolean; /** 魔法術士不穿長袍與尖帽 */ plain?: true; /** 公會披風、前輩披風與守火者披風 */ cape?: number; /** 長局模式的紀念帽，蓋在頭部裝備上 */ hat?: 'express' | 'cart'; /** 傳承外觀，通過試煉才有 */ robe?: RealmId; /** 捏臉；沒有時為標準長相 */ face?: Face; /** 存起來的造型，空位為 null */ saved?: (Style | null)[] }
/** 一組造型：長相與髮色 */
export interface Style { hair?: number; face: Face }
export const STYLE_MAX = 3;
export function saveStyle(l: LookState, i: number) {
  const list = Array.from({ length: STYLE_MAX }, (_, k) => l.saved?.[k] ?? null);
  list[i] = { ...(l.dye.hair === undefined ? {} : { hair: l.dye.hair }), face: { ...l.face } }; l.saved = list;
}
export function wearStyle(l: LookState, i: number): boolean {
  const st = l.saved?.[i];
  if (!st) return false;
  l.face = { ...st.face }; if (st.hair === undefined) delete l.dye.hair; else l.dye.hair = st.hair;
  return true;
}
const validStyle = (x: Style | null) => x === null || (typeof x === 'object' && validFace(x.face) && (x.hair === undefined || (Number.isInteger(x.hair) && !!COLORS[x.hair])));
export function dye(s: SaveData, p: DyePart, c: number | null): string | null {
  const now = s.look?.dye[p];
  if (c === null) { if (s.look) delete s.look.dye[p]; return null; }
  if (!COLORS[c]) return '沒有這個顏色';
  if (now === c) return null;
  const cost = dyePrice(p);
  if (cost && count(s.inv, 'token') < cost) return `金幣不足，需要 ${cost} 枚`;
  if (cost) removeItem(s.inv, 'token', cost);
  (s.look ??= { dye: {} }).dye[p] = c;
  return null;
}
export interface Outfit { /** 護身符不能染色 */ wear: Partial<Record<Gear | 'amulet', string>>; color: Partial<Record<DyePart, string>>; face: Face; cape?: number; hat?: 'express' | 'cart'; robe?: RealmId | 'mage' }
export function outfitOf(s: Pick<SaveData, 'equip' | 'look'> & { job?: SaveData['job'] }): Outfit {
  const wear: Outfit['wear'] = {}, color: Outfit['color'] = {};
  for (const g of [...GEARS, 'amulet'] as const) { const st = s.equip[EQUIP_ORDER.indexOf(g)]; if (st && !(g === 'head' && s.look?.bare)) wear[g] = st.id; }
  for (const [p, c] of Object.entries(s.look?.dye ?? {})) color[p as DyePart] = COLORS[c][1];
  return { wear, color, face: s.look?.face ?? {}, ...(s.look?.hat ? { hat: s.look.hat } : {}), ...(s.look?.robe ? { robe: s.look.robe } : s.look?.cape !== undefined ? { cape: s.look.cape } : s.job === 'mage' && !s.look?.plain ? { robe: 'mage' as const } : {}) };
}
export const validLook = (x: unknown) => { const l = x as LookState; return typeof l === 'object' && l !== null && (l.bare === undefined || typeof l.bare === 'boolean') && (l.plain === undefined || l.plain === true) && (l.cape === undefined || (Number.isInteger(l.cape) && l.cape >= 0 && l.cape < 8)) && (l.hat === undefined || l.hat === 'express' || l.hat === 'cart') && (l.face === undefined || validFace(l.face)) && (l.saved === undefined || (Array.isArray(l.saved) && l.saved.length <= STYLE_MAX && l.saved.every(validStyle))) && typeof l.dye === 'object' && l.dye !== null
  && Object.entries(l.dye).every(([p, c]) => Object.hasOwn(DYE_NAME, p) && Number.isInteger(c) && c >= 0 && c < COLORS.length); };

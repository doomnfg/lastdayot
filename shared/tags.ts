import { addStack, HOTBAR } from './inventory.ts';
import { item } from './items.ts';
import type { ItemDef } from './items.ts';
import { BUILDS } from './recipes.ts';
import type { Building, SaveData } from './save.ts';
import { storageMul } from './stock.ts';

/** 儲物箱標籤：名稱與要收的種類 */
export type Kind = ItemDef['cat'];
export interface BoxTag { name?: string; take?: Kind[] }
export const KINDS: Record<Kind, string> = { 武器: '🗡️', 工具: '⛏️', 彈藥: '🔸', 防具: '🛡️', 醫療: '🩹', 食物: '🍖', 材料: '🪵', 書籍: '📘', 貨幣: '🪙' };
export const KIND_IDS = Object.keys(KINDS) as Kind[];
export const TAG_NAME = 8;
/** 名稱會畫在畫面上，去掉控制字元與網頁符號 */
export const cleanTag = (v: string) => Array.from(v.replace(/[\p{Cc}\p{Cf}<>&"'`]/gu, '').trim()).slice(0, TAG_NAME).join('').trim();
export const canTag = (b: Building) => !!BUILDS[b.t].storage && !!b.box;
export const tagTitle = (b: Building) => b.tag?.name || (b.tag?.take?.length ? b.tag.take.length > 3 ? '多種物品' : b.tag.take.join('・') : '');
export function setTag(b: Building, name: string, take: Kind[]) {
  const t: BoxTag = {}, n = cleanTag(name), list = KIND_IDS.filter((k) => take.includes(k));
  if (n) t.name = n;
  if (list.length) t.take = list;
  if (n || list.length) b.tag = t; else delete b.tag;
}
/** 這種物品該放哪些箱子：有指定種類的優先，其次是已經放著同一種物品、又沒有指定種類的 */
export function boxesFor(s: SaveData, id: string): Building[] {
  const cat = item(id).cat, all = s.builds.filter(canTag), has = (b: Building) => b.box!.some((x) => x?.id === id);
  const mine = all.filter((b) => b.tag?.take?.includes(cat)), same = all.filter((b) => !b.tag?.take?.length && has(b));
  return [...mine.filter(has), ...mine.filter((b) => !has(b)), ...same];
}
export interface Dealt { /** 放進各箱的件數 */ to: { b: Building; n: number }[]; moved: number; /** 有對應的箱子但放不下 */ full: number }
/** 把背包裡的物品分送到對應的箱子；快捷欄與鎖定的物品不動 */
export function dealOut(s: SaveData): Dealt {
  const got = new Map<Building, number>(), out: Dealt = { to: [], moved: 0, full: 0 };
  for (let i = HOTBAR; i < s.inv.length; i++) {
    const st = s.inv[i];
    if (!st || st.k) continue;
    const list = boxesFor(s, st.id);
    let left = st.n;
    for (const b of list) {
      if (!left) break;
      const rest = addStack(b.box!, { ...st, n: left }, storageMul(b));
      if (rest < left) got.set(b, (got.get(b) ?? 0) + left - rest);
      left = rest;
    }
    out.moved += st.n - left;
    if (left && list.length) out.full += left;
    if (left) st.n = left; else s.inv[i] = null;
  }
  out.to = [...got].map(([b, n]) => ({ b, n }));
  return out;
}
export const validTag = (b: { t: unknown; box?: unknown; tag?: unknown }): boolean => {
  const t = b.tag as BoxTag | undefined;
  if (t === undefined) return true;
  if (typeof t !== 'object' || t === null || !BUILDS[b.t as Building['t']].storage || !b.box) return false;
  return (t.name === undefined || (typeof t.name === 'string' && !!t.name && cleanTag(t.name) === t.name))
    && (t.take === undefined || (Array.isArray(t.take) && t.take.length > 0 && new Set(t.take).size === t.take.length && t.take.every((k) => typeof k === 'string' && Object.hasOwn(KINDS, k))));
};

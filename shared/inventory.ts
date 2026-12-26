import { item, EQUIP_ORDER, isItem, ITEMS, LEFT, RIGHT } from './items.ts';
import type { ItemDef } from './items.ts';
import { BAG_STEP, validForge } from './forge.ts';
import { validMods } from './mods.ts';
import { affix, validAffix } from './affix.ts';
import { enchantName, validEnchant } from './enchant.ts';
import { validGems } from './gem.ts';
import type { Cost } from './recipes.ts';

/** d：剩餘耐久；m：已加裝的武器配件；u：強化等級；a：稀有武器的詞綴；k：已鎖定，不能丟棄或放進箱子；h：寶石孔數；g：已鑲嵌的寶石 */
export interface Stack { id: string; n: number; d?: number; m?: string[]; u?: number; a?: string[]; k?: 1; h?: number; g?: string[]; /** 附魔 */ e?: string }
export type Slot = Stack | null;
export const BASE_SLOTS = 15;
export const HOTBAR = 6;
export const LOCKED = '物品已鎖定，請先解鎖';

export const count = (s: Slot[], id: string) => s.reduce((a, x) => a + (x?.id === id ? x.n : 0), 0);
export const newStack = (id: string, n = 1): Stack => {
  const d = item(id).dur;
  return d ? { id, n, d } : { id, n };
};

/** 單格上限；mul 為升級儲物箱的倍率，本來就不能堆疊的物品維持 1 */
export const maxStack = (id: string, mul = 1) => { const n = item(id).stack; return n > 1 ? n * mul : 1; };
/** 放入物品，回傳放不下的數量 */
export function addStack(slots: Slot[], st: Stack, mul = 1): number {
  const cap = maxStack(st.id, mul);
  let left = st.n;
  if (st.d === undefined) {
    for (const s of slots) {
      if (!left) return 0;
      if (s && s.id === st.id && s.n < cap) {
        const m = Math.min(left, cap - s.n);
        s.n += m; left -= m;
      }
    }
  }
  for (let i = 0; i < slots.length && left; i++) {
    if (slots[i]) continue;
    const m = Math.min(left, cap);
    const { k: _, ...free } = st; // 換了地方就不再鎖定
    slots[i] = { ...free, n: m };
    left -= m;
  }
  return left;
}
/** 還能放入多少個指定物品 */
export const roomFor = (slots: Slot[], id: string, mul = 1) => slots.reduce((a, s) => a + (!s ? maxStack(id, mul) : s.id === id && s.d === undefined ? Math.max(0, maxStack(id, mul) - s.n) : 0), 0);
export const addItem = (slots: Slot[], id: string, n = 1, mul = 1) => addStack(slots, newStack(id, n), mul);

/** 把放大的堆疊拆成一般大小，供掉落在地上時使用 */
export const splitStacks = (slots: Slot[]): Slot[] => slots.flatMap((s) => {
  if (!s) return [];
  const cap = maxStack(s.id), out: Slot[] = [];
  for (let n = s.n; n > 0; n -= cap) out.push({ ...s, n: Math.min(n, cap) });
  return out;
});

export const hasCost = (slots: Slot[], cost: Cost, times = 1) =>
  Object.entries(cost).every(([id, n]) => count(slots, id) >= n * times);

export function removeItem(slots: Slot[], id: string, n: number): boolean {
  if (count(slots, id) < n) return false;
  for (let i = slots.length - 1; i >= 0 && n; i--) {
    const s = slots[i];
    if (s?.id !== id) continue;
    const m = Math.min(n, s.n);
    s.n -= m; n -= m;
    if (!s.n) slots[i] = null;
  }
  return true;
}
export function payCost(slots: Slot[], cost: Cost, times = 1): boolean {
  if (!hasCost(slots, cost, times)) return false;
  for (const [id, n] of Object.entries(cost)) removeItem(slots, id, n * times);
  return true;
}

/** 物品可裝備的部位；武器與工具一律拿在右手 */
export const slotOf = (id: string) => item(id).equip ?? (item(id).weapon ? 'right' : undefined);
/** 生效中的左手裝備；右手拿雙手武器時沒有 */
export const offhand = (equip: Slot[]): Slot => (equip[RIGHT] && item(equip[RIGHT].id).twoHanded ? null : equip[LEFT] ?? null);
export interface Carry { inv: Slot[]; equip: Slot[] }
/** 背包的堆疊倍率；異次元背包沒有上限 */
export const bagMul = (c: Pick<Carry, 'equip'>) => (c.equip[3] && item(c.equip[3].id).endless ? Infinity : 1);
/** 放進玩家的背包，回傳放不下的數量 */
export const giveItem = (c: Carry, id: string, n = 1) => addItem(c.inv, id, n, bagMul(c));
/** pet：寵物裝備格，由 petgear.ts 處理，不經過 moveSlot */
export interface Ref { c: 'inv' | 'equip' | 'box' | 'pet'; i: number }
export const capacity = (c: Carry) => BASE_SLOTS + (c.equip[3] ? (item(c.equip[3].id).slots ?? 0) + (c.equip[3].u ?? 0) * BAG_STEP : 0);

/** 背包改變後調整格數，並把超過單格上限的疊拆開；放不下時回傳 false 且不變動 */
function resize(c: Carry): boolean {
  const cap = capacity(c), mul = bagMul(c), over = (s: Slot) => !!s && s.n > maxStack(s.id, mul);
  if (c.inv.length <= cap && !c.inv.some(over)) {
    while (c.inv.length < cap) c.inv.push(null);
    return true;
  }
  const keep: Slot[] = Array.from({ length: cap }, (_, i) => c.inv[i] ?? null), rest = c.inv.slice(cap);
  keep.forEach((s, i) => {
    if (!s || !over(s)) return;
    const max = maxStack(s.id, mul);
    keep[i] = { ...s, n: max }; rest.push({ ...s, n: s.n - max });
  });
  for (const s of rest) for (let n = s?.n ?? 0; s && n > 0;) {
    const free = keep.indexOf(null), m = Math.min(n, maxStack(s.id, mul));
    if (free < 0) return false;
    keep[free] = { ...s, n: m }; n -= m;
  }
  c.inv.splice(0, c.inv.length, ...keep);
  return true;
}

/** 移動、合併或交換兩格；mul 為箱子的堆疊倍率。成功回傳 null，失敗回傳原因 */
export function moveSlot(c: Carry, box: Slot[] | null, from: Ref, to: Ref, amount?: number, mul = 1): string | null {
  const arr = (r: Ref) => (r.c === 'inv' ? c.inv : r.c === 'equip' ? c.equip : box);
  const A = arr(from), B = arr(to);
  if (!A || !B || from.i < 0 || to.i < 0 || from.i >= A.length || to.i >= B.length) return '無效的位置';
  if (A === B && from.i === to.i) return null;
  const a = A[from.i], b = B[to.i];
  if (!a) return '沒有物品';
  if ((to.c === 'box' && a.k) || (from.c === 'box' && b?.k && b.id !== a.id)) return LOCKED;
  const fits = (s: Slot, r: Ref) => r.c !== 'equip' || !s || slotOf(s.id) === EQUIP_ORDER[r.i];
  if (!fits(a, to)) return '這個部位不能裝備此物品';
  const cap = (id: string, r: Ref) => maxStack(id, r.c === 'box' ? mul : r.c === 'inv' ? bagMul(c) : 1);
  if (b && b.id === a.id && a.d === undefined && item(a.id).stack > 1) {
    const m = Math.min(amount ?? a.n, a.n, cap(a.id, to) - b.n);
    b.n += m; a.n -= m;
    if (!a.n) A[from.i] = null;
    return null;
  }
  const part = Math.min(amount ?? a.n, cap(a.id, to));
  if (part < a.n) { // 只搬一部分：指定數量，或目標格放不下整疊
    if (b) return amount === undefined ? '數量太多，無法交換' : '目標格已有物品';
    B[to.i] = { ...a, n: part };
    a.n -= part;
    return null;
  }
  if (!fits(b, from)) return '無法交換';
  if (b && b.n > cap(b.id, from)) return '數量太多，無法交換';
  A[from.i] = b; B[to.i] = a;
  if (!resize(c)) {
    A[from.i] = a; B[to.i] = b;
    return '背包太滿，請先清出空間';
  }
  if (to.c === 'equip' && to.i === 3 && bagMul(c) > 1) mergeAll(c.inv);
  return null;
}
/** 直接把身上的背包換成另一個；格數不夠時回傳 false 且不變動 */
export function swapBag(c: Carry, st: Stack): boolean {
  const old = c.equip[3] ?? null; c.equip[3] = st;
  if (!resize(c)) { c.equip[3] = old; return false; }
  if (bagMul(c) > 1) mergeAll(c.inv);
  return true;
}
/** 穿上異次元背包時，把同類物品併成一疊 */
function mergeAll(inv: Slot[]) {
  const first = new Map<string, Stack>();
  inv.forEach((s, i) => {
    if (!s || maxStack(s.id) === 1) return;
    const f = first.get(s.id);
    if (f) { f.n += s.n; if (s.k) f.k = 1; inv[i] = null; } else first.set(s.id, s);
  });
}

/** 整疊快速轉移 */
export function quickMove(src: Slot[], i: number, dst: Slot[], mul = 1): boolean {
  const s = src[i];
  if (!s || s.k) return false;
  const left = addStack(dst, s, mul);
  if (left === s.n) return false;
  if (left) s.n = left; else src[i] = null;
  return true;
}

const CAT_ORDER: ItemDef['cat'][] = ['武器', '工具', '彈藥', '防具', '醫療', '食物', '材料', '書籍', '貨幣'];
const ITEM_ORDER = new Map(Object.keys(ITEMS).map((id, i) => [id, i]));
/** 整理：合併同類物品，依種類排序，空格集中到最後。直接修改原陣列 */
export function sortSlots(slots: Slot[], mul = 1) {
  const rank = (s: Stack) => CAT_ORDER.indexOf(item(s.id).cat) * 1000 + ITEM_ORDER.get(s.id)!;
  const list = slots.filter((s) => s !== null).sort((a, b) => rank(a) - rank(b) || (b.u ?? 0) - (a.u ?? 0) || (b.a?.length ?? 0) - (a.a?.length ?? 0) || (b.d ?? 0) - (a.d ?? 0));
  const out: Slot[] = slots.map(() => null);
  for (const s of list) addStack(out, s, mul);
  slots.splice(0, slots.length, ...out);
}

/** 整理背包：快捷欄與鎖定的格子留在原位，其餘依種類排序 */
export function sortBag(inv: Slot[], mul = 1) {
  const at = inv.flatMap((s, i) => (i < HOTBAR || s?.k ? [] : [i])), list = at.map((i) => inv[i]);
  sortSlots(list, mul);
  at.forEach((i, j) => { inv[i] = list[j]; });
}

/** 背包篩選的分類；「其他」為未列出的種類 */
export const BAG_TABS: Record<string, ItemDef['cat'][]> = { 武器: ['武器', '彈藥'], 防具: ['防具'], 工具: ['工具'], 補給: ['食物', '醫療'], 材料: ['材料'], 其他: ['書籍', '貨幣'] };
/** 物品是否符合搜尋文字與分類；文字比對名稱、種類與詞綴 */
export function matches(s: Stack, text: string, tab = ''): boolean {
  const d = item(s.id), q = text.trim().toLowerCase();
  if (tab && !BAG_TABS[tab]?.includes(d.cat)) return false;
  return !q || [d.name, d.cat, ...(s.a ?? []).map((a) => affix(a).name), ...(s.e ? [enchantName(s.e), '附魔'] : [])].some((x) => x.toLowerCase().includes(q));
}

/** 把背包中符合搜尋與分類的物品全部放進箱子；鎖定的不動，放不下的留在原位 */
export function stowMatches(inv: Slot[], box: Slot[], text: string, tab: string, mul = 1): { moved: number; left: number } {
  let moved = 0, left = 0;
  inv.forEach((s, i) => { if (!s || s.k || !matches(s, text, tab)) return; const n = s.n; quickMove(inv, i, box, mul); const rest = inv[i]?.n ?? 0; moved += n - rest; left += rest; });
  return { moved, left };
}
/** 消耗耐久；損壞時移除並回傳 true */
export function wear(slots: Slot[], i: number, by = 1): boolean {
  const s = slots[i];
  if (!s || s.d === undefined) return false;
  s.d -= by;
  if (s.d > 0) return false;
  slots[i] = null;
  return true;
}

export function validSlot(s: unknown, mul = 1): s is Slot {
  if (s === null) return true;
  const x = s as Stack;
  if (typeof x !== 'object' || !isItem(x.id) || !Number.isInteger(x.n) || x.n < 1) return false;
  const def = item(x.id);
  if ((x.k !== undefined && x.k !== 1) || x.n > maxStack(x.id, mul) || !validMods(x.id, x.m) || !validForge(x.id, x.u) || !validAffix(x.id, x.a) || !validGems(x.id, x.h, x.g) || !validEnchant(x.id, x.e)) return false;
  return def.dur ? typeof x.d === 'number' && x.d > 0 && x.d <= def.dur : x.d === undefined;
}

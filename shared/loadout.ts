import { validEnchant } from './enchant.ts';
import { FORGE_MAX } from './forge.ts';
import { EQUIP_LENS, EQUIP_ORDER, isItem } from './items.ts';
import { slotOf } from './inventory.ts';
import type { Slot, Stack } from './inventory.ts';
import type { SaveData } from './save.ts';
import { sources } from './stock.ts';

/** 裝備預設組：記住身上的裝備，一鍵換回來。背包不列入，避免換裝時東西放不下 */
export const SETS = 3;
const BAG = EQUIP_ORDER.indexOf('bag');
/** 記住物品種類與強化、詞綴，用來分辨同名的裝備 */
export interface Want { id: string; u?: number; a?: string[]; e?: string }
export type Loadout = (Want | null)[];
const note = (s: Slot, i: number): Want | null => (!s || i === BAG ? null : { id: s.id, ...(s.u ? { u: s.u } : {}), ...(s.a?.length ? { a: [...s.a] } : {}), ...(s.e ? { e: s.e } : {}) });
/** 目前身上裝備的清單 */
export const wornNow = (s: SaveData): Loadout => s.equip.map(note);
export function saveSet(s: SaveData, i: number) {
  const list = Array.from({ length: SETS }, (_, k) => s.sets?.[k] ?? null);
  list[i] = wornNow(s);
  s.sets = list;
}
/** 相符程度：同名必要，強化與詞綴愈接近愈優先，再來是剩餘耐久 */
const match = (w: Want, s: Stack) => (s.id !== w.id ? -1 : ((s.u ?? 0) === (w.u ?? 0) ? 4e6 : 0) + ((s.a ?? []).join() === (w.a ?? []).join() ? 2e6 : 0) + (!w.e || w.e === s.e ? 2e6 : 0) + (s.u ?? 0) * 1e5 + Math.min(9e4, s.d ?? 0));
const exact = (w: Want, s: Stack) => match(w, s) >= 8e6;
export interface Worn { /** 換上或卸下的件數 */ n: number; /** 找不到的裝備 */ lack: string[]; /** 背包滿了，沒能卸下 */ full: boolean }
/** 換上預設組；從背包拿，在避難所（或已租倉庫的村莊）也會從箱櫃拿。換下的裝備放回原來的那一格 */
export const wearSet = (s: SaveData, i: number): Worn | null => (s.sets?.[i] ? wearList(s, s.sets[i]!) : null);
export function wearList(s: SaveData, set: Loadout): Worn {
  const out: Worn = { n: 0, lack: [], full: false };
  const free = (): number => s.inv.indexOf(null);
  set.forEach((w, k) => {
    if (k === BAG) return;
    const now = s.equip[k];
    if (!w) {
      if (!now) return;
      const at = free();
      if (at < 0) { out.full = true; return; }
      s.inv[at] = now; s.equip[k] = null; out.n++;
      return;
    }
    if (now && exact(w, now)) return;
    let best: { slots: Slot[]; at: number; v: number } | null = null;
    for (const slots of sources(s)) slots.forEach((x, at) => { const v = x && x.n === 1 ? match(w, x) : -1; if (v >= 0 && v > (best?.v ?? -1)) best = { slots, at, v }; });
    const hit = best as { slots: Slot[]; at: number; v: number } | null;
    // 已經拿著同名裝備時，只換成更相符的
    if (!hit || (now && match(w, now) >= hit.v)) { if (!now || now.id !== w.id) out.lack.push(w.id); return; }
    let back = { slots: hit.slots, at: hit.at };
    const got = hit.slots[hit.at]!;
    if (now?.k && hit.slots !== s.inv) { // 鎖定的裝備不能放進箱子
      const at = free();
      if (at < 0) { out.full = true; return; }
      back = { slots: s.inv, at }; hit.slots[hit.at] = null;
    }
    back.slots[back.at] = now; s.equip[k] = got; out.n++;
  });
  return out;
}
export function validSets(x: unknown): boolean {
  if (!Array.isArray(x) || x.length > SETS) return false;
  return x.every((set) => set === null || validLoadout(set));
}
export const validLoadout = (set: unknown): boolean => (Array.isArray(set) && set.length > 4 && EQUIP_LENS.includes(set.length) && set.every((w, i) => w === null || (typeof w === 'object' && isItem(w.id) && slotOf(w.id) === EQUIP_ORDER[i]
    && (w.u === undefined || (Number.isInteger(w.u) && w.u >= 0 && w.u <= FORGE_MAX)) && validEnchant(w.id, w.e) && (w.a === undefined || (Array.isArray(w.a) && w.a.length <= 6 && w.a.every((a: unknown) => typeof a === 'string' && a.length < 24))))));

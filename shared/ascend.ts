import { canUpgrade, FORGE_MAX, SMITH_MAX } from './forge.ts';
import type { Slot, Stack } from './inventory.ts';
import { count, removeItem } from './inventory.ts';
import type { SaveData } from './save.ts';

/** 神秘的異界強化卷軸：鐵匠到 +3 為止，再往上只能靠它。只在友克鑫拍賣會出現 */
export const RUNE = 'star_scroll';
/** 只能從拍賣會取得的東西：不能放進密語獎勵 */
export const AUCTION_ONLY = new Set<string>([RUNE]);
/** 不能使用的原因；可以時回傳 null */
export function ascendLock(st: Slot): string | null {
  if (!st || !canUpgrade(st.id)) return '只能用在武器、防具與盾牌';
  const u = st.u ?? 0;
  return u >= FORGE_MAX ? `已達最高 +${FORGE_MAX}` : u < SMITH_MAX ? `要先由鐵匠強化到 +${SMITH_MAX}` : null;
}
export interface Mark { c: 'equip' | 'inv'; i: number; st: Stack }
/** 身上可以使用卷軸的裝備，裝備中的排前面 */
export const ascendable = (s: SaveData): Mark[] => (['equip', 'inv'] as const).flatMap((c) => s[c].flatMap((st, i) => (st && !ascendLock(st) ? [{ c, i, st }] : [])));
/** 一張升一級，必定成功 */
export function ascend(s: SaveData, c: Mark['c'], i: number): string | null {
  const st = s[c][i] ?? null, why = ascendLock(st); if (why || !st) return why;
  if (!count(s.inv, RUNE) || !removeItem(s.inv, RUNE, 1)) return '背包裡沒有卷軸';
  st.u = (st.u ?? 0) + 1; return null;
}

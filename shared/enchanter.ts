import { SPOTS } from './townmap.ts';
import { ENCHANT_MAX, enchantsFor, splitEnchant } from './enchant.ts';
import type { EnchantId } from './enchant.ts';
import type { Slot } from './inventory.ts';
import type { Cost } from './recipes.ts';
import { hourOf } from './rules.ts';
import type { SaveData } from './save.ts';
import { pay } from './stock.ts';
import { priceOf, RANKS, repRank, villageDay } from './village.ts';
import { rng } from './worldgen.ts';

/** 附魔師薇拉：鐵匠馬卡斯的老朋友，每三天中隨機挑一天來河谷村 */
export const ENCHANTER = { name: '薇拉', open: 8, close: 22, every: 3, ...SPOTS.vera };
const comes = (day: number) => { const k = Math.floor(day / ENCHANTER.every); return day === k * ENCHANTER.every + Math.floor(rng(k * 9173 + 29)() * ENCHANTER.every); };
export const enchanterHere = (s: SaveData) => { const h = hourOf(s.time); return comes(villageDay(s)) && h >= ENCHANTER.open && h < ENCHANTER.close; };
/** 距離下次來訪幾天；0 代表今天會來或正在村裡 */
export function enchanterIn(s: SaveData): number {
  const day = villageDay(s), h = hourOf(s.time), gone = h >= ENCHANTER.close || h < 6; // 6:00 換日，凌晨仍算前一天
  let n = gone ? 1 : 0;
  while (!comes(day + n)) n++;
  return n;
}

/** 升到各級的費用，以及需要的聲望等級；必定成功 */
export const ENCHANT_COST: Cost[] = [{ token: 40, parts: 4 }, { token: 100, parts: 8, blueprint: 1 }, { token: 220, parts: 14, blueprint: 3 }];
/** 換成另一種附魔，等級不變 */
export const SWAP_COST: Cost = { token: 50, parts: 4 };
const NEED = [0, 1, 2];
/** 這件裝備選擇某種附魔後會變成什麼；已經滿級時為 null */
export function nextEnchant(st: Slot, k: EnchantId): string | null {
  const now = splitEnchant(st?.e);
  return !now ? `${k}1` : now.k !== k ? `${k}${now.lv}` : now.lv < ENCHANT_MAX ? `${k}${now.lv + 1}` : null;
}
export function enchantCost(s: SaveData, st: Slot, k: EnchantId): Cost {
  const now = splitEnchant(st?.e), c = now && now.k !== k ? SWAP_COST : ENCHANT_COST[Math.min(now?.lv ?? 0, ENCHANT_MAX - 1)];
  return { ...c, token: priceOf(s, c.token!, 'smith') };
}
/** 目前不能附魔的原因；材料不足不算在內 */
export function enchantLock(s: SaveData, st: Slot, k: EnchantId): string | null {
  if (!st || !enchantsFor(st.id).includes(k)) return '這件裝備不適合這種附魔';
  const now = splitEnchant(st.e);
  if (now && now.k !== k) return null;
  const lv = now?.lv ?? 0;
  return lv >= ENCHANT_MAX ? '已達最高等級' : repRank(s) < NEED[lv] ? `需要聲望「${RANKS[NEED[lv]].name}」` : null;
}
export function enchant(s: SaveData, st: Slot, k: EnchantId): string | null {
  const err = enchanterHere(s) ? enchantLock(s, st, k) : '薇拉已經離開村莊了';
  if (err || !st) return err;
  const to = nextEnchant(st, k)!;
  if (!pay(s, enchantCost(s, st, k))) return '材料不足';
  st.e = to;
  return null;
}

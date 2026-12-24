import { giveItem } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { REALMS } from './realm.ts';
import type { RealmId } from './realm.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { canPay, pay, snapshot } from './stock.ts';
import { priceOf, villageDay } from './village.ts';
import { irand, rng } from './worldgen.ts';

/** 萬界交易：墨白每天帶四個世界的客人來，用珍品換這裡很普通的東西 */
export const TRADER = { name: '墨白', x: 4.2, z: 8.6 };
export interface CrossDeal { w: RealmId; why: string; want: Cost; get: ItemId; n: number; stock: number }
export interface CrossLog { day: number; used: number[]; total: number }
/** 各世界想要的普通材料：[物品, 最少, 最多, 客人說的理由] */
const WANTS: Record<RealmId, [ItemId, number, number, string][]> = {
  xian: [['tape', 4, 7, '「這卷軸黏性驚人，本門法寶裂了正好用上。」'], ['soda', 4, 6, '「此靈液入口生雷，長老喝了連打三個嗝，直呼突破。」'], ['charcoal', 12, 18, '「上好的丹炭！煉丹房催了三天。」'], ['nails', 20, 30, '「百發飛針，暗器堂全包了。」'], ['cloth', 14, 20, '「弟子的道袍破得不像話。」']],
  war: [['canned', 5, 8, '「鐵皮裡封著肉，放三年不壞？全軍的糧草有救了！」'], ['rope', 6, 10, '「攻城梯正缺這個。」'], ['bandage', 5, 8, '「這麼白淨的布，傷兵有福。」'], ['wood', 30, 45, '「箭桿、拒馬、營火，有多少收多少。」'], ['leather', 6, 9, '「皮甲補丁，越厚越好。」']],
  dead: [['berries', 15, 25, '「活著的時候……最喜歡這個味道。」'], ['water', 6, 9, '「渴了三百年。」'], ['cloth', 14, 20, '「裹屍布該換新的了。」'], ['carrot', 8, 12, '「骨馬也想嚐嚐鮮。」'], ['stone', 30, 45, '「墓碑，要刻名字用。」']],
  ember: [['wood', 30, 45, '「凜冬將至，每一根柴都是命。」'], ['cooked_meat', 8, 12, '「龍不吃生的。別問我為什麼知道。」'], ['hide', 10, 16, '「守夜人的斗篷又不夠了。」'], ['iron_bar', 8, 12, '「學士說這種鐵沒有雜質。」'], ['fiber', 25, 35, '「編成繩梯，翻牆用。」']],
};
/** 各世界的丹藥 */
export const PILL: Record<RealmId, ItemId> = { xian: 'pill_spirit', war: 'pill_power', dead: 'pill_soul', ember: 'pill_guard' };
const WORLDS4 = Object.keys(REALMS) as RealmId[];
export const DEALS = WORLDS4.length;

/** 某天的四筆交易：每個世界一筆，其中一筆是稀有貨 */
export function dealsOf(day: number): CrossDeal[] {
  const R = rng(day * 4513 + 77), rare = Math.floor(R() * DEALS), arms = R() < 0.35;
  return WORLDS4.map((w, i) => {
    const list = WANTS[w], a = list[Math.floor(R() * list.length)], want: Record<string, number> = { [a[0]]: irand(R, a[1], a[2]) };
    if (i !== rare) return { w, why: a[3], want, get: PILL[w], n: 1, stock: 2 };
    // 稀有貨：要的量多一倍，再加一種
    const b = list.filter((x) => x !== a)[Math.floor(R() * (list.length - 1))];
    const k = arms ? 4 : 2; want[a[0]] *= k; want[b[0]] = irand(R, b[1], b[2]) * k; if (arms) want.token = 120;
    return { w, why: a[3], want, get: arms ? REALMS[w].gear as ItemId : 'gene1', n: 1, stock: 1 };
  });
}
export const crossLog = (s: SaveData): CrossLog => { const day = villageDay(s); return s.cross?.day === day ? s.cross : { day, used: Array(DEALS).fill(0), total: s.cross?.total ?? 0 }; };
export const crossLeft = (s: SaveData, i: number) => dealsOf(villageDay(s))[i].stock - crossLog(s).used[i];
/** 代幣的部分享有聲望折扣 */
export const crossCost = (s: SaveData, d: CrossDeal): Cost => (d.want.token ? { ...d.want, token: priceOf(s, d.want.token) } : d.want);
export function crossTrade(s: SaveData, i: number): string | null {
  const d = dealsOf(villageDay(s))[i];
  if (!d) return '沒有這筆交易';
  if (crossLeft(s, i) <= 0) return '這位客人今天換夠了';
  const c = crossCost(s, d);
  if (!canPay(s, c)) return '材料不足';
  const undo = snapshot(s), log = crossLog(s); pay(s, c);
  if (giveItem(s, d.get, d.n)) { undo(); return '背包已滿'; }
  log.used[i]++; log.total++; s.cross = log;
  return null;
}
export const crossText = (d: CrossDeal) => `${item(d.get).name}${d.n > 1 ? ` ×${d.n}` : ''}`;
const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
export const validCross = (x: unknown) => { const c = x as CrossLog; return typeof c === 'object' && c !== null && int(c.day, 0, 1e7) && int(c.total, 0, 1e7) && Array.isArray(c.used) && c.used.length === DEALS && c.used.every((n) => int(n, 0, 9)); };

import { SPOTS } from './townmap.ts';
import { affix, rollAffix } from './affix.ts';
import { addStack, giveItem, newStack } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { REALMS } from './realm.ts';
import type { RealmId } from './realm.ts';
import { RECIPES } from './recipes.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { SETS } from './sets.ts';
import { canPay, pay, snapshot } from './stock.ts';
import { priceOf, villageDay } from './village.ts';
import { irand, rng } from './worldgen.ts';

/** 萬界交易：墨白每天帶四個世界的客人來，用珍品換這裡很普通的東西 */
export const TRADER = { name: '墨白', ...SPOTS.cross };
export interface CrossDeal { /** 一般交換、武器或防具 */ kind: 'swap' | 'arm' | 'wear'; /** 武器附帶的詞綴 */ a?: string[]; w: RealmId; why: string; want: Cost; get: ItemId; n: number; stock: number }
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
/** 每天的交易筆數：四位客人各一筆，再加 2 把武器與 2 件防具 */
export const DEALS = WORLDS4.length * 2;
/** 裝備的代幣價；防具依身體與其他部位分開 */
const GEAR_TOKEN = { arm: 360, body: 360, wear: 220, rare: 300 }, ARM_SHARD = 6, WEAR_SHARD = 2;
/** 某天的裝備：兩個世界帶武器、另外兩個帶防具。防具的結晶是自己製作的 WEAR_SHARD 倍，分解賺不回來 */
function gearOn(day: number, skip?: RealmId): CrossDeal[] {
  const R = rng(day * 7919 + 131), order = [...WORLDS4];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  if (skip) { order.splice(order.indexOf(skip), 1); order.push(skip); } // 稀有貨已經是這個世界的武器，改帶防具
  return order.map((w, i): CrossDeal => {
    const list = WANTS[w], a = list[Math.floor(R() * list.length)], amount = irand(R, a[1], a[2]);
    if (i < 2) { const get = REALMS[w].gear as ItemId; return { kind: 'arm', w, why: a[3], want: { [a[0]]: amount * 4, rift_shard: ARM_SHARD, token: GEAR_TOKEN.arm }, get, n: 1, stock: 1, a: rollAffix(get, R, 1) }; }
    const part = Math.floor(R() * SETS[w].parts.length), get = SETS[w].parts[part] as ItemId, shard = RECIPES.find((r) => r.out === get)!.cost.rift_shard ?? 2;
    return { kind: 'wear', w, why: a[3], want: { [a[0]]: amount * 3, rift_shard: shard * WEAR_SHARD, token: part === 1 ? GEAR_TOKEN.body : GEAR_TOKEN.wear }, get, n: 1, stock: 1 };
  });
}

/** 某天的全部交易：先是每個世界一筆（其中一筆是稀有貨），再來是武器與防具 */
export function dealsOf(day: number): CrossDeal[] {
  const R = rng(day * 4513 + 77), rare = Math.floor(R() * WORLDS4.length), arms = R() < 0.35;
  const swaps = WORLDS4.map((w, i): CrossDeal => {
    const list = WANTS[w], a = list[Math.floor(R() * list.length)], want: Record<string, number> = { [a[0]]: irand(R, a[1], a[2]) };
    if (i !== rare) return { kind: 'swap', w, why: a[3], want, get: PILL[w], n: 1, stock: 2 };
    // 稀有貨：要的量多一倍，再加一種
    const b = list.filter((x) => x !== a)[Math.floor(R() * (list.length - 1))];
    const k = arms ? 4 : 2; want[a[0]] *= k; want[b[0]] = irand(R, b[1], b[2]) * k; if (arms) want.token = GEAR_TOKEN.rare;
    return { kind: 'swap', w, why: a[3], want, get: arms ? REALMS[w].gear as ItemId : 'gene1', n: 1, stock: 1 };
  });
  return [...swaps, ...gearOn(day, arms ? WORLDS4[rare] : undefined)];
}
export const crossLog = (s: SaveData): CrossLog => { const day = villageDay(s); return s.cross?.day === day ? { ...s.cross, used: Array.from({ length: DEALS }, (_, i) => s.cross!.used[i] ?? 0) } : { day, used: Array(DEALS).fill(0), total: s.cross?.total ?? 0 }; };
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
  if (d.a ? addStack(s.inv, { ...newStack(d.get), a: d.a }) : giveItem(s, d.get, d.n)) { undo(); return '背包已滿'; }
  log.used[i]++; log.total++; s.cross = log;
  return null;
}
export const crossText = (d: CrossDeal) => `${d.a?.length ? `${d.a.map((x) => affix(x).name).join('')}・` : ''}${item(d.get).name}${d.n > 1 ? ` ×${d.n}` : ''}`;
const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
export const validCross = (x: unknown) => { const c = x as CrossLog; return typeof c === 'object' && c !== null && int(c.day, 0, 1e7) && int(c.total, 0, 1e7) && Array.isArray(c.used) && (c.used.length === DEALS || c.used.length === WORLDS4.length) && c.used.every((n) => int(n, 0, 9)); };

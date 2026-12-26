import { rollAffix } from './affix.ts';
import { valueOf } from './auction.ts';
import { isCharm } from './charms.ts';
import { isGem } from './gem.ts';
import { giveItem, newStack } from './inventory.ts';
import type { Stack } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, sources } from './stock.ts';
import { isWan, offersOf, priceOf, shopOpen, usedToday, useToday, villageDay, VIPS, vipOf, wanSpend } from './village.ts';
import { rng } from './worldgen.ts';

/** 萬寶閣：河谷城的雜貨店第三次投資後改建而成。日常貨單仍在 village.ts，這裡是珍寶櫃、鎮店之寶、高價收購與貴客禮 */
export const WAN = { /** 售價不低於拍賣會估價的倍率 */ floor: 1.2, /** 未打折的定價倍率 */ mark: 1.8, days: 7, /** 訂金比例 */ hold: 0.2, /** 收購價相對估價；一般收購約三成 */ buy: 0.36, sells: 12 };
export const weekOf = (s: SaveData) => Math.floor(villageDay(s) / WAN.days);
/** 這一期還剩幾天 */
export const weekLeft = (s: SaveData) => WAN.days - (villageDay(s) % WAN.days);

const GEMS2: ItemId[] = ['ruby2', 'emerald2', 'sapphire2', 'topaz2', 'amethyst2'];
const MATS: [ItemId, number][] = [['titan_bar', 6], ['meteor_bar', 4], ['rift_shard', 2], ['blueprint', 5], ['whetstone', 3]];
const TONICS: [ItemId, number][] = [['gene1', 1], ['gene2', 1], ['skill_book', 1]];
const PETS: ItemId[] = ['pet_vest', 'pet_plate', 'collar_claw', 'collar_swift', 'collar_heal', 'collar_ward'];
/** 不需要設計圖的裝備；槍械只有一般步槍 */
export const WARES: ItemId[] = ['rifle', 'cutlass', 'mallet', 'machete', 'harpoon', 'swat_vest', 'riot_shield', 'plate_vest', 'hazmat'];
/** 今天珍寶櫃的六件；重新載入結果相同 */
export function rareOf(day: number): Stack[] {
  const R = rng(day * 9341 + 77), one = <T>(a: readonly T[]) => a[Math.floor(R() * a.length)], mats = [...MATS], take = () => mats.splice(Math.floor(R() * mats.length), 1)[0], many = ([id, n]: [ItemId, number]): Stack => ({ ...newStack(id), n });
  const id = one(WARES), a = item(id).cat === '武器' ? rollAffix(id, R, 1 + Math.floor(R() * 2)) : [], gear: Stack = { ...newStack(id), ...(a.length ? { a } : {}), u: 1 + Math.floor(R() * 2) };
  return [newStack(one(GEMS2)), many(take()), many(take()), many(one(TONICS)), newStack(one(PETS)), gear];
}
/** 每七天換一件，照順序輪替 */
export const GRANDS: ItemId[] = ['egg_griffin', 'ruby3', 'azure_sword', 'gene3', 'sapphire3', 'army_halberd', 'egg_drake', 'emerald3', 'soul_scythe', 'topaz3', 'dragon_lance', 'amethyst3'];
export const grandOf = (week: number): Stack => { const id = GRANDS[week % GRANDS.length], a = item(id).cat === '武器' ? rollAffix(id, rng(week * 6547 + 13), 2) : []; return { ...newStack(id), ...(a.length ? { a } : {}) }; };
/** 折扣再多，也不會低於估價的 1.2 倍 */
export const tagPrice = (s: SaveData, st: Stack) => { const v = valueOf(st); return Math.max(Math.floor(v * WAN.floor) + 1, priceOf(s, v * WAN.mark, 'store')); };
const lock = (s: SaveData) => (!isWan(s) ? '雜貨店升為萬寶閣後開放' : shopOpen('store', s.time) ? null : '已經打烊了');
/** 放進空格；沒有空格時不收錢 */
function hand(s: SaveData, st: Stack, price: number): string | null {
  const undo = snapshot(s); if (!pay(s, { token: price })) return '金幣不足';
  if (item(st.id).stack > 1) { if (giveItem(s, st.id, st.n)) { undo(); return '背包已滿'; } return null; }
  const at = s.inv.indexOf(null); if (at < 0) { undo(); return '背包已滿'; } s.inv[at] = { ...st }; return null;
}
export const rareLeft = (s: SaveData, i: number) => !usedToday(s, `wan:${i}`);
export function buyRare(s: SaveData, i: number): string | null {
  const st = rareOf(villageDay(s))[i], why = lock(s); if (why) return why; if (!st) return '沒有這項商品'; if (!rareLeft(s, i)) return '今天已經買過了';
  const price = tagPrice(s, st), err = hand(s, st, price); if (err) return err; useToday(s, `wan:${i}`); wanSpend(s, price); return null;
}
// ---------- 鎮店之寶 ----------
/** 訂下的那一件：price 為講定的總價，paid 為已付的訂金 */
export interface Hold { k: number; price: number; paid: number }
export const holdOf = (s: SaveData): Hold | undefined => s.village.wan?.hold;
/** 訂單保留到下一期結束；過期後只能退回訂金 */
export const holdLate = (s: SaveData) => { const h = holdOf(s); return !!h && weekOf(s) > h.k + 1; };
export const grandLock = (s: SaveData): string | null => { const k = weekOf(s); return (s.village.wan?.got ?? -1) >= k ? '這一期已經買下' : holdOf(s)?.k === k ? '已經付了訂金' : null; };
export function buyGrand(s: SaveData): string | null {
  const why = lock(s) ?? grandLock(s); if (why) return why; const k = weekOf(s), st = grandOf(k), price = tagPrice(s, st), err = hand(s, st, price); if (err) return err;
  wanSpend(s, price); s.village.wan!.got = k; return null;
}
export const downOf = (price: number) => Math.ceil(price * WAN.hold);
export function reserve(s: SaveData): string | null {
  const why = lock(s) ?? grandLock(s) ?? (holdOf(s) ? '先處理上一張訂單' : null); if (why) return why; const k = weekOf(s), price = tagPrice(s, grandOf(k)), paid = downOf(price);
  if (!pay(s, { token: paid })) return '金幣不足'; s.village.wan!.hold = { k, price, paid }; return null;
}
/** 付清尾款 */
export function collectHold(s: SaveData): string | null {
  const h = holdOf(s), why = lock(s); if (why) return why; if (!h) return '沒有訂單'; if (holdLate(s)) return '保留期限過了，可以退回訂金';
  const err = hand(s, grandOf(h.k), h.price - h.paid); if (err) return err; const w = s.village.wan!; wanSpend(s, h.price); w.got = Math.max(w.got ?? 0, h.k); delete w.hold; return null;
}
/** 取消訂單，訂金全數退回 */
export function dropHold(s: SaveData): string | null {
  const h = holdOf(s), why = lock(s); if (why) return why; if (!h) return '沒有訂單'; const undo = snapshot(s); if (giveItem(s, 'token', h.paid)) { undo(); return '背包已滿'; } delete s.village.wan!.hold; return null;
}
// ---------- 高價收購 ----------
export interface Sale { key: string; st: Stack; price: number }
/** 裝備、寶石與未鑑定遺物；限定護身符、上鎖與穿在身上的不收 */
export const wanted = (x: Stack) => !x.k && !isCharm(x.id) && (isGem(x.id) || x.id === 'curio' || (!!item(x.id).dur && item(x.id).stack === 1 && item(x.id).equip !== 'bag')) && valueOf({ ...x, n: 1 }) > 0;
/** 診所固定販售的裝備，收購價不超過定價的一半，避免買來轉賣 */
let caps: Map<string, number> | null = null;
const capOf = (id: string) => (caps ??= new Map(offersOf('clinic', 0, 2).map((o) => [o.id, Math.floor((o.price / o.n) * 0.5)]))).get(id) ?? Infinity;
export const salePrice = (x: Stack) => Math.max(1, Math.min(capOf(x.id), Math.floor(valueOf({ ...x, n: 1 }) * WAN.buy)));
export const salesFor = (s: SaveData): Sale[] => sources(s).flatMap((l, a) => l.flatMap((x, i) => (x && wanted(x) ? [{ key: `${a}:${i}`, st: x, price: salePrice(x) }] : []))).sort((a, b) => b.price - a.price);
export const salesLeft = (s: SaveData) => WAN.sells - usedToday(s, 'wansell');
/** 一次賣一件；id 為畫面上看到的物品，避免格子變動後賣錯 */
export function sellWan(s: SaveData, key: string, id: string): string | null {
  const why = lock(s); if (why) return why; if (salesLeft(s) <= 0) return '今天收夠了';
  const x = salesFor(s).find((o) => o.key === key && o.st.id === id); if (!x) return '找不到這件東西';
  const undo = snapshot(s), [a, i] = key.split(':').map(Number), l = sources(s)[a]; if (x.st.n > 1) l[i] = { ...x.st, n: x.st.n - 1 }; else l[i] = null;
  if (giveItem(s, 'token', x.price)) { undo(); return '背包已滿'; } useToday(s, 'wansell'); return null;
}
// ---------- 貴客 ----------
/** 金卡每期一份，照順序輪替 */
export const GIFTS: [ItemId, number][] = [['repair_kit', 3], ['honey_cake', 2], ['medkit', 3], ['blueprint', 2], ['whetstone', 1], ['herb_salve', 3]];
export const giftOf = (s: SaveData) => GIFTS[weekOf(s) % GIFTS.length];
export const giftLock = (s: SaveData): string | null => lock(s) ?? (vipOf(s) < VIPS.length ? '金卡貴客才有' : (s.village.wan?.gift ?? -1) >= weekOf(s) ? '這一期領過了' : null);
export function takeGift(s: SaveData): string | null { const why = giftLock(s); if (why) return why; const undo = snapshot(s); if (giveItem(s, ...giftOf(s))) { undo(); return '背包已滿'; } s.village.wan!.gift = weekOf(s); return null; }

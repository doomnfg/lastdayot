import { payRest } from './put.ts';
import { MUT_IDS, MUTS } from './mutate.ts';
import { cure, WOUND_IDS, woundsOf } from './wounds.ts';
import { titleBonus } from './title.ts';
import { sagaPerk } from './saga.ts';
import { foeName } from './world.ts';
import { CREW_MAX, CREW_NAMES, humans } from './crew.ts';
import type { Job } from './crew.ts';
import { hasEnd } from './after.ts';
import { HEART_OFF, heartsOf } from './bond.ts';
import type { BondId } from './bond.ts';
import { hordeOf, HORDE_WAVES } from './events.ts';
import { giveItem } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { canAffix, rollAffix } from './affix.ts';
import { canUpgrade, FORGE_MAX, SMITH_END, SMITH_MAX } from './forge.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { questDay } from './quests.ts';
import type { Cost } from './recipes.ts';
import { hourOf, maxHp } from './rules.ts';
import type { SaveData, ZoneState } from './save.ts';
import { canPay, pay, snapshot, stock } from './stock.ts';
import { irand, rng, seaGap } from './worldgen.ts';
import type { GBox, World } from './worldgen.ts';
import { TIERS, townTier } from './growth.ts';
import { ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

export type ShopId = 'chief' | 'store' | 'smith' | 'clinic' | 'tavern';
/** open：營業時段；結束小於開始代表跨過午夜，沒有代表整天 */
export const SHOPS: Record<ShopId, { name: string; who: string; color: string; open?: [number, number] }> = {
  chief: { name: '村公所', who: '村長', color: '#ffe07a' },
  store: { name: '雜貨店', who: '雜貨商', color: '#8fe08a', open: [6, 20] },
  smith: { name: '鐵匠鋪', who: '鐵匠馬卡斯', color: '#ffab6b', open: [6, 20] },
  clinic: { name: '診所', who: '醫生', color: '#ff9d9d' },
  tavern: { name: '酒館', who: '酒館老闆', color: '#d5a8ff', open: [10, 2] },
};
export const SHOP_IDS = Object.keys(SHOPS) as ShopId[];
export const isShop = (k: string): k is ShopId => Object.hasOwn(SHOPS, k);
export function shopOpen(id: ShopId, t: number): boolean {
  const o = SHOPS[id].open, h = hourOf(t);
  return !o || (o[0] < o[1] ? h >= o[0] && h < o[1] : h >= o[0] || h < o[1]);
}

/** used：今天每筆交易、捐贈的次數；tip：打聽到的藏匿箱；intel：打聽到的屍潮方向 */
export interface Village {
  rep: number; day: number; used: Record<string, number>;
  story: number; on: boolean; prog: number;
  /** 防衛戰各難度最佳評分：0 未守住，1 到 4 對應 C 到 S */
  best?: number[];
  /** 各店鋪已投資的次數 */
  lv?: Partial<Record<ShopId, number>>;
  /** 建設基金的份數、已慶祝過的城鎮等級、銀行存款與神殿祝福 */
  fund?: number; tier?: number; bank?: { n: number; at: number }; bless?: { k: number; until: number; /** 0 微光（舊存檔沒有這一欄）到 3 神諭 */ lv?: number; /** 神諭守護已經擋過一次 */ used?: true };
  /** 神殿累計捐獻、拍賣會累計成交額 */ alms?: number; auc?: { sold: number; bought: number };
  /** 倉庫租到什麼時候 */
  depot?: number;
  /** 萬寶閣：累積消費、最後買下與領禮的期數、訂單、是否看過開張場景 */
  wan?: { spent: number; got?: number; gift?: number; hold?: { k: number; price: number; paid: number }; seen?: true };
  tip?: { z: ZoneId; id: number; open: boolean }; intel?: { next: number; side: number };
}
/** 拍賣會累計成交額：賣出與買進分開記，各自的上限 */
export const LEDGER_MAX = 1e7;
export const validLedger = (x: unknown) => { const a = x as { sold: number; bought: number } | null; return typeof a === 'object' && a !== null && [a.sold, a.bought].every((n) => Number.isInteger(n) && n >= 0 && n <= LEDGER_MAX); };
export const newVillage = (): Village => ({ rep: 0, day: 0, used: {}, story: 0, on: false, prog: 0 });

// ---------- 聲望 ----------
/** 每級折扣 5%；商品與強化上限也依此開放 */
export const RANKS: { name: string; need: number; perk: string }[] = [
  { name: '陌生人', need: 0, perk: '可購買基本物資' },
  { name: '熟面孔', need: 40, perk: '95 折、更多商品、可在酒館雇用幫手' },
  { name: '朋友', need: 110, perk: '9 折、更多商品、可強化到 +2' },
  { name: '夥伴', need: 220, perk: '85 折、武器配件、可強化到 +3' },
  { name: '村莊英雄', need: 380, perk: '8 折、技能書與頂級裝備' },
];
export const repRank = (s: SaveData) => RANKS.findLastIndex((r) => s.village.rep >= r.need);
const DISCOUNT = 0.05;
export const priceOf = (s: SaveData, base: number, shop?: BondId) => Math.max(1, Math.ceil(base * (1 - repRank(s) * DISCOUNT) * (1 - titleBonus(s, 'price')) * (sagaPerk(s, 'shops') ? 0.94 : 1) * heartOff(s, shop) * (hasEnd(s, 'raven:crown') ? 1.1 : 1) - 1e-9));
/** 好感與貴客折扣相加的上限 */
export const OFF_MAX = 0.2;
const heartOff = (s: SaveData, shop?: BondId) => 1 - Math.min(OFF_MAX, (shop ? heartsOf(s, shop) * HEART_OFF : 0) + (shop === 'store' ? vipOff(s) : 0));
/** 增加聲望；升級時回傳新的稱號 */
export function gainRep(s: SaveData, n: number): string | undefined {
  const was = repRank(s);
  s.village.rep += n;
  return repRank(s) > was ? RANKS[repRank(s)].name : undefined;
}

// ---------- 投資店鋪 ----------
/** 每級費用、需要的聲望等級與回饋的聲望 */
export const INVEST: { cost: Cost; rank: number; rep: number }[] = [
  { cost: { token: 40, plank: 20, brick: 10 }, rank: 1, rep: 20 },
  { cost: { token: 90, iron_bar: 15, brick: 25, parts: 5 }, rank: 3, rep: 35 },
];
/** 只有雜貨店能再投資第三次，改建成萬寶閣 */
export const WAN_LV = 3, WAN_NAME = '萬寶閣';
export const WAN_COST: { cost: Cost; rank: number; rep: number } = { cost: { token: 300, titan_bar: 10, plank: 40, brick: 40, cloth: 30 }, rank: 3, rep: 60 };
export const maxLv = (id: ShopId) => (id === 'store' ? WAN_LV : INVEST.length);
export const investOf = (id: ShopId, lv: number) => INVEST[lv] ?? (id === 'store' && lv === INVEST.length ? WAN_COST : undefined);
export const INVEST_PERK: Record<ShopId, [string, string, string?]> = {
  chief: ['每天可捐贈的物資增為 4 項', '每天可捐贈 5 項，防衛戰多 1 名弓手'],
  store: ['每天多 2 種防具或武器，每項收購 3 次', '每天多 4 種防具或武器，每項收購 4 次', '改建成萬寶閣：珍寶櫃、鎮店之寶、高價收購與貴客卡，日常貨品每樣多 1 份'],
  smith: ['修理半價，強化的金幣費用 −20%', '開放重鑄武器詞綴'],
  clinic: ['治療費 −30%，販售醫護帽與醫護手套', '治療費 −60%，販售醫護袍與醫護鞋'],
  tavern: ['每天可打聽兩次藏匿箱', '打聽與雇用的價格 −30%'],
};
export const shopLv = (s: SaveData, id: ShopId) => s.village.lv?.[id] ?? 0;
/** 目前不能投資的原因；材料不足不算在內 */
export function investLock(s: SaveData, id: ShopId): string | null {
  const lv = shopLv(s, id), next = investOf(id, lv);
  return !next ? '已達最高等級' : lv === INVEST.length && townTier(s) < 2 ? `升格為${TIERS[2].name}後才能改建成${WAN_NAME}` : repRank(s) < next.rank ? `需要聲望「${RANKS[next.rank].name}」` : null;
}
export function invest(s: SaveData, id: ShopId): { err?: string; up?: string; rep?: number } {
  const lv = shopLv(s, id), err = investLock(s, id);
  if (err) return { err };
  const d = investOf(id, lv)!; if (!payRest(s, `shop:${id}`, d.cost)) return { err: '材料不足' };
  s.village.lv = { ...s.village.lv, [id]: lv + 1 }; if (lv + 1 === WAN_LV) s.village.wan ??= { spent: 0 };
  return { rep: d.rep, up: gainRep(s, d.rep) };
}
export const isWan = (s: SaveData) => shopLv(s, 'store') >= WAN_LV;
/** 店名與稱呼；雜貨店改建後跟著換 */
export const shopName = (s: SaveData, id: ShopId) => (id === 'store' && isWan(s) ? WAN_NAME : SHOPS[id].name);
export const shopWho = (s: SaveData, id: ShopId) => (id === 'store' && isWan(s) ? '掌櫃阿滿' : SHOPS[id].who);
/** 說明文字裡的店名 */
export const shopText = (s: SaveData, t: string) => (isWan(s) ? t.replaceAll('雜貨店', WAN_NAME).replaceAll('雜貨商・阿滿', '掌櫃・阿滿') : t);
/** 貴客卡：累積消費與折扣 */
export const VIPS = [{ name: '銅卡', need: 300, off: 0.02 }, { name: '銀卡', need: 1000, off: 0.04 }, { name: '金卡', need: 2500, off: 0.06 }];
/** 0 沒有卡，1 到 3 為銅、銀、金 */
export const vipOf = (s: SaveData) => (isWan(s) ? VIPS.findLastIndex((v) => (s.village.wan?.spent ?? 0) >= v.need) + 1 : 0);
const vipOff = (s: SaveData) => VIPS[vipOf(s) - 1]?.off ?? 0;
/** 記下在萬寶閣花掉的金幣 */
export function wanSpend(s: SaveData, n: number) { if (isWan(s)) (s.village.wan ??= { spent: 0 }).spent += n; }
export const validWan = (x: unknown) => { const w = x as NonNullable<Village['wan']>, int = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 1e9; return typeof x === 'object' && x !== null && int(w.spent) && (w.got === undefined || int(w.got)) && (w.gift === undefined || int(w.gift)) && (w.seen === undefined || w.seen === true) && (w.hold === undefined || (typeof w.hold === 'object' && w.hold !== null && int(w.hold.k) && int(w.hold.price) && int(w.hold.paid) && w.hold.paid <= w.hold.price)); };

// ---------- 每日貨單（6:00 更新） ----------
/** [物品, 數量, 金幣] */
type Good = [ItemId, number, number];
export interface Offer { id: ItemId; n: number; price: number; stock: number; /** 需要的聲望等級 */ rank: number }
/** 依聲望等級分層：每天由各層抽出固定種類數 */
export const STORE: { pick: number; stock: number; goods: Good[] }[] = [
  { pick: 5, stock: 3, goods: [['water', 3, 5], ['canned', 3, 6], ['bandage', 3, 6], ['empty_bottle', 5, 5], ['cloth', 6, 5], ['nails', 20, 5], ['arrow', 20, 6], ['tape', 3, 6], ['rope', 5, 5], ['scrap_shot', 16, 6]] },
  { pick: 2, stock: 2, goods: [['repair_kit', 1, 9], ['gunpowder', 5, 9], ['small_bag', 1, 12], ['painkiller', 3, 10], ['iron_bar', 4, 9]] },
  { pick: 2, stock: 2, goods: [['medkit', 1, 9], ['ammo_9mm', 25, 15], ['shell', 12, 14], ['machete', 1, 28]] },
  { pick: 2, stock: 1, goods: [['parts', 3, 16], ['ammo_rifle', 10, 19], ['scope', 1, 30], ['silencer', 1, 30], ['ext_mag', 1, 30], ['whetstone', 1, 22], ['large_bag', 1, 40]] },
  { pick: 1, stock: 1, goods: [['skill_book', 1, 50], ['plate_vest', 1, 70], ['rifle', 1, 95], ['farm_robot', 1, 65]] },
];
const CLINIC: Offer[] = [
  { id: 'bandage', n: 3, price: 6, stock: 3, rank: 0 }, { id: 'alcohol', n: 2, price: 6, stock: 2, rank: 0 }, { id: 'painkiller', n: 3, price: 10, stock: 2, rank: 0 },
  { id: 'medkit', n: 1, price: 9, stock: 2, rank: 1 }, { id: 'adrenaline', n: 1, price: 15, stock: 1, rank: 2 }, { id: 'splint', n: 2, price: 6, stock: 2, rank: 0 }, { id: 'antidote', n: 2, price: 6, stock: 2, rank: 0 },
];
/** 雜貨店每天都有的貨 */
export const ALWAYS: Offer = { id: 'home_scroll', n: 1, price: 12, stock: 3, rank: 0 };
export const SEED_BAG: Offer = { id: 'seeds', n: 10, price: 10, stock: 5, rank: 0 };
/** 雜貨店投資後追加的貨品 */
const EXTRA: Good[] = [['leather_cap', 1, 14], ['leather_vest', 1, 26], ['leather_gloves', 1, 16], ['leather_belt', 1, 16], ['leather_pants', 1, 20], ['hide_cloak', 1, 28], ['combat_pants', 1, 32], ['boots', 1, 18], ['helmet', 1, 34], ['combat_gloves', 1, 32], ['steel_boots', 1, 34], ['iron_shield', 1, 32], ['pistol', 1, 48]];
/** 診所投資後追加的醫護服，每級三件 */
const MEDIC: Offer[] = ([['medic_cap', 22], ['medic_gloves', 22], ['medic_belt', 20], ['medic_coat', 36], ['medic_shoes', 22], ['medic_pants', 26]] as const).map(([id, price]) => ({ id, n: 1, price, stock: 1, rank: 1 }));
/** 收購價約為售價三成，每天各收 2 次 */
export const BUYS: Good[] = [['cloth', 10, 2], ['iron_bar', 5, 3], ['leather', 5, 3], ['hide', 6, 2], ['scrap', 10, 2], ['cooked_fish', 5, 2], ['cooked_meat', 6, 2], ['carrot', 15, 2], ['jerky', 6, 3], ['stew', 3, 3], ['parts', 2, 3], ['mushroom', 10, 3]];
export const BUY_LIMIT = 2;
const DONATE: Good[] = [['wood', 20, 4], ['stone', 20, 4], ['plank', 10, 5], ['brick', 10, 5], ['cloth', 6, 5], ['carrot', 10, 5], ['cooked_meat', 5, 6], ['cooked_fish', 5, 6], ['bandage', 3, 6], ['water', 4, 5], ['iron_bar', 4, 7]];

function picks<T>(R: () => number, list: T[], n: number): T[] {
  const a = [...list], out: T[] = [];
  while (out.length < n && a.length) out.push(a.splice(Math.floor(R() * a.length), 1)[0]);
  return out;
}
/** 同一天的貨單固定，聲望改變也不會換位置 */
export function offersOf(shop: 'store' | 'clinic', day: number, lv = 0, dawn = false): Offer[] {
  if (shop === 'clinic') return [...CLINIC, ...MEDIC.slice(0, lv * 3), ...(dawn ? [{ id: 'serum' as const, n: 1, price: 20, stock: 2, rank: 0 }] : [])];
  const R = rng(day * 4177 + 53);
  const plus = lv >= WAN_LV ? 1 : 0, more = picks(rng(day * 7759 + 29), EXTRA, lv * 2).map(([id, n, price]) => ({ id, n, price, stock: 1 + plus, rank: 1 }));
  return [...STORE.flatMap((t, rank) => picks(R, t.goods, t.pick).map(([id, n, price]) => ({ id, n, price, stock: t.stock + plus, rank }))), ...[ALWAYS, SEED_BAG].map((o) => ({ ...o, stock: o.stock + plus })), ...more];
}
/** 每天固定五種，另外永遠收購變種果實 */
const fruits = (): Good[] => MUT_IDS.map((k) => [MUTS[k].out, 1, MUTS[k].price]);
export const buysOf = (day: number) => [...picks(rng(day * 5231 + 17), BUYS, 5), ...fruits()];
/** 每天收購的次數；變種果實較多 */
export const buyMax = (s: SaveData, i: number) => (i < 5 ? buyLimit(s) : 10);
export const donationsOf = (day: number, lv = 0) => picks(rng(day * 6367 + 71), DONATE, 3 + lv);
export const buyLimit = (s: SaveData) => BUY_LIMIT + shopLv(s, 'store');

export const villageDay = (s: SaveData) => questDay(s.time);
export const usedToday = (s: SaveData, key: string) => (s.village.day === villageDay(s) ? s.village.used[key] ?? 0 : 0);
export function useToday(s: SaveData, key: string) {
  const day = villageDay(s);
  if (s.village.day !== day) { s.village.day = day; s.village.used = {}; }
  s.village.used[key] = (s.village.used[key] ?? 0) + 1;
}
/** 這份存檔今天的貨單 */
export const shopGoods = (s: SaveData, shop: 'store' | 'clinic') => offersOf(shop, villageDay(s), shopLv(s, shop), hasEnd(s, 'cure:dawn'));
const CLOSED = '已經打烊了', POOR = '金幣不足';

export function buy(s: SaveData, shop: 'store' | 'clinic', i: number): string | null {
  const o = shopGoods(s, shop)[i], key = `buy:${shop}:${i}`;
  if (!shopOpen(shop, s.time)) return CLOSED;
  if (!o) return '沒有這項商品';
  if (repRank(s) < o.rank) return `聲望達到「${RANKS[o.rank].name}」才賣`;
  if (usedToday(s, key) >= o.stock) return '今天賣完了';
  const undo = snapshot(s), price = priceOf(s, o.price, shop);
  if (!pay(s, { token: price })) return POOR;
  if (giveItem(s, o.id, o.n)) { undo(); return '背包已滿'; }
  useToday(s, key); if (shop === 'store') wanSpend(s, price);
  return null;
}
export function sell(s: SaveData, i: number): string | null {
  const o = buysOf(villageDay(s))[i];
  if (!shopOpen('store', s.time)) return CLOSED;
  if (!o) return '沒有收購這項物品';
  if (usedToday(s, `sell:${i}`) >= buyMax(s, i)) return '今天收夠了';
  const undo = snapshot(s);
  if (!pay(s, { [o[0]]: o[1] })) return `${item(o[0]).name}不足`;
  if (giveItem(s, 'token', o[2])) { undo(); return '背包已滿'; }
  useToday(s, `sell:${i}`);
  return null;
}
/** 捐贈物資換取聲望；回傳錯誤，或升級後的稱號 */
export function donate(s: SaveData, i: number): { err?: string; up?: string; rep?: number } {
  const o = donationsOf(villageDay(s), shopLv(s, 'chief'))[i];
  if (!o || usedToday(s, `give:${i}`)) return { err: '今天已經捐過了' };
  if (!pay(s, { [o[0]]: o[1] })) return { err: `${item(o[0]).name}不足` };
  useToday(s, `give:${i}`);
  return { rep: o[2], up: gainRep(s, o[2]) };
}

// ---------- 診所 ----------
/** 完成這個劇情後治療費減半 */
const CHEAP_AFTER = 5, FORGE_AFTER = 1;
export function healPrice(s: SaveData): number {
  const miss = maxHp(s) - s.player.hp + woundsOf(s).length * 30; // 每種傷勢折算 30 點生命
  return miss < 1 ? 0 : Math.max(1, Math.ceil(miss / 10 * heartOff(s, 'clinic') * (s.village.story >= CHEAP_AFTER ? 0.5 : 1) * (1 - shopLv(s, 'clinic') * 0.3)));
}
export function heal(s: SaveData): string | null {
  const n = healPrice(s);
  if (!n) return '你很健康';
  if (!hasEnd(s, 'cure:blood') && !pay(s, { token: n })) return POOR;
  s.player.hp = maxHp(s); cure(s, WOUND_IDS);
  return null;
}

// ---------- 鐵匠 ----------
const FULL_REPAIR = 8;
export function repairPrice(st: Slot, lv = 0): number {
  const max = st && item(st.id).dur;
  return !st || !max || st.d === undefined || st.d >= max ? 0 : Math.max(1, Math.ceil((1 - st.d / max) * FULL_REPAIR * (lv ? 0.5 : 1)));
}
export function smithRepair(s: SaveData, st: Slot): string | null {
  const n = repairPrice(st, shopLv(s, 'smith'));
  if (!shopOpen('smith', s.time)) return CLOSED;
  if (!st || !n) return '耐久已滿';
  if (!pay(s, { token: n })) return POOR;
  st.d = item(st.id).dur;
  return null;
}
/** 各級強化的費用；必定成功，只會越來越貴 */
export const FORGE_COST: Cost[] = [{ token: 15, iron_bar: 3 }, { token: 35, iron_bar: 6, parts: 2 }, { token: 70, iron_bar: 10, parts: 5 }];
export const forgeCost = (s: SaveData, u: number): Cost => { const c = FORGE_COST[u]; return { ...c, token: Math.ceil(c.token! * (shopLv(s, 'smith') ? 0.8 : 1) * heartOff(s, 'smith') - 1e-9) }; };
const FORGE_RANK = [0, 2, 3];
/** 目前不能強化的原因；材料不足不算在內 */
export function forgeLock(s: SaveData, st: Slot): string | null {
  if (!st || !canUpgrade(st.id)) return '這件物品不能強化';
  const lv = st.u ?? 0;
  if (lv >= SMITH_MAX) return lv >= FORGE_MAX ? '已達最高強化' : SMITH_END;
  if (s.village.story < FORGE_AFTER) return '先幫村長修好打鐵爐';
  return repRank(s) < FORGE_RANK[lv] ? `需要聲望「${RANKS[FORGE_RANK[lv]].name}」` : null;
}
/** anywhere：由附魔師代勞，不受鐵匠鋪營業時間限制 */
export function forge(s: SaveData, st: Slot, anywhere = false): string | null {
  const err = anywhere || shopOpen('smith', s.time) ? forgeLock(s, st) : CLOSED;
  if (err || !st) return err;
  if (!pay(s, forgeCost(s, st.u ?? 0))) return '材料不足';
  st.u = (st.u ?? 0) + 1;
  return null;
}

/** 重鑄：重新抽出詞綴，數量不變；沒有詞綴的武器會得到 1 個 */
export const RECAST_COST: Cost = { token: 30, parts: 3 };
export const RECAST_LV = 2;
export function recast(s: SaveData, st: Slot, r: () => number = Math.random): string | null {
  if (!shopOpen('smith', s.time)) return CLOSED;
  if (shopLv(s, 'smith') < RECAST_LV) return '鐵匠鋪投資到最高級才能重鑄';
  if (!st || !canAffix(st.id)) return '只有武器可以重鑄';
  if (!pay(s, RECAST_COST)) return '材料不足';
  const was = st.a?.join();
  do st.a = rollAffix(st.id, r, st.a?.length ?? 1); while (st.a.join() === was);
  return null;
}

// ---------- 村長的連續任務 ----------
export interface Story { name: string; text: string; bring?: Cost; kill?: [EnemyType, number]; rep: number; token: number; item?: [ItemId, number]; perk?: string }
export const STORY: Story[] = [
  { name: '修好打鐵爐', text: '鐵匠馬卡斯的爐子裂了，少了它誰的武器都修不好。', bring: { stone: 20, wood: 20 }, rep: 20, token: 8, perk: '鐵匠開始提供裝備強化' },
  { name: '清出道路', text: '往村莊的路上到處是遊蕩者，商隊不敢過來。', kill: ['walker', 8], rep: 25, token: 10, item: ['medkit', 1] },
  { name: '村民的晚餐', text: '倉庫快空了，孩子們好幾天沒吃到肉。', bring: { cooked_meat: 8 }, rep: 30, token: 12, item: ['seeds', 10] },
  { name: '失聯的採石隊', text: '採石隊被奔跑者衝散了，替他們討回公道。', kill: ['runner', 6], rep: 35, token: 15, item: ['repair_kit', 2] },
  { name: '診所缺藥', text: '醫生說再沒有藥品，連小傷都治不了。', bring: { alcohol: 4, bandage: 6 }, rep: 40, token: 10, perk: '診所治療費減半' },
  { name: '加油站的巨屍', text: '那隻巨屍砸爛了我們兩輛貨車，拜託你了。', kill: ['brute', 1], rep: 45, token: 25, item: ['parts', 5] },
  { name: '加固圍牆', text: '屍群越來越近，木牆撐不了多久。', bring: { iron_bar: 15, brick: 20 }, rep: 50, token: 20, item: ['skill_book', 1] },
  { name: '洞穴裡的惡夢', text: '一切的源頭就在洞穴深處。結束它，村莊才能安心。', kill: ['boss', 1], rep: 60, token: 50, item: ['skill_book', 2] },
];
export const storyOf = (s: SaveData): Story | undefined => STORY[s.village.story];
export const storyReady = (s: SaveData) => {
  const q = storyOf(s);
  return !!q && s.village.on && (q.kill ? s.village.prog >= q.kill[1] : canPay(s, q.bring!));
};
/** 任務進度文字，例如「遊蕩者 3/8」 */
export const storyText = (s: SaveData, q: Story) => q.kill ? `${foeName(q.kill[0])} ${Math.min(q.kill[1], s.village.prog)}/${q.kill[1]}`
  : Object.entries(q.bring!).map(([id, n]) => `${item(id).name} ${Math.min(n, stock(s, id))}/${n}`).join('、');
export function acceptStory(s: SaveData): string | null {
  if (!storyOf(s) || s.village.on) return '沒有可接的任務';
  s.village.on = true; s.village.prog = 0;
  return null;
}
/** 擊倒敵人時推進；有進展時回傳 true */
export function storyKill(s: SaveData, t: EnemyType): boolean {
  const k = s.village.on ? storyOf(s)?.kill : undefined;
  if (!k || k[0] !== t || s.village.prog >= k[1]) return false;
  s.village.prog++;
  return true;
}
export function claimStory(s: SaveData): { q: Story; up?: string } | string {
  const q = storyOf(s);
  if (!q || !storyReady(s)) return '任務尚未完成';
  const undo = snapshot(s);
  if (q.bring) pay(s, q.bring);
  if (giveItem(s, 'token', q.token) || (q.item && giveItem(s, ...q.item))) { undo(); return '背包已滿'; }
  Object.assign(s.village, { story: s.village.story + 1, on: false, prog: 0 });
  return { q, up: gainRep(s, q.rep) };
}

// ---------- 酒館 ----------
export const TIP_PRICE = 12, INTEL_PRICE = 4, HIRE_PRICE = 40, HIRE_RANK = 1;
const TIP_ZONES: ZoneId[] = ['forest', 'quarry', 'gas'];
export const tavernPrice = (s: SaveData, price: number) => priceOf(s, price * (shopLv(s, 'tavern') >= 2 ? 0.7 : 1), 'tavern');
export const tipLimit = (s: SaveData) => (shopLv(s, 'tavern') ? 2 : 1);
const tavern = (s: SaveData, price: number) => (!shopOpen('tavern', s.time) ? CLOSED : pay(s, { token: tavernPrice(s, price) }) ? null : POOR);
/** 打聽藏匿箱：在野外多出一個箱子，並標在小地圖上 */
export function buyTip(s: SaveData, roll = Math.random()): string | null {
  const v = s.village;
  if (v.tip && !v.tip.open) return `先去${ZONES[v.tip.z].name}找到上一個藏匿箱`;
  if (usedToday(s, 'tip') >= tipLimit(s)) return '今天沒有其他消息了';
  const err = tavern(s, TIP_PRICE);
  if (err) return err;
  useToday(s, 'tip');
  v.tip = { z: TIP_ZONES[Math.floor(roll * TIP_ZONES.length)], id: s.nextId++, open: false };
  return null;
}
/** 藏匿箱這次出現的位置；不在這個區域，或開過後區域已重生則沒有 */
export function tipBox(s: SaveData, z: ZoneId, st: ZoneState, w: World): GBox | null {
  const t = s.village.tip;
  if (!t || t.z !== z) return null;
  const id = `tip${t.id}`;
  if (t.open && !st.loot[id]) return null;
  const R = rng((st.seed ^ (t.id * 7919)) >>> 0), h = ZONES[z].half - 6;
  for (let k = 0; k < 400; k++) {
    const x = (R() * 2 - 1) * h, y = (R() * 2 - 1) * h, far = (o: { x: number; z: number }, d: number) => Math.hypot(o.x - x, o.z - y) > d;
    if (far({ x: 0, z: ZONES[z].half - 5 }, 14) && w.nodes.every((o) => far(o, 1.8)) && w.boxes.every((o) => far(o, 3.4)) && w.pumps.every((o) => far(o, 3)) && (!w.pond || far(w.pond, w.pond.r + 2)) && seaGap(w, x, y) > 1.2
      && w.walls.every((q) => Math.abs(q.x - x) > q.w / 2 + 1.6 || Math.abs(q.z - y) > q.d / 2 + 1.6)) return { id, t: 'stash', x, z: y, rot: 0 };
  }
  return null;
}
export const intelNow = (s: SaveData) => (s.village.intel?.next === s.horde.next ? s.village.intel : undefined);
/** 打聽下次屍潮：先決定來襲方向，屍潮開始時照此方向 */
export function buyIntel(s: SaveData, roll = Math.random()): string | null {
  if (intelNow(s)) return '已經打聽過了';
  const err = tavern(s, INTEL_PRICE);
  if (err) return err;
  s.village.intel = { next: s.horde.next, side: Math.floor(roll * 4) };
  return null;
}
export const hordeWaves = (s: SaveData) => Array.from({ length: HORDE_WAVES }, (_, i) => hordeOf(s, i + 1));
/** 今天在酒館等工作的幫手；已雇用或名額衝突時沒有 */
export function hireling(s: SaveData): { who: number; sp: Exclude<Job, 'rest' | 'mend'> } | null {
  if (usedToday(s, 'hire')) return null;
  const R = rng(villageDay(s) * 8111 + 5), sp = (['guard', 'gather', 'cook'] as const)[irand(R, 0, 2)], at = irand(R, 0, CREW_NAMES.length - 1);
  for (let k = 0; k < CREW_NAMES.length; k++) { const who = (at + k) % CREW_NAMES.length; if (!s.crew.some((w) => w.who === who)) return { who, sp }; }
  return null;
}
export function hire(s: SaveData): string | null {
  const h = hireling(s);
  if (!h) return '今天沒有人找工作';
  if (repRank(s) < HIRE_RANK) return `需要聲望「${RANKS[HIRE_RANK].name}」`;
  if (humans(s) >= CREW_MAX) return `避難所最多住 ${CREW_MAX} 位倖存者`;
  if (s.builds.filter((b) => b.t === 'bed').length < humans(s) + 2) return '避難所的床不夠：你與每位倖存者各需要一張';
  const err = tavern(s, HIRE_PRICE);
  if (err) return err;
  useToday(s, 'hire');
  s.crew.push({ id: s.nextId++, who: h.who, job: h.sp, sp: h.sp, food: 70, last: s.time });
  return null;
}

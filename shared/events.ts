import { hasEnd } from './after.ts';
import { addItem, giveItem, count, payCost } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { dayOf, hourOf } from './rules.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot } from './stock.ts';
import { bonus } from './skills.ts';
import { irand, rng } from './worldgen.ts';
import type { EnemyType } from './zones.ts';

// ---------- 寵物 ----------
export interface Pet {
  hp: number; food: number; level: number; xp: number;
  /** follow：跟隨玩家；home：留守避難所 */
  mode: 'follow' | 'home';
  /** 重傷休養到這個遊戲時間 */
  downUntil: number;
  pack: Slot[];
}
export const PET_NAME = '來福';
export const PET_PACK = 6;
export const TAME_NEED = 3;
/** 狗吃的東西：[物品, 飽足, 回血] */
export const PET_FOOD: [ItemId, number, number][] = [['raw_meat', 30, 15], ['cooked_meat', 45, 30], ['jerky', 35, 20], ['canned', 35, 20]];
export const petMaxHp = (p: Pet) => 70 + p.level * 10;
export const petDamage = (s: SaveData) => Math.round((6 + (s.pet?.level ?? 0) * 2) * (1 + bonus(s, 'beast')));
export const petXpNeed = (p: Pet) => 40 * p.level;
export const PET_MAX_LEVEL = 10;

const petFoodIn = (s: SaveData) => PET_FOOD.find(([id]) => count(s.inv, id) > 0);
/** 餵食流浪狗；回傳錯誤，或 null 表示成功（s.pet 出現即代表馴服） */
export function feedStray(s: SaveData): string | null {
  if (s.pet) return '你已經有寵物了';
  const f = petFoodIn(s);
  if (!f) return '需要肉或罐頭';
  payCost(s.inv, { [f[0]]: 1 });
  s.tame++;
  if (s.tame >= TAME_NEED) s.pet = { hp: 80, food: 80, level: 1, xp: 0, mode: 'follow', downUntil: 0, pack: Array(PET_PACK).fill(null) };
  return null;
}
export function feedPet(s: SaveData): string | null {
  const p = s.pet;
  if (!p) return '沒有寵物';
  if (p.food >= 95 && p.hp >= petMaxHp(p)) return `${PET_NAME}吃飽了`;
  const f = petFoodIn(s);
  if (!f) return '需要肉或罐頭';
  payCost(s.inv, { [f[0]]: 1 });
  p.food = Math.min(100, p.food + f[1]); p.hp = Math.min(petMaxHp(p), p.hp + f[2]);
  return null;
}
export function tickPet(s: SaveData, min: number) {
  const p = s.pet;
  if (!p) return;
  p.food = Math.max(0, p.food - min * 100 / 2880);
  if (p.food > 0) p.hp = Math.min(petMaxHp(p), p.hp + min * 0.06);
}
/** 受傷；倒下時回傳 true，之後回避難所休養 */
export function hurtPet(s: SaveData, dmg: number): boolean {
  const p = s.pet;
  if (!p) return false;
  p.hp -= dmg;
  if (p.hp > 0) return false;
  p.hp = petMaxHp(p) * 0.5; p.downUntil = s.time + 480;
  return true;
}
export function petXp(p: Pet, n: number): boolean {
  if (p.level >= PET_MAX_LEVEL) return false;
  p.xp += n;
  if (p.xp < petXpNeed(p)) return false;
  p.xp -= petXpNeed(p); p.level++; p.hp = petMaxHp(p);
  return true;
}

// ---------- 屍潮 ----------
export interface Horde { next: number; n: number; wave: number; left: number; side: number }
export const HORDE_EVERY = 4;
export const HORDE_WAVES = 3;
export const SIDES = ['北', '東', '南', '西'];
/** 屍潮日 21:00 起，玩家在避難所時開始；不在家就順延到下次在家過夜 */
export function hordeDue(s: SaveData): boolean {
  const h = hourOf(s.time), d = dayOf(s.time);
  return (h >= 21 && d >= s.horde.next) || (h < 4 && d > s.horde.next);
}
/** 今晚屍潮將至（用來阻止睡過頭） */
export const hordeTonight = (s: SaveData) => s.horde.wave > 0 || hordeDue(s) || (hourOf(s.time) >= 17 && dayOf(s.time) >= s.horde.next);
export const hordeSize = (n: number, wave: number) => Math.min(16, 2 + n * 2 + wave * 2);
/** 這份存檔的實際數量；「灰燼」結局後減少四分之一 */
export const hordeOf = (s: SaveData, wave: number) => Math.round(hordeSize(s.horde.n, wave) * (hasEnd(s, 'cure:ash') ? 0.75 : 1));
export function hordeType(n: number, wave: number, r: number): EnemyType {
  if (n >= 2 && r < 0.12 + n * 0.01) return 'bloater';
  // 尖叫者、破牆者、潛伏者依序在後面幾次屍潮加入
  if (n >= 1 && r >= 0.3 && r < 0.36) return 'screamer';
  if (n >= 2 && r >= 0.36 && r < 0.43) return 'breaker';
  if (n >= 3 && r >= 0.43 && r < 0.5) return 'stalker';
  if (r > 0.8 - Math.min(0.35, n * 0.06 + wave * 0.04)) return 'runner';
  return 'walker';
}
export function startHorde(s: SaveData, side: number) { Object.assign(s.horde, { wave: 1, left: hordeOf(s, 1), side }); }
/** 結束屍潮；守住時回傳獎勵 */
export function endHorde(s: SaveData, won: boolean, seed = Math.random() * 1e9): Slot[] | null {
  const h = s.horde, n = h.n;
  // 凌晨結束仍算前一天的屍潮
  Object.assign(h, { wave: 0, left: 0, next: dayOf(Math.max(0, s.time - 360)) + HORDE_EVERY });
  if (!won) return null;
  h.n++;
  const box: Slot[] = Array(12).fill(null), R = rng(seed);
  const add = (id: ItemId, lo: number, hi: number) => addItem(box, id, irand(R, lo, hi));
  add('iron_bar', 3, 5 + n); add('parts', 1, 2 + n); add('bandage', 2, 4); add('gunpowder', 2, 4); add('tape', 1, 3); add('canned', 2, 4); add('token', 5, 10 + n);
  if (n >= 1) { add('medkit', 1, 2); add('ammo_9mm', 10, 20); }
  if (n >= 2) add('shell', 6, 12);
  if (n >= 3 && R() < 0.5) add('shotgun', 1, 1);
  return box;
}

// ---------- 行動商人 ----------
export interface Offer { give: ItemId; giveN: number; get: ItemId; getN: number; stock: number }
const TRADER_EVERY = 3;
export const traderDay = (d: number) => d % TRADER_EVERY === 2;
export const traderHere = (t: number) => { const h = hourOf(t); return traderDay(dayOf(t)) && h >= 9 && h < 18; };
/** 旅行商人：帶著拉霸機，只收代幣 */
export const gamblerDay = (d: number) => d % TRADER_EVERY === 0;
export const gamblerHere = (t: number) => { const h = hourOf(t); return gamblerDay(dayOf(t)) && h >= 9 && h < 19; };
export const gamblerIn = (t: number) => { let k = hourOf(t) >= 19 ? 1 : 0; while (!gamblerDay(dayOf(t) + k)) k++; return k; };
/** 旅行商人的稀有貨：[物品, 數量, 代幣, 最早出現日] */
export const TOKEN_GOODS: [ItemId, number, number, number][] = [
  ['skill_book', 1, 45, 1], ['adrenaline', 1, 14, 1], ['medkit', 2, 16, 1], ['parts', 3, 15, 1], ['large_bag', 1, 38, 1], ['ammo_9mm', 25, 14, 3],
  ['ammo_rifle', 10, 18, 6], ['pistol', 1, 45, 3], ['farm_robot', 1, 60, 6], ['shotgun', 1, 70, 6], ['smg', 1, 75, 6], ['plate_vest', 1, 65, 6], ['rifle', 1, 90, 9],
];
/** 收購物資付代幣：[物品, 數量, 代幣] */
const TOKEN_BUYS: [ItemId, number, number][] = [['iron_bar', 6, 5], ['leather', 5, 5], ['stew', 3, 5], ['jerky', 6, 5], ['hide', 6, 4], ['mushroom', 10, 5], ['cooked_meat', 6, 4], ['carrot', 15, 5]];
/** 距離下次來訪的天數；0 表示今天會來或正在 */
export const traderIn = (t: number) => { let k = hourOf(t) >= 18 ? 1 : 0; while (!traderDay(dayOf(t) + k)) k++; return k; };
/** 商人想收的物品：[物品, 單價, 最早出現日]；前期只收容易取得的 */
export const WANTS: [ItemId, number, number?][] = [
  ['wood', 1], ['stone', 1], ['fiber', 1], ['berries', 1.5], ['cloth', 3], ['rope', 3], ['hide', 5], ['leather', 9, 5], ['carrot', 3],
  ['cooked_meat', 6], ['jerky', 7, 5], ['stew', 14, 8], ['iron_ore', 4, 5], ['iron_bar', 9, 5], ['scrap', 4], ['charcoal', 2.5, 5], ['brick', 2.5], ['plank', 2.5],
];
/** 商人的貨：[物品, 數量, 總價, 最早出現日] */
export const GOODS: [ItemId, number, number, number][] = [
  ['seeds', 5, 14, 1], ['water', 4, 20, 1], ['bandage', 3, 20, 1], ['tape', 3, 22, 1], ['nails', 20, 22, 1], ['canned', 4, 24, 1], ['arrow', 20, 20, 1],
  ['small_bag', 1, 34, 1], ['repair_kit', 1, 28, 1], ['iron_bar', 4, 42, 1], ['medkit', 1, 40, 4], ['parts', 2, 44, 4], ['gunpowder', 5, 34, 4],
  ['ammo_9mm', 20, 48, 4], ['machete', 1, 80, 4], ['large_bag', 1, 100, 7], ['huge_bag', 1, 220, 10], ['shell', 12, 56, 7], ['helmet', 1, 90, 7], ['pistol', 1, 150, 7], ['plate_vest', 1, 170, 10],
  ['scrap_shot', 16, 14, 1], ['painkiller', 3, 36, 4], ['ammo_rifle', 8, 52, 7], ['smg', 1, 190, 10], ['rifle', 1, 230, 13],
];
function tokenOffers(day: number): Offer[] {
  const R = rng(day * 6151 + 29), out: Offer[] = [], goods = TOKEN_GOODS.filter((g) => g[3] <= day), buys = [...TOKEN_BUYS];
  while (out.length < 5) {
    const [get, getN, price] = goods.splice(Math.floor(R() * goods.length), 1)[0];
    out.push({ give: 'token', giveN: price, get, getN, stock: price > 30 ? 1 : irand(R, 1, 3) });
  }
  while (out.length < 7) {
    const [give, giveN, n] = buys.splice(Math.floor(R() * buys.length), 1)[0];
    out.push({ give, giveN, get: 'token', getN: n, stock: 2 });
  }
  return out;
}
/** 同一天的貨單固定，重新載入不會改變 */
export function tradeOffers(day: number): Offer[] {
  if (gamblerDay(day)) return tokenOffers(day);
  const R = rng(day * 7919 + 13), out: Offer[] = [], pool = GOODS.filter((g) => g[3] <= day);
  while (out.length < 6 && pool.length) {
    const [get, getN, price] = pool.splice(Math.floor(R() * pool.length), 1)[0];
    const wants = WANTS.filter((w) => (w[2] ?? 0) <= day).map(([id, v]) => ({ id, n: Math.ceil(price * 1.1 / v) })).filter((w) => w.id !== get && w.n >= 2 && w.n <= 40);
    const w = wants[Math.floor(R() * wants.length)];
    out.push({ give: w.id, giveN: w.n, get, getN, stock: price > 60 ? 1 : irand(R, 1, 3) });
  }
  return out;
}
export const tradeUsed = (s: SaveData, i: number) => (s.trade.day === dayOf(s.time) ? s.trade.used[i] ?? 0 : 0);
/** 與商人交易；付出的物品以背包加避難所的箱櫃合計，優先使用背包 */
export function doTrade(s: SaveData, i: number): string | null {
  if (!traderHere(s.time) && !gamblerHere(s.time)) return '商人已經離開了';
  const day = dayOf(s.time), o = tradeOffers(day)[i];
  if (!o) return '沒有這筆交易';
  if (tradeUsed(s, i) >= o.stock) return '已換完';
  const undo = snapshot(s);
  if (!pay(s, { [o.give]: o.giveN })) return `${item(o.give).name}不足`;
  if (giveItem(s, o.get, o.getN)) { undo(); return '背包已滿'; }
  if (s.trade.day !== day) Object.assign(s.trade, { day, used: [] });
  while (s.trade.used.length <= i) s.trade.used.push(0);
  s.trade.used[i]++; s.trade.total++;
  return null;
}

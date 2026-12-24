import { giveItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, stock } from './stock.ts';
import type { EnemyType } from './zones.ts';

/** 節慶活動：依現實的台灣日期自動開始與結束 */
export type FestId = 'xmas' | 'newyear' | 'lunar' | 'dragon' | 'moon' | 'hallow';
type Lot = [ItemId, number];
export interface FestDef {
  name: string; icon: string; color: string; host: string; hello: string; /** 節慶代幣、料理與限定頭飾 */ coin: ItemId; food: ItemId; hat: ItemId;
  boss: EnemyType; bossName: string; /** 活動期間的加成 */ buff: { stat: string; v: number; text: string };
  /** 每日禮物的驚喜內容，隨機一份 */ gifts: Lot[];
  /** 這個節慶才有的兌換品：[物品, 數量, 價格, 可換次數] */ special: [ItemId, number, number, number][];
}
export const FESTS: Record<FestId, FestDef> = {
  xmas: { name: '聖誕節', icon: '🎄', color: '#7fe08a', host: '聖誕使者', hello: '馴鹿走丟了，禮物還在。來，挑一個吧。', coin: 'candy_cane', food: 'gingerbread', hat: 'santa_hat', boss: 'krampus', bossName: '暴走聖誕老人',
    buff: { stat: 'xp', v: 0.25, text: '獲得的經驗 +25%' }, gifts: [['medkit', 3], ['skill_book', 1], ['blueprint', 2], ['parts', 5]], special: [['wool', 10, 12, 5], ['frost_core', 3, 18, 4], ['sapphire2', 1, 60, 2], ['fur_coat', 1, 45, 1], ['polar_coat', 1, 140, 1]] },
  newyear: { name: '新年', icon: '🎆', color: '#ffd76a', host: '倒數主持人', hello: '又活過了一年。這件事值得放一整晚的煙火！', coin: 'firework', food: 'champagne', hat: 'party_hat', boss: 'chrono', bossName: '倒數魔',
    buff: { stat: 'ranged', v: 0.15, text: '弓與槍械傷害 +15%' }, gifts: [['ammo_9mm', 50], ['shell', 25], ['ammo_rifle', 20], ['skill_book', 1]], special: [['ammo_9mm', 60, 14, 5], ['ammo_rifle', 25, 18, 4], ['grenade', 3, 20, 3], ['ruby2', 1, 60, 2], ['smg', 1, 130, 1]] },
  lunar: { name: '農曆新年', icon: '🧧', color: '#ff8a7a', host: '福氣婆婆', hello: '恭喜發財！不管外面多亂，紅包還是要包的。', coin: 'red_envelope', food: 'rice_cake', hat: 'tiger_hat', boss: 'nian', bossName: '年獸',
    buff: { stat: 'scavenge', v: 0.2, text: '開新箱子時多 20% 機率多一份物資' }, gifts: [['token', 28], ['token', 58], ['token', 88], ['token', 168]], special: [['seeds', 15, 12, 5], ['token', 88, 70, 3], ['treasure_map', 1, 40, 2], ['topaz2', 1, 60, 2], ['titan_sword', 1, 130, 1]] },
  dragon: { name: '端午節', icon: '🐉', color: '#7fd8c0', host: '划槳手阿龍', hello: '粽子剛起鍋。吃飽了，我們去把江裡那東西趕走。', coin: 'reed_leaf', food: 'zongzi', hat: 'bamboo_hat', boss: 'drowned', bossName: '江底水鬼',
    buff: { stat: 'swift', v: 0.08, text: '移動速度 +8%' }, gifts: [['cooked_fish', 8], ['rope', 10], ['medkit', 3], ['skill_book', 1]], special: [['rope', 12, 10, 5], ['eel_rice', 3, 15, 5], ['emerald2', 1, 60, 2], ['deep_rod', 1, 90, 1], ['titan_shield', 1, 110, 1]] },
  moon: { name: '中秋節', icon: '🥮', color: '#ffe9a0', host: '賞月人', hello: '月亮還是同一個月亮。坐下來，肉快烤好了。', coin: 'moon_shard', food: 'mooncake', hat: 'rabbit_ears', boss: 'moonhare', bossName: '狂月兔',
    buff: { stat: 'regen', v: 1, text: '自然恢復速度加倍' }, gifts: [['cooked_meat', 10], ['jerky', 10], ['blueprint', 2], ['skill_book', 1]], special: [['leather', 10, 14, 5], ['sashimi', 3, 15, 5], ['treasure_map', 1, 40, 2], ['amethyst2', 1, 60, 2], ['tactical_bag', 1, 130, 1]] },
  hallow: { name: '萬聖節', icon: '🎃', color: '#ffa04a', host: '南瓜先生', hello: '不給糖就搗蛋。放心，我是活的，大概。', coin: 'pumpkin_candy', food: 'pumpkin_pie', hat: 'pumpkin_head', boss: 'jack', bossName: '南瓜王',
    buff: { stat: 'melee', v: 0.15, text: '近戰傷害 +15%' }, gifts: [['repair_kit', 3], ['adrenaline', 1], ['parts', 5], ['skill_book', 1]], special: [['pumpkin_soup', 3, 12, 5], ['molotov', 3, 18, 4], ['ruby2', 1, 60, 2], ['combat_gloves', 1, 60, 1], ['meteor_sword', 1, 140, 1]] },
};
export const FEST_IDS = Object.keys(FESTS) as FestId[];
export const FEST_BOSSES = FEST_IDS.map((id) => FESTS[id].boss);

// ---------- 日期 ----------
/** 農曆節日的國曆日期（月日）：春節、端午、中秋；到期前要補上之後的年份 */
export const LUNAR: Record<number, [number, number, number]> = {
  2026: [217, 619, 925], 2027: [206, 609, 915], 2028: [126, 528, 1003], 2029: [213, 616, 922], 2030: [203, 605, 912],
  2031: [123, 624, 1001], 2032: [211, 612, 919], 2033: [131, 601, 908], 2034: [219, 620, 927], 2035: [208, 610, 916],
};
/** 台灣時間的日序 */
export const dayKey = (ms: number) => Math.floor((ms + 8 * 36e5) / 864e5);
const at = (y: number, md: number) => Date.UTC(y, Math.floor(md / 100) - 1, md % 100) / 864e5;
export interface Fest { id: FestId; /** 第一天的日序，用來分辨不同年度 */ from: number; to: number }
function festsOf(y: number): Fest[] {
  const l = LUNAR[y], span = (id: FestId, d: number, a: number, b: number): Fest => ({ id, from: d - a, to: d + b });
  return [...(l ? [span('lunar', at(y, l[0]), 3, 14), span('dragon', at(y, l[1]), 5, 2), span('moon', at(y, l[2]), 5, 2)] : []),
    { id: 'hallow', from: at(y, 1024), to: at(y, 1102) }, { id: 'xmas', from: at(y, 1218), to: at(y, 1228) }, { id: 'newyear', from: at(y, 1229), to: at(y + 1, 105) }];
}
const around = (ms: number) => { const y = new Date(ms + 8 * 36e5).getUTCFullYear(); return [y - 1, y, y + 1].flatMap(festsOf).sort((a, b) => a.from - b.from); };
export const festAt = (ms: number): Fest | null => { const d = dayKey(ms); return around(ms).find((f) => d >= f.from && d <= f.to) ?? null; };
/** 接下來的活動 */
export const upcoming = (ms: number, n = 6) => around(ms).filter((f) => f.from > dayKey(ms)).slice(0, n);
export const dateText = (day: number) => { const d = new Date(day * 864e5); return `${d.getUTCFullYear()}/${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };

// ---------- 進度 ----------
/** gift、boss：上次領取與擊敗的日序；used：各商品已兌換次數 */
export interface FestState { id: FestId; from: number; to: number; on: boolean; gift: number; boss: number; used: number[]; /** 任務線：第幾步與這一步的計數，見 festquest.ts */ q?: { i: number; n: number } }
/** 依日期更新活動；活動剛開始時回傳 true */
export function syncFest(s: SaveData, ms: number): boolean {
  const f = festAt(ms), was = s.fest;
  if (!f) { if (was) was.on = false; return false; }
  if (was?.id === f.id && was.from === f.from) { was.on = true; return false; }
  s.fest = { ...f, on: true, gift: 0, boss: 0, used: [] };
  return true;
}
export const festOf = (s: SaveData) => (s.fest?.on ? FESTS[s.fest.id] : undefined);
export const festBonus = (s: SaveData, stat: string) => { const b = festOf(s)?.buff; return b?.stat === stat ? b.v : 0; };
export const giftReady = (s: SaveData, ms: number) => !!s.fest?.on && s.fest.gift !== dayKey(ms);
export const bossReady = (s: SaveData, ms: number) => !!s.fest?.on && s.fest.boss !== dayKey(ms);
export const BOSS_ZONE = 'forest';
export const DROP = { p: 0.4, boss: 25, /** 節慶會場最深處的首領 */ hall: 20 };

export function claimGift(s: SaveData, ms: number, r = Math.random()): Lot[] | string {
  const d = festOf(s);
  if (!d || !giftReady(s, ms)) return '今天已經領過了，明天再來';
  const got: Lot[] = [[d.coin, 10], [d.food, 2], d.gifts[Math.floor(r * d.gifts.length)]], undo = snapshot(s);
  for (const [id, n] of got) if (giveItem(s, id, n)) { undo(); return '背包已滿'; }
  s.fest!.gift = dayKey(ms);
  return got;
}
export interface Ware { id: ItemId; n: number; price: number; /** 整個活動期間可換的次數 */ max: number; /** 節慶限定，列在前面 */ own: boolean }
/** 每個節慶都有的補給 */
const SUPPLY: FestDef['special'] = [['bandage', 5, 8, 8], ['repair_kit', 2, 16, 5], ['iron_bar', 10, 14, 6], ['parts', 4, 18, 6], ['home_scroll', 1, 12, 5], ['adrenaline', 1, 20, 3], ['whetstone', 1, 25, 3], ['rift_shard', 1, 50, 2]];
/** used 依這裡的順序記錄次數，新品項只能接在後面；最多 20 項 */
export const waresOf = (d: FestDef): Ware[] => ([
  { id: d.hat, n: 1, price: 40, max: 1 }, { id: d.food, n: 2, price: 8, max: 20 }, { id: 'medkit', n: 2, price: 12, max: 5 },
  { id: 'blueprint', n: 2, price: 25, max: 3 }, { id: 'skill_book', n: 1, price: 45, max: 2 }, { id: 'token', n: 15, price: 15, max: 10 },
  ...[...SUPPLY, ...d.special].map(([id, n, price, max]) => ({ id, n, price, max })),
] as Omit<Ware, 'own'>[]).map((w, i, all) => ({ ...w, own: i < 2 || i >= all.length - d.special.length }));
/** 兌換商品；代幣以背包加避難所的箱櫃合計，優先使用背包 */
export function festBuy(s: SaveData, i: number): string | null {
  const d = festOf(s), w = d && waresOf(d)[i];
  if (!d || !w) return '活動已經結束';
  if ((s.fest!.used[i] ?? 0) >= w.max) return '已經換完了';
  if (stock(s, d.coin) < w.price) return '數量不足';
  const undo = snapshot(s);
  pay(s, { [d.coin]: w.price });
  if (giveItem(s, w.id, w.n)) { undo(); return '背包已滿'; }
  while (s.fest!.used.length <= i) s.fest!.used.push(0);
  s.fest!.used[i]++;
  return null;
}
export const validFest = (x: unknown) => { const f = x as FestState; return typeof f === 'object' && f !== null && Object.hasOwn(FESTS, f.id) && typeof f.on === 'boolean' && [f.from, f.to, f.gift, f.boss].every((n) => Number.isInteger(n) && n >= 0) && Array.isArray(f.used) && f.used.length <= 20 && f.used.every((n) => Number.isInteger(n) && n >= 0 && n <= 99) && (f.q === undefined || (typeof f.q === 'object' && f.q !== null && Number.isInteger(f.q.i) && f.q.i >= 0 && f.q.i <= 6 && Number.isInteger(f.q.n) && f.q.n >= 0 && f.q.n <= 999)); };

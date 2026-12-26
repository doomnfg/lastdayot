import { newStack } from './inventory.ts';
import type { Stack } from './inventory.ts';
import { isItem, item } from './items.ts';
import type { ItemId } from './items.ts';
import { RECIPES } from './recipes.ts';
import type { SaveData } from './save.ts';
import { sources } from './stock.ts';

/** 玩家市集：用代幣掛單買賣。物品在掛單時離開存檔，由資料庫保管到賣出或收回 */
export const M_POSTS = 10, M_BUYS = 20, M_OPEN = 8;
/** 掛單保留天數與賣出時的手續費 */
export const M_DAYS = 3, M_FEE = 0.05;
/** 價格範圍：參考價的倍率 */
export const M_LOW = 0.5, M_HIGH = 3;
export const M_MAX = 999;
/** 原料與只能搜到的物品的參考價（代幣）；其餘由配方推算 */
const VALUE: Partial<Record<ItemId, number>> = {
  wood: 0.1, stone: 0.1, fiber: 0.1, berries: 0.15, cloth: 0.3, hide: 0.7, scrap: 0.4, iron_ore: 0.4, copper_ore: 0.4, silver_ore: 1.5, titan_ore: 3, meteor_ore: 6, frost_core: 3, blood_crystal: 7, charcoal: 0.25, tape: 0.7, nails: 0.1, parts: 5, gunpowder: 0.8, blueprint: 12, empty_bottle: 0.1, alcohol: 0.8, seeds: 0.3, herb: 0.5,
  water: 0.5, dirty_water: 0.1, canned: 0.7, soda: 0.7, raw_meat: 0.4, mushroom: 0.5, carrot: 0.3, corn: 0.4, tomato: 0.4, potato: 0.4, raw_fish: 0.4, mackerel: 0.7, squid: 1, grouper: 3, tuna: 9, lanternfish: 14, coelacanth: 45,
  wheat: 0.3, rice: 0.4, cabbage: 0.4, pumpkin: 0.8, strawberry: 0.5, chili: 0.4, crucian: 0.5, carp: 0.9, catfish: 1.5, trout: 1.6, eel: 7, river_shrimp: 0.4, saury: 0.8, octopus: 1.6, spirit_carp: 5, iron_fish: 5, bone_fish: 5, flame_fish: 5, star_koi: 45, lobster: 10, puffer: 6,
  bandage: 0.8, painkiller: 1.5, medkit: 8, adrenaline: 14, antidote: 4, skill_book: 45, gene1: 30, treasure_map: 25, keycard: 15, lab_card: 15, bait: 0.4,
  ammo_9mm: 0.55, ammo_rifle: 1.8, shell: 0.5, decoy: 3, grenade: 4,
  ruby1: 12, emerald1: 12, sapphire1: 12, topaz1: 12, amethyst1: 12, ruby2: 38, emerald2: 38, sapphire2: 38, topaz2: 38, amethyst2: 38, ruby3: 115, emerald3: 115, sapphire3: 115, topaz3: 115, amethyst3: 115,
  apple: 0.4, orange: 0.4, peach: 0.45, pear: 0.45, cherry: 0.25, mango: 0.6, banana: 0.4, coconut: 0.8,
  sapling: 4, honey: 1.2, juice: 1.5, wine1: 3, wine2: 5, wine3: 10,
  dew_fruit: 3, frost_fruit: 5, bolt_fruit: 20,
  egg: 0.6, milk: 0.9, wool: 1, mark_might: 30, mark_mask: 30, mark_iron: 30, mark_tide: 30, mark_gene: 30,
  small_bag: 6, large_bag: 38, huge_bag: 60, pistol: 45, smg: 75, shotgun: 70, rifle: 90, machete: 16, helmet: 18, plate_vest: 65, whetstone: 20, scope: 25, ext_mag: 25, silencer: 25, repair_kit: 5,
  headlamp: 45, flashlight: 40, egg_griffin: 150, egg_drake: 200, sneakers: 45, riot_shield: 60, swat_vest: 90, harpoon: 65, deep_rod: 60, cutlass: 95, mallet: 110, hazmat: 95,
};
/** 不能交易：貨幣、傳說武器、異世界與節慶限定等沒有參考價的物品 */
const memo = new Map<string, number>();
/** 單件參考價；0 代表不能交易 */
export function worth(id: string): number {
  if (!isItem(id) || item(id).cat === '貨幣') return 0;
  const fix = VALUE[id as ItemId], old = memo.get(id);
  if (fix !== undefined) return fix;
  if (old !== undefined) return old;
  memo.set(id, 0); // 配方互相引用時不會無限遞迴
  let best = Infinity;
  for (const r of RECIPES) {
    if (r.out !== id) continue;
    let sum = 0;
    for (const [k, n] of Object.entries(r.cost)) { const w = k === 'token' ? 1 : worth(k); if (!w) { sum = Infinity; break; } sum += w * n; }
    best = Math.min(best, sum * 1.2 / r.n);
  }
  const v = Number.isFinite(best) ? best : 0;
  memo.set(id, v);
  return v;
}
/** 一筆掛單總價的範圍（代幣）；範圍過小時至少留 1 代幣的空間 */
export function priceRange(id: string, n: number): [number, number] {
  const v = worth(id) * n, lo = Math.max(1, Math.ceil(v * M_LOW));
  return [lo, Math.max(lo + 1, Math.floor(v * M_HIGH))];
}
/** 一筆最多幾件：與背包一格相同 */
export const lotMax = (id: string) => Math.min(M_MAX, item(id).stack);
export const payout = (price: number) => Math.max(1, price - Math.floor(price * M_FEE));
export const checkLot = (id: unknown, n: unknown, price: unknown): string | null => {
  if (!isItem(id) || !worth(id)) return '這個物品不能交易';
  if (!Number.isInteger(n) || (n as number) < 1 || (n as number) > lotMax(id)) return `一次最多 ${lotMax(id)} 個`;
  const [lo, hi] = priceRange(id, n as number);
  return Number.isInteger(price) && (price as number) >= lo && (price as number) <= hi ? null : `價格需在 ${lo} 到 ${hi} 代幣之間`;
};

export interface Lot { id: number; item: ItemId; n: number; price: number; at: number; name: string; own: boolean }
/** 自己的掛單；open 還在架上、sold 已賣出待領、late 到期待收回 */
export interface Mine { id: number; item: ItemId; n: number; price: number; at: number; state: 'open' | 'sold' | 'late' }
export interface Market { lots: Lot[]; mine: Mine[]; /** 今天還能掛單與購買的次數 */ posts: number; buys: number }
/** 進行中的交易，寫在存檔裡：斷線或關掉網頁後會以相同代號重送，不會重複扣款或遺失物品 */
export type Deal = { run: string } & ({ op: 'post'; item: ItemId; n: number; price: number } | { op: 'buy'; id: number; item: ItemId; n: number; price: number } | { op: 'take'; id: number });
export const validRun = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{16,40}$/.test(x);
const int = (x: unknown) => Number.isInteger(x) && (x as number) >= 1;
/** 檢查送到 Server 的內容；有問題時回傳原因 */
export function parseDeal(x: unknown): Deal | string {
  const d = x as Record<string, unknown>;
  if (typeof x !== 'object' || x === null || !validRun(d.run)) return '交易代號錯誤';
  if (d.op === 'take') return int(d.id) ? { op: 'take', run: d.run, id: d.id as number } : '掛單錯誤';
  if (d.op !== 'post' && d.op !== 'buy') return '不支援的操作';
  if (d.op === 'buy') return int(d.id) && isItem(d.item) && int(d.n) && int(d.price) ? { op: 'buy', run: d.run, id: d.id as number, item: d.item, n: d.n as number, price: d.price as number } : '掛單錯誤';
  const err = checkLot(d.item, d.n, d.price);
  return err ?? { op: 'post', run: d.run, item: d.item as ItemId, n: d.n as number, price: d.price as number };
}
/** 存檔裡的交易只檢查格式：之後調整價格範圍時，舊的交易仍要能讀回並退還 */
export const validDeals = (x: unknown) => Array.isArray(x) && x.length <= 20 && x.every((d) => (d as Deal)?.op === 'post' ? validRun(d.run) && isItem(d.item) && int(d.n) && int(d.price) : typeof parseDeal(d) !== 'string');

/** 全新、沒有強化、改裝或鎖定的物品才能掛單 */
const plain = (st: Stack) => !st.k && !st.m?.length && !st.u && !st.a?.length && !st.h && !st.g?.length && !st.e && st.d === newStack(st.id).d;
export const sellable = (s: SaveData, id: string) => sources(s).reduce((a, l) => a + l.reduce((b, x) => b + (x?.id === id && plain(x) ? x.n : 0), 0), 0);
/** 從背包（在家時加上箱櫃）取出要掛單的物品 */
export function takePlain(s: SaveData, id: string, n: number): boolean {
  if (sellable(s, id) < n) return false;
  for (const l of sources(s)) for (let i = l.length - 1; i >= 0 && n; i--) {
    const x = l[i];
    if (x?.id !== id || !plain(x)) continue;
    const m = Math.min(n, x.n); x.n -= m; n -= m;
    if (!x.n) l[i] = null;
  }
  return true;
}
/** 目前能掛單的物品 */
export const goodsOf = (s: SaveData): [ItemId, number][] => [...new Set(sources(s).flatMap((l) => l.flatMap((x) => (x && worth(x.id) ? [x.id as ItemId] : []))))].map((id): [ItemId, number] => [id, sellable(s, id)]).filter(([, n]) => n > 0);

// ---------- 資料庫：本機與線上共用 ----------
/** 內容與 cloud/migrations/0004_rush_market.sql 相同。buyer 為空代表還沒賣出；claimed 為收款或收回時的交易代號 */
export const MARKET_TABLE = `CREATE TABLE IF NOT EXISTS market (
  id INTEGER PRIMARY KEY AUTOINCREMENT, run TEXT NOT NULL UNIQUE,
  seller INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item TEXT NOT NULL, n INTEGER NOT NULL, price INTEGER NOT NULL, at INTEGER NOT NULL, day INTEGER NOT NULL,
  buyer INTEGER, bought TEXT, bday INTEGER, claimed TEXT
)`;
export const MARKET_INDEX = ['CREATE INDEX IF NOT EXISTS market_seller ON market(seller, day)', 'CREATE INDEX IF NOT EXISTS market_buyer ON market(buyer, bday)'];
const DAY = 864e5;
export const lateBefore = (now: number) => now - M_DAYS * DAY;
/** 參數：代號、賣家、物品、數量、價格、時間、日期。同一代號重送不會重複；超過每日次數或架上數量時不寫入 */
export const M_ADD = `INSERT INTO market (run, seller, item, n, price, at, day) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
  WHERE (SELECT count(*) FROM market WHERE seller = ?2 AND day = ?7) < ${M_POSTS} AND (SELECT count(*) FROM market WHERE seller = ?2 AND claimed IS NULL) < ${M_OPEN} ON CONFLICT (run) DO NOTHING`;
export const M_ADDED = 'SELECT 1 AS ok FROM market WHERE run = ? AND seller = ?';
/** 參數：買家、代號、日期、掛單、期限、價格、物品、數量 */
export const M_BUY = `UPDATE market SET buyer = ?1, bought = ?2, bday = ?3 WHERE id = ?4 AND buyer IS NULL AND claimed IS NULL AND seller <> ?1 AND at > ?5 AND price = ?6 AND item = ?7 AND n = ?8
  AND (SELECT count(*) FROM market WHERE buyer = ?1 AND bday = ?3) < ${M_BUYS}`;
export const M_BOUGHT = 'SELECT 1 AS ok FROM market WHERE id = ? AND buyer = ? AND bought = ?';
export const M_TAKE = 'UPDATE market SET claimed = ? WHERE id = ? AND seller = ? AND claimed IS NULL';
export const M_TAKEN = 'SELECT item, n, price, buyer FROM market WHERE id = ? AND seller = ? AND claimed = ?';
/** 參數：期限。架上的掛單 */
export const M_LIST = `SELECT m.id, m.item, m.n, m.price, m.at, m.seller, coalesce(p.name, '無名倖存者') AS name FROM market m JOIN players p ON p.id = m.seller WHERE m.buyer IS NULL AND m.claimed IS NULL AND m.at > ? ORDER BY m.id DESC LIMIT 300`;
export const M_MINE = 'SELECT id, item, n, price, at, buyer FROM market WHERE seller = ? AND claimed IS NULL ORDER BY id DESC';
export const M_COUNT = 'SELECT (SELECT count(*) FROM market WHERE seller = ?1 AND day = ?2) AS posts, (SELECT count(*) FROM market WHERE buyer = ?1 AND bday = ?2) AS buys, (SELECT count(*) FROM market WHERE seller = ?1 AND claimed IS NULL) AS open';
/** 參數：時間。清掉 30 天前已結清的紀錄 */
export const M_SWEEP = 'DELETE FROM market WHERE claimed IS NOT NULL AND at < ?';
export const sweepBefore = (now: number) => now - 30 * DAY;
export const M_WHY = { post: `今天的掛單次數已用完，或架上已有 ${M_OPEN} 筆`, buy: '這筆已經賣出、下架，或今天的購買次數已用完', take: '找不到這筆掛單，可能已經領過了' };
export interface LotRow { id: number; item: string; n: number; price: number; at: number; seller: number; name: string }
export interface MineRow { id: number; item: string; n: number; price: number; at: number; buyer: number | null }
export interface TakenRow { item: string; n: number; price: number; buyer: number | null }
/** 收回掛單的結果：賣出得代幣，沒賣出拿回物品 */
export const gainOf = (r: TakenRow): [ItemId, number] => (r.buyer === null ? [r.item as ItemId, r.n] : ['token', payout(r.price)]);
export function marketOf(lots: LotRow[], mine: MineRow[], c: { posts: number; buys: number; open: number }, me: number, now: number): Market {
  return {
    lots: lots.filter((x) => isItem(x.item)).map(({ seller, item: it, ...x }) => ({ ...x, item: it as ItemId, own: seller === me })),
    mine: mine.map(({ buyer, item: it, ...x }) => ({ ...x, item: it as ItemId, state: buyer !== null ? 'sold' : x.at > lateBefore(now) ? 'open' : 'late' })),
    posts: Math.max(0, Math.min(M_POSTS - c.posts, M_OPEN - c.open)), buys: Math.max(0, M_BUYS - c.buys),
  };
}

import { boonRank, BOONS, HAMLET, offerBoons } from './boon.ts';
import type { BoonId } from './boon.ts';
import { canUpgrade, FORGE_MAX, SMITH_END, SMITH_MAX } from './forge.ts';
import { giveItem } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { isGate, shopAt, swarmAt, themeOf } from './maze.ts';
import { clearPut, isFull, putIn } from './put.ts';
import type { Cost } from './recipes.ts';
import { DAY, maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot } from './stock.ts';
import { FORGE_COST, repairPrice } from './village.ts';
import { cure, WOUND_IDS } from './wounds.ts';
import { CAVE_CELL, hash, rng } from './worldgen.ts';
import type { World } from './worldgen.ts';
import { ZONES } from './zones.ts';

/** 微光小村：無盡迷宮第 15 層的安全區，用迷宮帶回的代幣與素材擴建。進度記在 maze.town */
export type HallId = 'store' | 'smith' | 'inn' | 'shop' | 'altar' | 'guild';
export type KitId = 'med' | 'ammo' | 'scout';
export interface Hamlet { /** 設施等級 */ lv: Partial<Record<HallId, number>>; /** 救回來的店主 */ folk: HallId[]; /** 倉庫 */ box?: Slot[]; /** 雜貨鋪今天賣掉的份數 */ sold?: { day: number; n: Partial<Record<string, number>> }; /** 選好的起始道具，以及上次領取是哪一天 */ kit?: KitId; kitDay?: number }
export interface HallDef { name: string; icon: string; color: string; keeper: string; x: number; z: number; /** 各級的說明 */ text: [string, string, string]; cost: [Cost, Cost, Cost] }
export const HALLS: Record<HallId, HallDef> = {
  store: { name: '倉庫', icon: '📦', color: '#d8a860', keeper: '老秤・桑德', x: -11, z: -11.5, text: ['保管 10 格物品，倒下也不會掉', '保管 20 格物品', '保管 30 格物品'],
    cost: [{ token: 40, stone: 20, iron_ore: 10 }, { token: 100, iron_ore: 20, parts: 6 }, { token: 200, iron_ore: 30, parts: 12, rift_shard: 2 }] },
  smith: { name: '鐵匠鋪', icon: '⚒️', color: '#ff8a5a', keeper: '鍛爐・葛蕾塔', x: 0, z: -12.5, text: ['修理裝備、強化到 +1', '修理半價，強化到 +2、費用少 15%', '強化到 +3、費用少 30%'],
    cost: [{ token: 60, stone: 20, iron_ore: 16 }, { token: 130, iron_ore: 24, parts: 8 }, { token: 240, iron_ore: 36, parts: 14, rift_shard: 3 }] },
  inn: { name: '旅店', icon: '🛏️', color: '#ffd080', keeper: '掌燈・米洛', x: 11, z: -11.5, text: ['休息後生命全滿，食物與水分補到 60', '補到 80，並治好所有傷勢', '補到 100，第 16～21 層傷害 +12%、受到的傷害 −6%'],
    cost: [{ token: 40, mushroom: 8, cloth: 8 }, { token: 100, mushroom: 14, cloth: 14 }, { token: 180, mushroom: 20, cloth: 20, rift_shard: 2 }] },
  shop: { name: '雜貨鋪', icon: '🧺', color: '#8fd48a', keeper: '背簍・娜娜', x: -13, z: 1, text: ['每天補貨：藥品、清水與回家捲軸', '多賣子彈、維修包與夾板', '多賣強心針、步槍彈與技能書'],
    cost: [{ token: 50, stone: 16, mushroom: 6 }, { token: 120, iron_ore: 16, parts: 6 }, { token: 220, parts: 14, rift_shard: 3 }] },
  altar: { name: '祈願祭壇', icon: '🔮', color: '#c8a0ff', keeper: '守燈人・伊蓮', x: 0, z: -2.5, text: ['每趟一次，把一個祝福換成新的', '也可以改成多得一個祝福', '每趟兩次，費用少 30%'],
    cost: [{ token: 60, stone: 24, mushroom: 8 }, { token: 140, stone: 40, blueprint: 4 }, { token: 260, blueprint: 8, rift_shard: 4 }] },
  guild: { name: '探險公所', icon: '🧭', color: '#7ac8ff', keeper: '嚮導・卡爾', x: 13, z: 1, text: ['每天一份起始道具，三選一', '起始道具份量增加', '起始道具份量再增加'],
    cost: [{ token: 50, stone: 20, iron_ore: 8 }, { token: 120, iron_ore: 20, blueprint: 3 }, { token: 220, parts: 12, blueprint: 6, rift_shard: 3 }] },
};
export const HALL_IDS = Object.keys(HALLS) as HallId[];
export const HALL_MAX = 3;
export const HAMLET_NAME = '微光小村';
export const ELDER = { name: '守村人・奧德', x: 3.4, z: 7.6 };
const NONE: Hamlet = { lv: {}, folk: [] };
export const townOf = (s: SaveData): Hamlet => s.maze.town ?? NONE;
const town = (s: SaveData): Hamlet => (s.maze.town ??= { lv: {}, folk: [] });
export const hallLv = (s: SaveData, id: HallId) => townOf(s).lv[id] ?? 0;
export const hasKeeper = (s: SaveData, id: HallId) => townOf(s).folk.includes(id);
/** 目前這一層是不是小村；每週挑戰維持原本的第 15 層 */
export const isHamlet = (s: SaveData, d = s.maze.d) => d === HAMLET && s.week === undefined && !s.arena && !s.rush && !s.mode;
export const inHamlet = (s: SaveData) => s.player.zone === 'maze' && isHamlet(s);
/** 整個村的規模：六棟的等級總和 */
export const hamletRank = (s: SaveData) => HALL_IDS.reduce((a, id) => a + hallLv(s, id), 0);

// ---------- 擴建 ----------
const key = (id: HallId) => `hamlet:${id}`;
export const hallKey = key;
export const nextCost = (s: SaveData, id: HallId): Cost | null => HALLS[id].cost[hallLv(s, id)] ?? null;
/** 第 3 級要先把店主救回來 */
export const hallLock = (s: SaveData, id: HallId) => (hallLv(s, id) >= HALL_MAX ? '已經是最高級' : hallLv(s, id) === 2 && !hasKeeper(s, id) ? `要先在第 4～14 層救回${HALLS[id].keeper}` : null);
export const STORE_SLOTS = [0, 10, 20, 30];
/** 放入材料，放滿就升級；字串為失敗原因 */
export function buildHall(s: SaveData, id: HallId, only?: string): { n: number; up: boolean } | string {
  const cost = nextCost(s, id), why = hallLock(s, id); if (!cost || why) return why ?? '已經是最高級';
  const n = putIn(s, key(id), cost, only), full = isFull(s, key(id), cost);
  if (!n && !full) return '身上沒有還缺的材料';
  if (!full) return { n, up: false };
  clearPut(s, key(id)); const t = town(s); t.lv[id] = hallLv(s, id) + 1;
  if (id === 'store') { const box = (t.box ??= []); while (box.length < STORE_SLOTS[t.lv.store!]) box.push(null); }
  if (id === 'guild') t.kit ??= 'med';
  return { n, up: true };
}

// ---------- 鐵匠鋪 ----------
export const fixPrice = (s: SaveData, st: Slot) => repairPrice(st, hallLv(s, 'smith') > 1 ? 1 : 0);
export function fixGear(s: SaveData, st: Slot): string | null {
  const n = fixPrice(s, st); if (!hallLv(s, 'smith')) return '鐵匠鋪還沒蓋好'; if (!st || !n) return '耐久已滿';
  if (!pay(s, { token: n })) return '代幣不足';
  st.d = item(st.id).dur; return null;
}
export const honeCost = (s: SaveData, st: NonNullable<Slot>): Cost => { const c = FORGE_COST[st.u ?? 0]; return { ...c, token: Math.ceil(c.token! * [1, 1, 0.85, 0.7][hallLv(s, 'smith')] - 1e-9) }; };
export const honeLock = (s: SaveData, st: Slot) => (!st || !canUpgrade(st.id) ? '這件物品不能強化' : (st.u ?? 0) >= FORGE_MAX ? '已達最高強化' : (st.u ?? 0) >= SMITH_MAX ? SMITH_END : (st.u ?? 0) >= hallLv(s, 'smith') ? `鐵匠鋪 ${(st.u ?? 0) + 1} 級才能強化` : null);
export function hone(s: SaveData, st: Slot): string | null {
  const why = honeLock(s, st); if (why || !st) return why;
  if (!pay(s, honeCost(s, st))) return '材料不足';
  st.u = (st.u ?? 0) + 1; return null;
}

// ---------- 旅店 ----------
export const INN = { price: 8, food: [0, 60, 80, 100], min: 60, last: 21 };
export function restInn(s: SaveData): string | null {
  const lv = hallLv(s, 'inn'), p = s.player; if (!lv) return '旅店還沒蓋好';
  if (!pay(s, { token: INN.price })) return '代幣不足';
  s.time += INN.min; p.hp = maxHp(s); p.food = Math.max(p.food, INN.food[lv]); p.water = Math.max(p.water, INN.food[lv]); p.warm = 100;
  if (lv > 1) cure(s, WOUND_IDS);
  if (lv > 2) (s.maze.run ??= { boons: {}, deep: HAMLET }).rest = 1;
  return null;
}

// ---------- 雜貨鋪 ----------
/** 物品、一份的數量、價格、每天幾份、需要的等級 */
export const GOODS: [ItemId, number, number, number, number][] = [
  ['bandage', 4, 6, 3, 1], ['medkit', 1, 10, 3, 1], ['water', 4, 6, 3, 1], ['stew', 2, 9, 2, 1], ['home_scroll', 1, 12, 2, 1],
  ['ammo_9mm', 30, 18, 3, 2], ['shell', 15, 16, 2, 2], ['arrow', 30, 12, 3, 2], ['repair_kit', 1, 8, 2, 2], ['splint', 2, 8, 1, 2], ['antidote', 2, 9, 1, 2],
  ['adrenaline', 1, 16, 2, 3], ['ammo_rifle', 15, 28, 2, 3], ['grenade', 3, 16, 2, 3], ['skill_book', 1, 60, 1, 3],
];
export const dayNo = (s: SaveData) => Math.floor(s.time / DAY);
export const goodsLeft = (s: SaveData, i: number) => { const t = townOf(s).sold; return GOODS[i][3] - (t?.day === dayNo(s) ? t.n[GOODS[i][0]] ?? 0 : 0); };
export function buyGoods(s: SaveData, i: number): string | null {
  const g = GOODS[i]; if (!g || hallLv(s, 'shop') < g[4]) return '還沒有賣這個'; if (goodsLeft(s, i) < 1) return '今天賣完了';
  const undo = snapshot(s); if (!pay(s, { token: g[2] })) return '代幣不足';
  if (giveItem(s, g[0], g[1])) { undo(); return '背包已滿'; }
  const t = town(s); if (t.sold?.day !== dayNo(s)) t.sold = { day: dayNo(s), n: {} };
  t.sold!.n[g[0]] = (t.sold!.n[g[0]] ?? 0) + 1; return null;
}

// ---------- 祈願祭壇 ----------
export const PRAY = { swap: 20, more: 45, off: 0.3 };
export const prayMax = (s: SaveData) => (hallLv(s, 'altar') > 2 ? 2 : 1);
export const prayLeft = (s: SaveData) => (s.maze.run ? prayMax(s) - (s.maze.run.pray ?? 0) : 0);
export const prayCost = (s: SaveData, k: 'swap' | 'more') => Math.ceil(PRAY[k] * (hallLv(s, 'altar') > 2 ? 1 - PRAY.off : 1) - 1e-9);
/** 換掉一個祝福，或多得一個；付款後出現三選一 */
export function pray(s: SaveData, drop: BoonId | null, r: () => number = Math.random): string | null {
  const lv = hallLv(s, 'altar'), run = s.maze.run; if (!lv || !run) return '祭壇還沒修好'; if (!drop && lv < 2) return '祭壇 2 級才能多得一個祝福';
  if (run.offer) return '先選好眼前的祝福'; if (prayLeft(s) < 1) return '這一趟已經祈願過了';
  if (drop && !boonRank(s, drop)) return '沒有這個祝福'; if (drop === 'phoenix' && run.used) return '不屈已經用掉，不能交換';
  if (!drop && !(Object.keys(BOONS) as BoonId[]).some((id) => boonRank(s, id) < BOONS[id].max)) return '所有祝福都已滿級';
  if (!pay(s, { token: prayCost(s, drop ? 'swap' : 'more') })) return '代幣不足';
  if (drop) { const n = boonRank(s, drop) - 1; if (n) run.boons[drop] = n; else delete run.boons[drop]; s.player.hp = Math.min(s.player.hp, maxHp(s)); }
  run.pray = (run.pray ?? 0) + 1; if (!offerBoons(s, r, drop ?? undefined)) offerBoons(s, r); return null;
}

// ---------- 探險公所 ----------
export const KITS: Record<KitId, { name: string; icon: string; items: [ItemId, [number, number, number]][] }> = {
  med: { name: '救護包', icon: '🩹', items: [['bandage', [3, 5, 8]], ['medkit', [1, 2, 3]], ['adrenaline', [0, 0, 1]]] },
  ammo: { name: '彈藥包', icon: '🎯', items: [['arrow', [15, 25, 40]], ['ammo_9mm', [15, 30, 50]], ['grenade', [0, 2, 3]]] },
  scout: { name: '探路包', icon: '🔦', items: [['home_scroll', [1, 1, 2]], ['water', [2, 4, 6]], ['stew', [1, 2, 3]]] },
};
export const KIT_IDS = Object.keys(KITS) as KitId[];
export const kitItems = (id: KitId, lv: number): [ItemId, number][] => KITS[id].items.map(([i, n]) => [i, n[Math.max(1, lv) - 1]] as [ItemId, number]).filter((x) => x[1] > 0);
export function pickKit(s: SaveData, id: KitId): string | null { if (!hallLv(s, 'guild')) return '探險公所還沒蓋好'; town(s).kit = id; return null; }
/** 從第 1 層或小村出發時領取，每天一次；回傳要給的東西 */
export function startKit(s: SaveData): [ItemId, number][] | null {
  const t = s.maze.town, lv = hallLv(s, 'guild');
  if (!t?.kit || !lv || s.week !== undefined || (s.maze.d !== 1 && s.maze.d !== HAMLET) || t.kitDay === dayNo(s)) return null;
  t.kitDay = dayNo(s); return kitItems(t.kit, lv);
}

// ---------- 受困的旅人 ----------
export const GUEST = { from: 4, to: 14, odds: 0.35, cost: { bandage: 2, water: 1 } as Cost, near: 9 };
const SAVED = 'hamlet:guest';
/** 這一層有沒有等人來救的店主；救過或排列重置後才會換人 */
export function guestAt(s: SaveData, seed: number, gone: string[], d = s.maze.d): HallId | null {
  if (s.week !== undefined || d < GUEST.from || d > GUEST.to || isGate(d) || swarmAt(seed, d) || shopAt(seed, d) || gone.includes(SAVED)) return null;
  const R = rng((seed ^ hash(`guest${d}`)) >>> 0), left = HALL_IDS.filter((id) => !hasKeeper(s, id));
  return !left.length || R() >= GUEST.odds ? null : left[Math.floor(R() * left.length)];
}
/** 站在離樓梯最遠的火把旁 */
export function guestSpot(w: World): { x: number; z: number; rot: number } | null {
  const far = (o: { x: number; z: number }) => Math.min(...w.stairs!.map((t) => Math.hypot(t.x - o.x, t.z - o.z))), inside = (o: { x: number; z: number }) => !!w.den && Math.max(Math.abs(o.x - w.den.x), Math.abs(o.z - w.den.z)) < w.den.r + 1;
  const at = w.decor.filter((t) => t.t === 'torch' && far(t) > 5 && !inside(t)).sort((a, b) => far(b) - far(a))[0];
  return at ? { x: at.x + Math.sin(at.rot) * 1.3, z: at.z + Math.cos(at.rot) * 1.3, rot: at.rot } : null;
}
export function saveGuest(s: SaveData, id: HallId, gone: string[]): string | null {
  if (hasKeeper(s, id) || gone.includes(SAVED)) return '已經脫困了'; if (!pay(s, GUEST.cost)) return `需要${Object.entries(GUEST.cost).map(([i, n]) => `${item(i).name} ×${n}`).join('、')}`;
  gone.push(SAVED); town(s).folk.push(id); return null;
}

// ---------- 地圖 ----------
const PLAN = ['###############', '###############', '###############', '####.......####', '###.........###', '###.........###', '###.........###', '###.........###', '###.........###', '###.........###', '###.........###', '#####.....#####', '###############', '###############', '###############'];
export const HAMLET_STAIRS = { up: { x: -14, z: 11 }, down: { x: 14, z: 11 }, portal: { x: 0, z: 15 } };
/** 手工排好的固定地圖：沒有敵人、箱子與資源 */
export function hamletWorld(): World {
  const half = ZONES.maze.half, N = half * 2 / CAVE_CELL, w: World = { nodes: [], boxes: [], enemies: [], walls: [], pumps: [], decor: [], theme: themeOf(HAMLET), hamlet: true };
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (PLAN[r][c] !== '#') continue; let e = c; while (PLAN[r][e + 1] === '#') e++;
    w.walls.push({ x: ((c + e + 1) / 2) * CAVE_CELL - half, z: (r + 0.5) * CAVE_CELL - half, w: (e - c + 1) * CAVE_CELL, d: CAVE_CELL }); c = e;
  }
  w.start = HAMLET_STAIRS.up; w.stairs = (['up', 'down', 'portal'] as const).map((k) => ({ k, ...HAMLET_STAIRS[k] }));
  for (const [x, z] of [[-12.2, 9.4], [12.2, 9.4], [-2.4, 14], [2.4, 14], [-5.6, -8.2], [5.6, -8.2], [-7.4, 4.6], [7.4, 4.6]]) w.decor.push({ t: 'torch', x, z, rot: 0 });
  return w;
}

// ---------- 存檔 ----------
/** 輪迴後保留設施、店主與選好的道具；倉庫裡的東西跟背包一樣留在上一輪 */
export function keepHamlet(t: Hamlet): Hamlet { return { lv: { ...t.lv }, folk: [...t.folk], ...(t.lv.store ? { box: Array<Slot>(STORE_SLOTS[t.lv.store]).fill(null) } : {}), ...(t.kit ? { kit: t.kit } : {}) }; }
export function validHamlet(x: unknown, slots: (v: unknown, n: number) => boolean): boolean {
  if (x === undefined) return true; const t = x as Hamlet, obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v), int = (v: unknown, lo: number, hi: number) => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  if (!obj(t) || !obj(t.lv) || !Object.entries(t.lv).every(([k, n]) => Object.hasOwn(HALLS, k) && int(n, 1, HALL_MAX))) return false;
  if (!Array.isArray(t.folk) || new Set(t.folk).size !== t.folk.length || !t.folk.every((k) => typeof k === 'string' && Object.hasOwn(HALLS, k)) || HALL_IDS.some((k) => t.lv[k] === 3 && !t.folk.includes(k))) return false;
  if (t.lv.store ? !Array.isArray(t.box) || t.box.length !== STORE_SLOTS[t.lv.store] || !slots(t.box, STORE_SLOTS[t.lv.store]) : t.box !== undefined) return false;
  if (t.sold !== undefined && (!obj(t.sold) || !int(t.sold.day, 0, 1e7) || !obj(t.sold.n) || !Object.entries(t.sold.n).every(([k, n]) => { const g = GOODS.find((q) => q[0] === k); return !!g && int(n, 1, g[3]); }))) return false;
  return (t.kit === undefined || (Object.hasOwn(KITS, t.kit) && !!t.lv.guild)) && (t.kitDay === undefined || int(t.kitDay, 0, 1e7));
}

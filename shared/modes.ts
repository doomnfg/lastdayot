import { newStack } from './inventory.ts';
import type { ItemId } from './items.ts';
import { maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { trialSave } from './weekly.ts';
import { openSpot, rng } from './worldgen.ts';
import type { World } from './worldgen.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 使用臨時角色的長局模式：守住火種、末日列車與礦車追逐 */
export type ModeId = 'flame' | 'express' | 'cart';
export interface ModeDef { name: string; icon: string; zone: ZoneId; unit: string; text: string; tips: string[] }
export const MODES: Record<ModeId, ModeDef> = {
  flame: {
    name: '守住火種', icon: '🔥', zone: 'forest', unit: '夜', text: '森林中央的營火不能熄滅。白天砍柴、搜刮補給、救回受困的倖存者；夜裡擋住撲向火光的怪物，一夜比一夜難。',
    tips: ['站在火邊按 E 把身上的原木丟進火裡；怪物打到營火也會讓火變小', '救回來的人會輪流擔任弓手、伐木工與醫護，一直幫忙到最後', '每 5 夜有一隻首領。火熄了或你倒下就結束，撐過的夜數照樣算成績'],
  },
  express: {
    name: '末日列車', icon: '🚂', zone: 'gas', unit: '站', text: '開著老火車橫越荒野。白天靠站搜煤，入夜後列車開動，守住車頭不讓怪物拆掉；五站之後，在終點打一場決戰。',
    tips: ['煤要搬回車頭投進爐膛，一次最多扛 3 份，扛著會變慢；沒煤時列車會慢下來', '車頭壞掉或你倒下就結束。站在車頭旁可以用 1 份煤的蒸汽修理', '在車站待太久會引來愈來愈多怪物，煤夠了就拉汽笛出發', '每到一站可以加掛一節車廂：砲塔、醫療或儲煤，選同一種會升級', '出發前選下一段路：雪原、隧道或廢城，敵人、路況和抵達後的獎勵都不同'],
  },
  cart: {
    name: '礦車追逐', icon: '🛤️', zone: 'mine_b3', unit: '段', text: '修好的礦車一路衝進沒人到過的坑道，後面全是追兵。切換三條軌道閃避落石與路障，邊跑邊打退跳上來的礦工，跑得愈遠愈快。',
    tips: ['上下移動切換軌道，每按一次換一條；攻擊照常使用', '撞到落石或路障車體少一格，剩 0 格就結束；收集金礦可以修理', '每跑完一段會加速，追兵也更多'],
  },
};
export const MODE_IDS = Object.keys(MODES) as ModeId[];
/** 每週獎勵的階段；存檔只記領到第幾階，新的階段只能加在尾端 */
export const DEPTHS: Record<ModeId, number[]> = { flame: [1, 3, 5, 7, 10, 15, 20, 25, 30], express: [1, 2, 3, 4, 5, 6, 8, 10], cart: [1, 2, 4, 6, 8, 11, 14, 18] };
export const topOf = (id: ModeId) => DEPTHS[id].at(-1)!;
/** 成績的說法；列車第 6 站起是終點之後的遠荒 */
export const depthText = (id: ModeId, n: number) => (id !== 'express' || n < 6 ? `${n} ${MODES[id].unit}` : n === 6 ? '終點獲勝' : n < 10 ? `遠荒第 ${n - 6} 站` : '遠荒決戰獲勝');
/** 達到最高階的紀念外觀；只看最佳成績，不必另外存 */
export const SOUVENIR: Record<ModeId, { name: string; icon: string; title: string }> = { flame: { name: '守火者披風', icon: '🧣', title: '守火者' }, express: { name: '列車長帽', icon: '🎩', title: '末班車的主人' }, cart: { name: '礦工頭燈', icon: '⛑️', title: '地底疾風' } };
export const FLAME_CAPE = 7;
export const HATS = ['express', 'cart'] as const;
export const souvenirWon = (s: Pick<SaveData, 'modes'>, id: ModeId) => modeBest(s, id) >= topOf(id);
export const wearsSouvenir = (s: Pick<SaveData, 'look'>, id: ModeId) => (id === 'flame' ? s.look?.cape === FLAME_CAPE && !s.look.robe : s.look?.hat === id);
/** 穿上或脫下；傳承外觀會蓋住披風，穿披風時先脫下 */
export function wearSouvenir(s: SaveData, id: ModeId): boolean {
  if (!souvenirWon(s, id)) return false; const l = (s.look ??= { dye: {} }), on = wearsSouvenir(s, id);
  if (id === 'flame') { if (on) delete l.cape; else { l.cape = FLAME_CAPE; delete l.robe; } } else if (on) delete l.hat; else l.hat = id;
  return true;
}
export const validSouvenir = (s: Pick<SaveData, 'modes' | 'look'>) => (s.look?.cape !== FLAME_CAPE || souvenirWon(s, 'flame')) && (s.look?.hat === undefined || souvenirWon(s, s.look.hat));
/** 最佳成績永久保留；獎勵每週每階一次 */
export interface ModeLog { week: number; got: Partial<Record<ModeId, number>>; best: Partial<Record<ModeId, number>>; /** 還沒選技能的熟練度（modeprize.ts） */ owe?: number[] }
export const modeGot = (s: Pick<SaveData, 'modes'>, week: number, id: ModeId) => (s.modes?.week === week ? s.modes.got[id] ?? 0 : 0);
export const modeBest = (s: Pick<SaveData, 'modes'>, id: ModeId) => s.modes?.best[id] ?? 0;
export const validModes = (x: unknown) => {
  const m = x as ModeLog, map = (o: unknown, hi: (id: ModeId) => number) => typeof o === 'object' && o !== null && Object.entries(o).every(([k, n]) => MODE_IDS.includes(k as ModeId) && Number.isInteger(n) && n >= 0 && n <= hi(k as ModeId));
  return typeof m === 'object' && m !== null && Number.isInteger(m.week) && m.week >= 0 && map(m.got, (id) => DEPTHS[id].length) && map(m.best, () => 9999)
    && (m.owe === undefined || (Array.isArray(m.owe) && m.owe.length > 0 && m.owe.length <= 1000 && m.owe.every((n) => Number.isInteger(n) && n > 0 && n <= 60)));
};
/** 臨時角色；裝備固定，不會寫回玩家的存檔 */
export function modeSave(id: ModeId, week: number): SaveData {
  const s = trialSave(week, { name: '', icon: '', text: '' });
  s.mode = id; s.time = 7 * 60;
  const put = (k: ItemId, n = 1) => { const i = s.inv.indexOf(null); if (i >= 0) s.inv[i] = { ...newStack(k), n }; };
  if (id === 'flame') { put('iron_hatchet'); put('wood', 20); }
  put('ammo_9mm', 99);
  const at = id === 'cart' ? { x: 0, z: 0 } : id === 'flame' ? { x: 0, z: 4 } : { x: 0, z: 4.5 };
  Object.assign(s.player, { zone: MODES[id].zone, ...at }); s.player.hp = maxHp(s);
  return s;
}
// ---------- 礦車追逐 ----------
export const CART = { hp: 5, /** 軌道間距 */ lane: 2.6, /** 一段的長度 */ leg: 260, /** 每排障礙間隔的秒數 */ every: 1.05, /** 撞擊後的無敵秒數 */ safe: 1.1, /** 修 1 格需要的金礦 */ fix: 12, alive: 7, slow: 9, top: 19 };
/** 每秒前進的距離；跑完愈多段愈快 */
export const cartSpeed = (n: number) => Math.min(CART.top, CART.slow + n * 1.1);
/** 下一排障礙：一定留一條路，而且離上一排的空路最多一條軌道 */
export function cartRow(n: number, from: number, R: () => number = Math.random): { block: number[]; ore: number | null; free: number } {
  const near = [-1, 0, 1].filter((l) => Math.abs(l - from) <= 1), free = near[Math.floor(R() * near.length)], rest = [-1, 0, 1].filter((l) => l !== free);
  const two = R() < Math.min(0.75, 0.25 + n * 0.08), block = two ? rest : [rest[Math.floor(R() * 2)]];
  return { block, ore: R() < 0.55 ? free : null, free };
}
export function cartFoes(n: number, R: () => number = Math.random): EnemyType[] {
  if (n % 3 === 0 && R() < 0.3) return ['breaker'];
  const pool: EnemyType[] = ['miner', 'miner', 'runner', ...(n >= 3 ? ['crawler', 'stalker'] as EnemyType[] : [])];
  return Array.from({ length: 1 + Math.min(2, Math.floor(R() * (1 + n * 0.35))) }, () => pool[Math.floor(R() * pool.length)]);
}
export const cartPower = (n: number, big: boolean) => (big ? { hp: 0.5 + 0.06 * n, dmg: 0.5 } : { hp: 0.5 + 0.09 * Math.min(12, n) + 0.04 * Math.max(0, n - 12), dmg: 0.45 + 0.05 * Math.min(12, n) + 0.02 * Math.max(0, n - 12) });
/** 三座車站都修好才能出發 */
export const cartLock = (s: Pick<SaveData, 'rail'>) => ((s.rail?.n ?? 0) < 3 ? `先修好廢棄礦坑的三座礦車車站（${s.rail?.n ?? 0}/3）` : null);
const EMPTY = (): World => ({ nodes: [], boxes: [], enemies: [], walls: [], pumps: [], decor: [] });

// ---------- 守住火種 ----------
export const FLAME = {
  /** 火的上限與開局量 */ max: 100, start: 70, /** 一塊原木增加的火勢 */ log: 4, /** 白天、夜晚每秒消耗 */ day: 0.35, night: 0.75, /** 每過一夜消耗增加 */ up: 0.04, burnMax: 1.6,
  /** 白天與夜晚的秒數 */ light: 48, dark: 52, /** 敵人打到營火時，傷害換算成火勢 */ hit: 0.16, /** 火勢低於此值時警告 */ low: 25,
  alive: 18, boss: 5, trees: 34, crates: 3, /** 伐木工每秒添柴、醫護每秒治療、弓手傷害 */ chop: 0.32, heal: 2.2, bow: 15, helpers: 8,
};
export const flameBurn = (night: number, dark: boolean) => Math.min(FLAME.burnMax, (dark ? FLAME.night : FLAME.day) + FLAME.up * night);
/** 第 n 夜（從 1 起算）的敵人，依出場順序 */
export function flameWave(n: number, R: () => number = Math.random): EnemyType[] {
  const pool: EnemyType[] = ['walker', 'walker', 'walker', ...(n >= 2 ? ['runner', 'crawler'] as EnemyType[] : []), ...(n >= 3 ? ['bloater', 'runner'] as EnemyType[] : []), ...(n >= 4 ? ['stalker', 'screamer'] as EnemyType[] : []), ...(n >= 6 ? ['brute', 'breaker'] as EnemyType[] : []), ...(n >= 8 ? ['mutant', 'brute'] as EnemyType[] : [])];
  return [...Array.from({ length: Math.min(34, 7 + n * 3) }, () => pool[Math.floor(R() * pool.length)]), ...(n % FLAME.boss ? [] : [FLAME_BOSSES[(n / FLAME.boss - 1) % FLAME_BOSSES.length]])];
}
export const FLAME_BOSSES: EnemyType[] = ['butcher', 'warden', 'titan', 'chimera'];
export const flamePower = (n: number, boss: boolean) => (boss ? { hp: 0.35 + 0.05 * n, dmg: 0.6 + 0.03 * n } : { hp: 0.8 + 0.13 * Math.min(15, n) + 0.05 * Math.max(0, n - 15), dmg: 0.65 + 0.06 * Math.min(15, n) + 0.02 * Math.max(0, n - 15) });
export type Helper = 'bow' | 'axe' | 'med';
export const HELPERS: Record<Helper, { name: string; icon: string; text: string }> = { bow: { name: '弓手', icon: '🏹', text: '射擊靠近火光的怪物' }, axe: { name: '伐木工', icon: '🪓', text: '持續為營火添柴' }, med: { name: '醫護', icon: '⛑️', text: '在火邊時持續治療你' } };
export const helperOf = (i: number): Helper => (['bow', 'axe', 'bow', 'med'] as const)[i % 4];
/** 白天受困的倖存者與看守的喪屍 */
export const captors = (day: number): EnemyType[] => Array.from({ length: Math.min(5, 2 + Math.floor(day / 3)) }, (_, i) => (i % 3 === 2 ? 'runner' : 'walker'));

// ---------- 末日列車 ----------
export const EXPRESS = {
  /** 途中的站數，最後一站是終點 */ stops: 5, /** 打倒末班車長後可以繼續開進遠荒，抵達這一站再打一場決戰 */ far: 9, /** 列車甲板的範圍 */ deck: { x0: -16, x1: 8.6, z: 2.3 }, engine: { x: 12.6, z: 0, w: 7.4, d: 3.2 }, hp: 900,
  /** 煤的上限、開局量與每份的量 */ coal: 100, start: 25, load: 12, carry: 3, slow: 0.06, /** 至少多少才能出發 */ need: 45,
  /** 行駛時每秒耗煤、有煤與沒煤時每秒前進的路程 */ burn: 1.5, fast: 2, crawl: 0.75, leg: 100, /** 一份煤修理的耐久 */ fix: 130, /** 車站安全的秒數 */ calm: 45,
  piles: 8, crates: 3, alive: 15,
};
/** 下一段路：敵人、路況與抵達後的獎勵各不相同；剛走過的路不會連續出現 */
export type RouteId = 'snow' | 'tunnel' | 'city';
export interface Route { name: string; icon: string; color: string; foes: string; road: string; prize: string; /** 早期就有的敵人與第三段起加入的 */ pool: [EnemyType[], EnemyType[]]; /** 數量、耗煤與路程倍率 */ n: number; burn: number; len: number }
export const ROUTES: Record<RouteId, Route> = {
  snow: { name: '雪原', icon: '❄️', color: '#bfe6ff', foes: '凍屍與冰牙狼，跑得快', road: '天氣太冷，煤多燒 30%', prize: '抵達後多 4 堆煤', pool: [['frostbit', 'frostbit', 'icefang'], ['icefang', 'frostling']], n: 1, burn: 1.3, len: 1 },
  tunnel: { name: '隧道', icon: '🕳️', color: '#c9a25c', foes: '礦工與爬行者，數量多兩成', road: '是捷徑，路程短 25%', prize: '抵達後多 1 個軍用箱', pool: [['miner', 'crawler', 'rat', 'crawler'], ['miner', 'brute']], n: 1.2, burn: 1, len: 0.75 },
  city: { name: '廢城', icon: '🏚️', color: '#ff9a6a', foes: '掠奪者與槍手，會遠距離開火', road: '鐵軌平整，沒有額外影響', prize: '抵達後補給子彈與急救包', pool: [['raider', 'gunner', 'raider', 'runner'], ['soldier', 'breaker']], n: 1, burn: 1, len: 1 },
};
export const ROUTE_IDS = Object.keys(ROUTES) as RouteId[];
export const routesAfter = (last: RouteId | null) => ROUTE_IDS.filter((r) => r !== last);
/** 車廂升級：每到一站選一節，選同一種就升級 */
export type CarId = 'gun' | 'med' | 'tender';
export const CAR_MAX = 3;
export const CARS: Record<CarId, { name: string; icon: string; color: string; text: (lv: number) => string }> = {
  gun: { name: '砲塔車廂', icon: '🔫', color: '#ff9a48', text: (lv) => `${lv} 座砲塔自動射擊 ${CAR.gun.range} 公尺內的敵人，每發 ${carGun(lv)} 傷害` },
  med: { name: '醫療車廂', icon: '🚑', color: '#7dffa0', text: (lv) => `在車上每秒恢復 ${Math.round(CAR.med.heal * lv * 1000) / 10}% 生命，每到一站再給 ${lv} 個急救包` },
  tender: { name: '儲煤車廂', icon: '⛏️', color: '#c9a25c', text: (lv) => `耗煤 −${Math.round(CAR.tender.save * lv * 100)}%，每到一站自動補 ${CAR.tender.coal * lv} 煤` },
};
export const CAR_IDS = Object.keys(CARS) as CarId[];
export const CAR = { gun: { range: 12, cd: 0.7, dmg: 16 }, med: { heal: 0.006 }, tender: { save: 0.18, coal: 10 } };
export const carGun = (lv: number) => CAR.gun.dmg + lv * 8;
export function rideWave(leg: number, R: () => number = Math.random, route?: RouteId): EnemyType[] {
  if (route) { const r = ROUTES[route], pool = [...r.pool[0], ...(leg >= 3 ? r.pool[1] : [])]; return Array.from({ length: Math.round((9 + leg * 4) * r.n) }, () => pool[Math.floor(R() * pool.length)]); }
  const pool: EnemyType[] = leg % 2 ? ['walker', 'runner', 'runner', 'crawler', ...(leg >= 3 ? ['stalker', 'brute'] as EnemyType[] : [])] : ['raider', 'gunner', 'raider', 'runner', ...(leg >= 4 ? ['soldier', 'breaker'] as EnemyType[] : [])];
  return Array.from({ length: 9 + leg * 4 }, () => pool[Math.floor(R() * pool.length)]);
}
export const stopFoes = (leg: number): EnemyType[] => Array.from({ length: 4 + leg }, (_, i) => (i % 4 === 3 ? 'runner' : i % 5 === 4 ? 'bloater' : 'walker'));
export const expressPower = (leg: number, boss: boolean) => (boss ? (leg > 6 ? { hp: 2, dmg: 1.25 } : { hp: 1.1, dmg: 0.95 }) : { hp: 0.75 + 0.16 * leg, dmg: 0.6 + 0.08 * leg });

export function modeWorld(id: ModeId, week: number): World {
  const w = EMPTY(), R = rng((week + 1) * 7919 + (id === 'flame' ? 1 : 2));
  if (id === 'flame') {
    w.start = { x: 0, z: 4 };
    w.decor.push({ t: 'torch', x: 0, z: 0.2, rot: 0 }, { t: 'tent', x: -6.5, z: -4, rot: 0.6 }, { t: 'logs', x: 5, z: -4.5, rot: 0.4 });
    w.nodes = plantTrees(w, FLAME.trees, 0, R);
    for (let i = 0; i < 14; i++) { const a = R() * 6.28, r = 12 + R() * 20; w.nodes.push({ id: `fr${i}`, t: i % 2 ? 'rock' : 'bush', x: Math.sin(a) * r, z: Math.cos(a) * r, rot: R() * 6, s: 1 }); }
  } else w.start = id === 'cart' ? { x: 0, z: 0 } : { x: 0, z: 4.5 };
  return w;
}
/** 補種樹木；離營火 9 公尺以上，不和現有的樹重疊 */
export function plantTrees(w: World, n: number, day: number, R: () => number = Math.random) {
  const out: World['nodes'] = [];
  for (let i = 0, t = 0; i < n && t < n * 12; t++) {
    const a = R() * 6.28, r = 9.5 + R() * 17, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if ([...w.nodes, ...out].some((o) => Math.hypot(o.x - x, o.z - z) < 2.2) || w.decor.some((o) => Math.hypot(o.x - x, o.z - z) < 3.5)) continue;
    out.push({ id: `ft${day}_${i++}`, t: 'tree', x, z, rot: R() * 6, s: 0.9 + R() * 0.3 });
  }
  return out;
}
export const spotIn = (w: World, z: ZoneId, seed: number, r: number) => openSpot(z, w, seed, r);

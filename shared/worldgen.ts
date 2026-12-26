import { BOUND, hallAt, PLAZA, SPOTS } from './townmap.ts';
import type { HallId, Tier } from './townmap.ts';
import type { Den } from './den.ts';
import { inCamp } from './snow.ts';
import type { ItemId } from './items.ts';
import { NORMAL, PRIZES, TIERS } from './tier.ts';
import { armTable } from './guns.ts';
import { canAffix, rollAffix } from './affix.ts';
import { addStack, count, newStack, removeItem } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { DAY } from './rules.ts';
import type { SaveData, ZoneState } from './save.ts';
import type { ShopId } from './village.ts';
import { LOOT, NODES, SALVAGE, ZONES } from './zones.ts';
import type { BoxType, EnemyType, NodeType, ZoneId } from './zones.ts';
import { buildSite, MIRRORS } from './sites.ts';
import type { Lock, Note } from './lab.ts';
import { beltAt, HALL_BOSS, HALLS } from './hall.ts';
import type { Belt } from './hall.ts';
import { FESTS } from './festival.ts';
import type { FestId } from './festival.ts';
import { isle } from './isle.ts';
import { NEST_GUARD, nestIn, NEST_R } from './nest.ts';
import { isBoss, MINE } from './zones.ts';
import { ORCHARD } from './orchard.ts';
import { hideAway } from './secret.ts';
import type { Tunnel } from './secret.ts';
import type { Rite } from './realmmap.ts';
import type { RealmId } from './realm.ts';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const irand = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));

export interface GNode { id: string; t: NodeType; x: number; z: number; rot: number; s: number }
export interface GBox { id: string; t: BoxType; x: number; z: number; rot: number }
export interface GEnemy { id: string; t: EnemyType; x: number; z: number }
export interface Rect { x: number; z: number; w: number; d: number; /** 隱藏地點的殘牆，不畫在小地圖上 */ hid?: true }
export interface World { /** 河谷村的等級：0 村、1 鎮、2 城 */ tier?: Tier; /** 冒險者公會 */ guildhall?: { x: number; z: number; w: number; d: number }; /** 稀有寵物的巢穴，見 nest.ts */ nest?: { x: number; z: number }; /** 怪物屋，見 den.ts */ den?: Den; /** 迷宮商人的位置 */ shop?: { x: number; z: number }; /** 礦坑裡封死的岩壁，要用炸藥炸開 */ seal?: Rect; /** 節慶會場：主題與輸送帶 */ fest?: FestId; belts?: Belt[]; /** 異世界：外觀、祭壇等物件與出口位置 */ realm?: RealmId; rites?: Rite[]; exit?: { x: number; z: number }; /** 密道的兩端 */ tunnels?: Tunnel[]; nodes: GNode[]; boxes: GBox[]; enemies: GEnemy[]; walls: Rect[]; pond?: { x: number; z: number; r: number }; /** 海面，不能走但可以釣魚 */ sea?: Rect[]; pumps: { x: number; z: number }[]; decor: Decor[]; lift?: Rect; /** 村莊的賭場；不是店鋪，防衛戰不會受損 */ casino?: Rect; /** 村莊的旅店，同樣不會受損 */ inn?: Rect; /** 首領的位置；有值代表是地鐵站等固定建築 */ lair?: { x: number; z: number }; /** 迷宮的樓梯、傳送門、起點與外觀主題 */ stairs?: Stair[]; start?: { x: number; z: number }; theme?: number; houses?: House[]; /** 研究所的上鎖門與寫著密碼的紙條 */ locks?: Lock[]; notes?: Note[] }
/** 醫院內部的範圍（2F） */
const WARD = { x: 21, top: -28, low: 12 };
export interface Stair { k: 'up' | 'down' | 'portal'; x: number; z: number }
/** 村莊的房屋；大門朝南 */
export interface House extends Rect { id: ShopId }
export interface Decor { t: 'heater' | 'tent' | 'logs' | 'snowman' | 'icespike' | 'beam' | 'rail' | 'fest' | 'gifts' | 'desk' | 'cross' | 'torch' | 'well' | 'barrel' | 'cart' | 'light' | 'sandbag' | 'tank' | 'bunk' | 'console' | 'tube' | 'train' | 'turnstile' | 'fountain' | 'mannequin' | 'tower' | 'optable' | 'rsword' | 'rbanner' | 'rgrave' | 'rcrystal' | 'bench' | 'cargo' | 'cargoz' | 'crane' | 'bridge' | 'bollard' | 'boat' | 'nets' | 'stall' | 'depot' | 'crowd' | 'crowdz' | 'skiff' | 'wreck' | 'palm' | 'ferris' | 'carousel' | 'coaster' | 'booth'; x: number; z: number; rot: number }
/** 裝飾的碰撞尺寸；沒有列出的可以穿過 */
export const DECOR_SIZE: Partial<Record<Decor['t'], [number, number]>> = { heater: [2.8, 2.8], tent: [3.4, 3.4], logs: [2.4, 1.2], snowman: [0.9, 0.9], icespike: [1.3, 1.3], fest: [2.6, 2.6], gifts: [1.8, 1.4], rsword: [0.8, 0.8], rbanner: [0.4, 0.4], rgrave: [1, 0.6], rcrystal: [1, 1], optable: [1.2, 2.4], desk: [3, 0.8], torch: [0.3, 0.3], barrel: [0.8, 0.8], cart: [2.4, 1.6], well: [2.3, 2.3], light: [0.3, 0.3], sandbag: [2.6, 0.8], tank: [3, 5.4], bunk: [1.1, 2.1], console: [2.4, 0.8], tube: [1.5, 1.5], train: [13, 2.8], turnstile: [0.5, 1.4], fountain: [4, 4], mannequin: [0.5, 0.5], tower: [3, 3], bench: [2, 1.1], cargo: [6, 2.5], cargoz: [2.5, 6], crane: [2.2, 2.2], bridge: [7.6, 3.6], bollard: [0.5, 0.5], wreck: [11, 4.6], palm: [0.6, 0.6], crowd: [5.6, 2.2], crowdz: [2.2, 5.6], stall: [2.4, 1.1], depot: [2.4, 1.2], ferris: [9, 3], carousel: [6, 6], coaster: [13, 2.6], booth: [2.4, 2] };
/** 點到海面邊緣的距離；在海裡為 0，沒有海則為無限大 */
export const seaGap = (w: World, x: number, z: number) => Math.min(Infinity, ...(w.sea ?? []).map((r) => Math.hypot(Math.max(0, Math.abs(r.x - x) - r.w / 2), Math.max(0, Math.abs(r.z - z) - r.d / 2))));
/** 最近的水面位置 */
export function seaAt(w: World, x: number, z: number): { x: number; z: number } {
  const near = (w.sea ?? []).map((r) => ({ x: Math.max(r.x - r.w / 2, Math.min(r.x + r.w / 2, x)), z: Math.max(r.z - r.d / 2, Math.min(r.z + r.d / 2, z)) }));
  return near.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
}
/** 電梯位置與出電梯時的位置；三層相同 */
export const LIFT: Rect = { x: 0, z: -27.3, w: 4, d: 3 };
export const arrival = (z: ZoneId) => (z === 'home' ? { x: 0, z: 3 } : z === 'tunnel' ? { x: 0, z: 28 } : { x: 0, z: ZONES[z].up && !ZONES[z].isle && ZONES[z].layout !== 'cave' ? LIFT.z + 2.8 : ZONES[z].half - 5 });
/** 四面都有外牆、只能從南側出口門離開的地圖 */
export const exitDoor = (z: ZoneId): { x: number; z: number } | null => (['subway', 'institute', 'festhall'].includes(ZONES[z].layout ?? '') ? { x: 0, z: ZONES[z].half - 1 } : null);
/** 碰到地圖邊緣多寬的範圍算離開 */
export const EDGE = 1.6;
/** 站在地圖邊緣，而且往外走沒有牆擋住 */
export function edgeOpen(walls: Rect[], half: number, x: number, z: number): boolean {
  const lim = half - EDGE, far = half + 1;
  const free = (a: number, b: number) => !walls.some((r) => Math.min(x, a) <= r.x + r.w / 2 && Math.max(x, a) >= r.x - r.w / 2 && Math.min(z, b) <= r.z + r.d / 2 && Math.max(z, b) >= r.z - r.d / 2);
  return (Math.abs(x) > lim && free(Math.sign(x) * far, z)) || (Math.abs(z) > lim && free(x, Math.sign(z) * far));
}
/** 洞穴格子邊長；岩壁由整格方塊組成 */
export const CAVE_CELL = 4;

export const BOX_SIZE: Record<BoxType, [number, number]> = { cellar: [1.5, 1.2], hiderack: [1.8, 0.7], gunrack: [1.7, 0.6], modcase: [1.3, 0.8], vault: [1.4, 0.9], minecart: [1.7, 1.1], giftbox: [1.1, 1.1], crate: [1.1, 0.9], cabinet: [1.1, 0.6], car: [2, 4], military: [1.4, 0.8], medcab: [1.1, 0.5], pharma: [1.3, 0.6], sickbed: [1.1, 2.1], skillchest: [1.3, 0.9], stash: [1.2, 0.8], armory: [1.6, 0.6], safe: [1, 0.9], vending: [1.1, 0.8], luggage: [1.1, 0.7], jewel: [1.6, 0.7], rack: [1.6, 0.6], evidence: [1.2, 0.7], airdrop: [1.5, 1.2], warchest: [1.4, 0.8], relicbox: [1.3, 0.8], icebox: [1.5, 0.8], seachest: [1.4, 0.9], wreckbox: [1.4, 0.9], prizebox: [1.4, 0.9], specimen: [1.4, 0.7], labsafe: [1, 0.9] };

const quarter = Math.PI / 2;
/** 醫院：中央走廊，兩側各三間；入口在南，東側有緊急出口 */
function hospital(w: World, used: { x: number; z: number; r: number }[]) {
  const wall = (x: number, z: number, ww: number, d: number) => w.walls.push({ x, z, w: ww, d });
  wall(0, -28, 40.4, 0.4); wall(-20, -14, 0.4, 28); wall(20, -21.5, 0.4, 13); wall(20, -6, 0.4, 12);
  for (const s of [-1, 1]) {
    wall(s * 11.25, 0, 17.5, 0.4);
    for (const [z, d] of [[-1.6, 3.2], [-9, 6.4], [-18.25, 6.9], [-26.15, 3.7]]) wall(s * 3, z, 0.4, d);
    for (const z of [-9, -18]) wall(s * 11.5, z, 17, 0.4);
  }
  for (let x = -18; x <= 18; x += 6) for (let z = -26; z <= -2; z += 6) used.push({ x, z, r: 5 });
  used.push({ x: 0, z: 3, r: 4 });
  const inside: [BoxType, number, number, number][] = [
    ['cabinet', -19.4, -3, 1], ['cabinet', -19.4, -6, 1], ['cabinet', -7, -27.4, 0],
    ['medcab', 6, -8.45, 0], ['medcab', 8.5, -8.45, 0], ['medcab', 11, -8.45, 0], ['medcab', 13.5, -8.45, 0], ['medcab', 19.45, -4, 3],
    ['medcab', -19.45, -11, 1], ['medcab', -18, -27.45, 0], ['medcab', -15, -27.45, 0], ['medcab', 8, -27.45, 0], ['medcab', 11, -27.45, 0],
    ['sickbed', -18, -16.6, 0], ['sickbed', -14.5, -16.6, 0], ['sickbed', -11, -16.6, 0], ['sickbed', -7.5, -16.6, 0],
    ['sickbed', 7, -16.6, 0], ['sickbed', 10.5, -16.6, 0], ['sickbed', 14, -16.6, 0], ['sickbed', -11, -22.5, 0], ['skillchest', 17, -26.5, 0],
  ];
  inside.forEach(([t, x, z, q], i) => w.boxes.push({ id: `s${i}`, t, x, z, rot: q * quarter }));
  w.decor.push({ t: 'desk', x: -10, z: -4.5, rot: 0 }, { t: 'desk', x: 12, z: -3.4, rot: 0 }, { t: 'cross', x: -8, z: 0.3, rot: 0 }, { t: 'cross', x: 8, z: 0.3, rot: 0 });
  w.stairs = [{ k: 'up', ...STAIRS }];
}
/** 村莊裡通往地下競技場的階梯 */
export const PIT_DOOR = SPOTS.pit;
/** 競技場的擂台範圍、比賽時關上的閘門與出口階梯 */
export const RING = { x0: -8, z0: -11, x1: 8, z1: 5 }, PIT_GATE = { x: 0, z: 5, w: 3, d: 0.5 }, PIT_STAIR = { x: -11, z: 12 };
/** 醫院 1F 往 2F 的樓梯，在中央走廊盡頭；兩層位置相同 */
export const STAIRS = { x: 0, z: -26.2 }, STAIR_SIZE = { w: 2.6, d: 2.8 };
/** 醫院 2F：中央走廊，兩側各四間；房間外側也相通 */
function ward(w: World, used: { x: number; z: number; r: number }[]) {
  const wall = (x: number, z: number, ww: number, d: number) => w.walls.push({ x, z, w: ww, d });
  const deco = (t: Decor['t'], x: number, z: number) => w.decor.push({ t, x, z, rot: 0 });
  wall(0, WARD.top, 42.4, 0.4); wall(0, WARD.low, 42.4, 0.4);
  for (const s of [-1, 1]) {
    wall(s * WARD.x, -8, 0.4, 40);
    for (const [a, b] of [[-28, -24.3], [-21.7, -14.8], [-12.2, -5], [-2.4, 5.4], [8, 12]]) wall(s * 3, (a + b) / 2, 0.4, b - a);
    for (const z of [-18, -9, 1.5]) wall(s * 10.4, z, 15, 0.4);
    deco('light', s * 2.5, -19); deco('light', s * 2.5, 1.5); deco('light', s * 20.4, -17.4); deco('light', s * 3.6, -9.6); deco('light', s * 3.6, 10); deco('light', s * 20.4, 1);
  }
  used.push({ x: 0, z: 0, r: 99 }); // 地圖內沒有隨機放置的東西
  deco('optable', -8, -13.5); deco('optable', -14, -13.5); deco('desk', 13, -13); deco('console', 8, -10); deco('desk', 13, 7); deco('desk', -12, -20);
  const inside: [BoxType, number, number, number][] = [
    ['pharma', 5.5, -27.4, 0], ['pharma', 8.5, -27.4, 0], ['pharma', 11.5, -27.4, 0], ['pharma', -17.5, -17.4, 0], ['medcab', 14.5, -27.4, 0], ['medcab', 17.5, -27.4, 0], ['medcab', 20.4, -23, 3], ['medcab', 7, -18.6, 2],
    ['medcab', -5.5, -17.4, 0], ['medcab', -20.4, -12.5, 1], ['medcab', 6, -17.4, 0], ['medcab', 10, -17.4, 0], ['pharma', 20.4, -12, 3], ['cabinet', 16, -17.4, 0],
    ['sickbed', -18, -26.6, 0], ['sickbed', -14, -26.6, 0], ['sickbed', -10, -26.6, 0], ['sickbed', -6, -26.6, 0],
    ['sickbed', -17, -7.4, 0], ['sickbed', -13, -7.4, 0], ['sickbed', -9, -7.4, 0], ['sickbed', -17, 10.4, 2], ['sickbed', -13, 10.4, 2], ['sickbed', -9, 10.4, 2],
    ['sickbed', 9, -7.4, 0], ['sickbed', 13, -7.4, 0], ['sickbed', 17, -7.4, 0], ['cabinet', 20.4, 4.5, 3], ['cabinet', 20.4, 7.5, 3], ['cabinet', -20.4, -5, 1], ['pharma', 10, 11.4, 2],
  ];
  inside.forEach(([t, x, z, q], i) => w.boxes.push({ id: `s${i}`, t, x, z, rot: q * quarter }));
  w.stairs = [{ k: 'down', ...STAIRS }];
}

/** 軍事基地：1F 是營區與主樓，B1 是兵營，B2 是實驗室；隔間固定，敵人位置隨機 */
function base(w: World, used: { x: number; z: number; r: number }[], floor: 'base' | 'bunker' | 'lab') {
  const wall = (x: number, z: number, ww: number, d: number) => w.walls.push({ x, z, w: ww, d });
  const deco = (t: Decor['t'], x: number, z: number, rot = 0) => w.decor.push({ t, x, z, rot });
  const boxes = (list: [BoxType, number, number, number][]) => list.forEach(([t, x, z, q], i) => w.boxes.push({ id: `s${i}`, t, x, z, rot: q * quarter }));
  w.lift = { ...LIFT };
  deco('light', -2.6, -24.8); deco('light', 2.6, -24.8);
  if (floor === 'base') {
    wall(0, -29.2, 48.4, 0.4);
    for (const s of [-1, 1]) {
      wall(s * 24, -15.6, 0.4, 27.2); wall(s * 7.45, -2, 10.5, 0.4); wall(s * 19.65, -2, 8.7, 0.4); wall(s * 13.5, -15.5, 21, 0.4); wall(s * 18, 17, 24, 0.4);
      for (const [z, d] of [[-26.15, 5.7], [-15.5, 10.4], [-4.85, 5.7]]) wall(s * 3, z, 0.4, d);
      deco('sandbag', s * 6, 7); deco('sandbag', s * 9, 7); deco('light', s * 3.4, -1.2); deco('light', s * 5.6, 17.8); deco('light', s * 2.6, -13);
      for (let x = 6; x <= 30; x += 4) used.push({ x: s * x, z: 17, r: 2 });
      used.push({ x: s * 7.5, z: 7, r: 3 });
      deco('light', s * 22.8, -16.4); deco('light', s * 22.8, -3);
    }
    for (let x = -24; x <= 24; x += 6) for (let z = -28; z <= -2; z += 6) used.push({ x, z, r: 5 });
    used.push({ x: 0, z: 0, r: 5 }, { x: 0, z: 12, r: 4 }, { x: 0, z: 22, r: 5 }, { x: -16, z: 8, r: 4.5 });
    deco('tank', -16, 8); deco('desk', 13, -22); deco('desk', 12, -8); deco('console', -12, -14.7); deco('barrel', 22.8, -14); deco('barrel', -4.2, -27.8);
    for (const x of [-20, -17, -14, -11]) deco('bunk', x, -27.6);
    boxes([['cabinet', -23.4, -19, 1], ['cabinet', 23.4, -20, 3], ['cabinet', 23.4, -25, 3], ['cabinet', -23.4, -6, 1], ['cabinet', -23.4, -11, 1],
      ['military', -7, -28.4, 0], ['military', -6, -14.7, 0], ['military', 19, -14.7, 0], ['medcab', 8, -28.7, 0], ['medcab', 12, -28.7, 0]]);
    return;
  }
  wall(0, -29.2, 58.8, 0.4); wall(0, 29.2, 58.8, 0.4); wall(-29.2, 0, 0.4, 58); wall(29.2, 0, 0.4, 58);
  for (const s of [-1, 1]) {
    // 兩層相同的北半部：中央走廊，兩側各兩間，另有側門通往橫向走廊
    for (const [z, d] of [[-5.6, 5.2], [-16, 10.4], [-26.4, 5.2]]) wall(s * 3, z, 0.4, d);
    wall(s * 11.85, -3, 17.7, 0.4); wall(s * 26.15, -3, 5.7, 0.4); wall(s * 16, -16, 26, 0.4);
    deco('light', s * 2.6, -13); deco('light', s * 15, -2.4); deco('light', s * 27.8, -17); deco('light', s * 27.8, -4); deco('light', s * 4.2, -17);
    deco('barrel', s * 28.2, 1.8); deco('barrel', s * 27.2, 2.2);
  }
  if (floor === 'bunker') {
    for (const s of [-1, 1]) {
      for (const [z, d] of [[5.6, 5.2], [16, 10.4], [26.4, 5.2]]) wall(s * 3, z, 0.4, d);
      wall(s * 11.85, 3, 17.7, 0.4); wall(s * 26.15, 3, 5.7, 0.4); wall(s * 16, 16, 26, 0.4);
      for (const x of [8, 12, 16, 20]) deco('bunk', s * x, -27.6);
      deco('light', s * 2.6, 13); deco('light', s * 27.8, 17); deco('light', s * 27.8, 4); deco('light', s * 4.2, 28);
    }
    deco('light', 0, 28.4); deco('desk', 16, -9.5); deco('desk', 16, 22); deco('console', 10, 4); deco('console', 14, 4); deco('sandbag', -1.6, 12); deco('sandbag', 1.6, -6);
    boxes([['cabinet', -28.5, -20, 1], ['cabinet', -28.5, -25, 1], ['cabinet', 28.5, -20, 3], ['cabinet', 28.5, -7, 3], ['cabinet', 28.5, -12, 3],
      ['medcab', -20, -15.45, 0], ['medcab', -16, -15.45, 0], ['medcab', -12, -15.45, 0], ['medcab', -28.6, -9, 1],
      ['armory', -28.5, 8, 1], ['armory', -28.5, 12, 1], ['military', -8, 15.2, 2], ['military', -14, 15.2, 2], ['military', -20, 28.3, 2], ['military', -26, 28.3, 2],
      ['crate', -10, 28.2, 2], ['crate', -14, 28.2, 2], ['crate', -28, 20, 1], ['crate', -8, 16.9, 0], ['safe', 16, 28.4, 2]]);
    return;
  }
  for (const s of [-1, 1]) {
    // 南半部：中央大廳，兩側是庫房；大廳的柱子可以誘使首領撞上
    wall(s * 16, 3, 26, 0.4); wall(s * 17, 12.1, 0.4, 18.2); wall(s * 17, 26.4, 0.4, 5.2); wall(s * 8, 11, 1.8, 1.8); wall(s * 8, 21, 1.8, 1.8);
    for (const x of [8, 12, 16, 20]) deco('tube', s * x, -27.4);
    deco('console', s * 14, -21); deco('desk', s * 14, -9); deco('light', s * 16, 4); deco('light', s * 16, 28); deco('light', s * 28, 28); deco('light', s * 18, 4); deco('light', s * 6.6, 16);
  }
  // 特種軍械庫：東側庫房北端隔出一間，門禁卡門朝南
  wall(19.1, 12, 3.8, 0.4); wall(26.4, 12, 5.6, 0.4); deco('light', 21, 11.4); deco('desk', 23, 7.6);
  w.locks = [{ id: 'arms', x: 22.3, z: 12, w: 2.6, d: 0.36, room: [17, 3, 29.2, 12] }];
  deco('tube', -4, 27.6); deco('tube', 4, 27.6); deco('console', 0, 27.9);
  boxes([['cabinet', -28.5, -20, 1], ['cabinet', -28.5, -25, 1], ['cabinet', 28.5, -20, 3], ['cabinet', 28.5, -25, 3],
    ['medcab', -20, -15.45, 0], ['medcab', -14, -15.45, 0], ['medcab', 20, -15.45, 0], ['medcab', 14, -15.45, 0], ['medcab', 28.6, -9, 3],
    ['armory', -28.5, 14, 1], ['armory', -28.5, 19, 1], ['military', 28.4, 19, 3], ['military', 28.4, 15, 3], ['military', -23, 28.4, 2], ['military', -22, 3.9, 0], ['skillchest', 23, 28.3, 2],
    ['gunrack', 21.5, 3.7, 0], ['gunrack', 25, 3.7, 0], ['modcase', 28.4, 8, 3]]);
}

/** 村莊：固定佈局，木牆圍住，南側是大門 */
function village(w: World): World {
  const hall = (id: HallId) => { const { id: _, ...r } = hallAt(id); return r; };
  w.houses = (['chief', 'store', 'clinic', 'smith', 'tavern'] as const).map((id) => ({ id, ...hall(id) }));
  w.casino = hall('casino'); w.inn = hall('inn'); w.guildhall = hall('guild');
  const { x, n, s, gate } = BOUND, side = x - gate / 2;
  w.walls.push({ x: 0, z: n, w: x * 2 + 0.6, d: 0.6 }, ...[-1, 1].map((k) => ({ x: k * x, z: (n + s) / 2, w: 0.6, d: s - n })), ...[-1, 1].map((k) => ({ x: k * (gate / 2 + side / 2), z: s, w: side, d: 0.6 })));
  const d = (t: Decor['t'], x: number, z: number, rot = 0) => w.decor.push({ t, x, z, rot });
  d('well', PLAZA.x, PLAZA.z);
  for (const [x, z] of [[-4.2, 34.4], [4.2, 34.4], [-3.6, -20.6], [3.6, -20.6], [-3.6, 19.8], [3.6, 19.8], [-6, 5.8], [6, 5.8], [-6, -4.8], [6, -4.8], [-24.5, -20.8], [24.5, -20.8], [-24, 15], [24, 15], [-26.4, -3.8], [23, -3.8], [25.4, 21.2]]) d('torch', x, z);
  for (const [x, z] of [[-10, 28.4], [-10, 27.4], [22.4, 5], [22.4, 6.1], [-22, 5.2], [-34.6, 30], [-33.6, 30.6], [9.4, -21]]) d('barrel', x, z);
  d('bench', SPOTS.bench.x, SPOTS.bench.z); // 公共工作台
  d('stall', SPOTS.fisher.x, SPOTS.fisher.z); d('depot', SPOTS.depot.x, SPOTS.depot.z); // 漁販的攤位、村莊倉庫
  w.stairs = [{ k: 'down', ...PIT_DOOR }]; // 地下競技場入口
  d('cart', -34, 31.2, 1.5); d('cart', 30, 25, -0.3);
  return w;
}

/** 地下競技場：中央擂台，三面看台，南側是入口大廳 */
function pit(w: World): World {
  const { x0, z0, x1, z1 } = RING, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, gap = PIT_GATE.w / 2, side = (x1 - x0) / 2 - gap;
  w.walls.push({ x: mx, z: z0, w: x1 - x0 + 0.4, d: 0.4 }, { x: x0, z: mz, w: 0.4, d: z1 - z0 }, { x: x1, z: mz, w: 0.4, d: z1 - z0 }, ...[-1, 1].map((k) => ({ x: k * (gap + side / 2), z: z1, w: side, d: 0.4 })));
  w.walls.push({ x: 0, z: -19, w: 38, d: 0.5 }, { x: 0, z: 19, w: 38, d: 0.5 }, { x: -19, z: 0, w: 0.5, d: 38 }, { x: 19, z: 0, w: 0.5, d: 38 });
  const d = (t: Decor['t'], x: number, z: number, rot = 0) => w.decor.push({ t, x, z, rot });
  for (const x of [-12, -6, 0, 6, 12]) d('crowd', x, z0 - 2.4);
  for (const z of [-8, -2, 4]) { d('crowdz', x0 - 3, z, Math.PI / 2); d('crowdz', x1 + 3, z, -Math.PI / 2); }
  for (const [x, z] of [[-8.6, -11.6], [8.6, -11.6], [-8.6, 5.8], [8.6, 5.8], [-3, 9], [3, 9], [-14, 14], [14, 14]]) d('light', x, z);
  d('desk', 4.5, 11.5); for (const [x, z] of [[12, 10], [13.4, 10.6], [12.6, 16.5], [-16.5, 16], [16.8, 15.4]]) d('barrel', x, z);
  w.stairs = [{ k: 'up', ...PIT_STAIR }];
  return w;
}

/** 礦坑的豎井：往上的梯子在南端，往下的井口在最北端 */
export const SHAFT = { up: { x: 0, z: 28 }, down: { x: 0, z: -21 } };
/** 從礦坑某一層往上或往下會到哪一層 */
export const mineTo = (z: ZoneId, k: Stair['k']): ZoneId | null => { const i = MINE.indexOf(z); return i < 0 ? null : MINE[i + (k === 'down' ? 1 : -1)] ?? null; };
/** 洞穴：以迷宮保證全部連通，再挖出幾處空洞；最北端是首領的巢穴 */
function cave(w: World, R: () => number, zone: ZoneId): World {
  const def = ZONES[zone], N = def.half * 2 / CAVE_CELL, mid = (N - 1) / 2;
  const open = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
  const at = (c: number, r: number) => ({ x: (c + 0.5) * CAVE_CELL - def.half, z: (r + 0.5) * CAVE_CELL - def.half });
  const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const stack: [number, number][] = [[mid, N - 2]];
  open[N - 2][mid] = true;
  while (stack.length) {
    const [c, r] = stack.at(-1)!;
    const next = shuffle([...dirs]).find(([dc, dr]) => open[r + dr * 2]?.[c + dc * 2] === false);
    if (!next) { stack.pop(); continue; }
    open[r + next[1]][c + next[0]] = open[r + next[1] * 2][c + next[0] * 2] = true;
    stack.push([c + next[0] * 2, r + next[1] * 2]);
  }
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) if (r % 2 !== c % 2 && R() < 0.2) open[r][c] = true; // 額外岔路
  const dig = (c0: number, c1: number, r0: number, r1: number) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) open[r][c] = true; };
  dig(mid - 2, mid + 2, 1, 3); dig(2, 4, 6, 8); dig(10, 12, 6, 8);
  open[N - 1][mid] = true; // 出口
  // 礦坑：挑一根至少兩面通往坑道的岩柱當作封死的密室；不動用亂數，其餘配置維持不變
  const pillars = MINE.includes(zone) ? open.flatMap((row, r) => row.flatMap((o, c): [number, number][] => (!o && r > 4 && r < N - 3 && c > 0 && c < N - 1 && dirs.filter(([dc, dr]) => open[r + dr][c + dc]).length >= 2 ? [[c, r]] : []))) : [];
  const seal = pillars.length ? pillars[pillars.reduce((a, [c, r]) => a * 31 + c + r * 17, 7) % 9973 % pillars.length] : null;
  if (seal) w.seal = { ...at(seal[0], seal[1]), w: CAVE_CELL, d: CAVE_CELL };
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const shut = (k: number) => open[r][k] || (seal?.[0] === k && seal[1] === r);
      if (shut(c)) continue;
      let e = c; while (e + 1 < N && !shut(e + 1)) e++;
      w.walls.push({ x: (at(c, r).x + at(e, r).x) / 2, z: at(c, r).z, w: (e - c + 1) * CAVE_CELL, d: CAVE_CELL });
      c = e;
    }
  }
  const lair = (c: number, r: number) => r <= 3 && Math.abs(c - mid) <= 2;
  const free: [number, number][] = [];
  for (let r = 1; r < N - 2; r++) for (let c = 1; c < N - 1; c++) if (open[r][c] && !lair(c, r)) free.push([c, r]);
  shuffle(free);
  /** 靠岩壁擺放，通道才走得過去 */
  const byWall = (gap: number) => {
    const i = free.findIndex(([c, r]) => dirs.some(([dc, dr]) => !open[r + dr][c + dc]));
    if (i < 0) return null;
    const [c, r] = free.splice(i, 1)[0], [dc, dr] = shuffle([...dirs]).find(([x, z]) => !open[r + z][c + x])!;
    const p = at(c, r);
    return { x: p.x + dc * gap, z: p.z + dr * gap, rot: Math.atan2(-dc, -dr) };
  };
  const floor = MINE.indexOf(zone);
  if (floor >= 0) {
    w.stairs = [];
    if (floor > 0) w.stairs.push({ k: 'up', ...SHAFT.up });
    if (floor < MINE.length - 1) w.stairs.push({ k: 'down', ...SHAFT.down });
  }
  if (def.boxes.skillchest) w.boxes.push({ id: 's0', t: 'skillchest', x: 0, z: -25.2, rot: 0 });
  w.boxes.push({ id: 's1', t: 'military', x: -7, z: -25.2, rot: 0 }, { id: 's2', t: floor >= 0 ? 'minecart' : 'military', x: 7, z: -25.2, rot: 0 });
  w.decor.push({ t: 'torch', x: -3, z: -25.4, rot: 0 }, { t: 'torch', x: 3, z: -25.4, rot: 0 }, { t: 'torch', x: 1.6, z: 27.5, rot: 0 });
  for (const [t, n] of Object.entries(def.boxes) as [BoxType, number][]) {
    for (let i = w.boxes.filter((b) => b.t === t).length; i < n; i++) { const p = byWall(1.4); if (p) w.boxes.push({ id: `b${t}${i}`, t, ...p }); }
  }
  for (let i = 0; i < 8; i++) { const p = byWall(1.6); if (p) w.decor.push({ t: 'torch', ...p }); }
  for (const [t, n] of Object.entries(def.nodes) as [NodeType, number][]) {
    for (let i = 0; i < n; i++) { const p = byWall(1.1); if (p) w.nodes.push({ id: `${t}${i}`, t, x: p.x, z: p.z, rot: R() * 6.28, s: 0.8 + R() * 0.3 }); }
  }
  const start = at(mid, N - 2), dens = free.filter(([c, r]) => Math.hypot(at(c, r).x - start.x, at(c, r).z - start.z) > 14);
  let k = 0;
  for (const [t, n] of Object.entries(def.enemies) as [EnemyType, number][]) {
    for (let i = 0; i < n; i++) {
      if (isBoss(t)) { w.enemies.push({ id: `${t}${i}`, t, x: 0, z: -20 }); continue; }
      const p = at(...dens[k++ % dens.length]);
      w.enemies.push({ id: `${t}${i}`, t, x: p.x + (R() - 0.5) * 1.6, z: p.z + (R() - 0.5) * 1.6 });
    }
  }
  if (floor >= 0) {
    // 坑道支架與鐵軌：只放在兩側都是岩壁的直線通道
    let n = 0;
    for (const [c, r] of free) {
      const ns = !open[r][c - 1] && !open[r][c + 1], ew = !open[r - 1][c] && !open[r + 1][c];
      if (ns === ew || n >= 14) continue;
      const p = { ...at(c, r), rot: ns ? 0 : quarter };
      w.decor.push({ t: 'rail', ...p });
      if (n++ % 2 === 0) w.decor.push({ t: 'beam', ...p });
    }
  }
  return w;
}

/** 由種子決定的區域佈局，同一種子必得同樣結果 */
/** fest：節慶會場使用的主題 */
export function generate(zone: ZoneId, seed: number, fest: FestId = 'xmas'): World {
  const def = ZONES[zone], R = rng(seed), h = def.half;
  const w: World = { nodes: [], boxes: [], enemies: [], walls: [], pumps: [], decor: [] };
  if (def.layout === 'cave') return cave(w, R, zone);
  if (def.layout === 'village') return village(w);
  if (def.layout === 'pit') return pit(w);
  const used: { x: number; z: number; r: number }[] = [];
  const spawn = arrival(zone);
  used.push({ ...spawn, r: zone === 'home' ? 6 : 5 });
  if (def.pond) {
    w.pond = { x: -14 + R() * 6, z: -10 + R() * 6, r: 6 };
    used.push(w.pond);
  }
  const nest = nestIn(zone); if (nest) { w.nest = { x: nest.x, z: nest.z }; used.push({ ...w.nest, r: NEST_R }); w.enemies.push({ id: NEST_GUARD, t: nest.guard, x: nest.x + 2.6, z: nest.z + 1.4 }); }
  if (def.layout === 'hospital') hospital(w, used);
  if (def.layout === 'ward') ward(w, used);
  if (def.layout === 'base' || def.layout === 'bunker' || def.layout === 'lab') base(w, used, def.layout);
  if (def.layout === 'snowcamp' || def.layout === 'tunnel' || def.layout === 'subway' || def.layout === 'mall' || def.layout === 'prison' || def.layout === 'harbor' || def.layout === 'funpark' || def.layout === 'institute' || def.layout === 'festhall') buildSite(w, used, def.layout, seed);
  if (def.layout === 'island') isle(w, R, used);
  if (def.layout === 'station') {
    // 商店建築：南側留出入口，東側留後門
    const wall = (x: number, z: number, ww: number, d: number) => w.walls.push({ x, z, w: ww, d });
    wall(0, -18, 20, 0.4); wall(-10, -12, 0.4, 12); wall(-6, -6, 8, 0.4); wall(6, -6, 8, 0.4);
    wall(10, -15.5, 0.4, 5); wall(10, -8, 0.4, 4); wall(3, -14.5, 0.4, 7);
    for (const x of [-6, 0, 6]) w.pumps.push({ x, z: 4 });
    used.push({ x: -5, z: -12, r: 8 }, { x: 5, z: -12, r: 8 }, { x: 0, z: -12, r: 10 }, { x: 0, z: 4, r: 9 });
    const inside: [BoxType, number, number, number][] = [
      ['cabinet', -8.5, -17.3, 0], ['cabinet', -6, -17.3, 0], ['cabinet', -3.5, -17.3, 0], ['cabinet', 0.5, -17.3, 0],
      ['military', 7.5, -17, 0], ['military', 5, -17, 0], ['cabinet', -9.3, -9, 1], ['cabinet', 2.3, -12.5, 1],
    ];
    inside.forEach(([t, x, z, q], i) => w.boxes.push({ id: `s${i}`, t, x, z, rot: q * Math.PI / 2 }));
  }
  const place = (r: number, edge = 3): { x: number; z: number } | null => {
    for (let k = 0; k < 40; k++) {
      const x = (R() * 2 - 1) * (h - edge), z = (R() * 2 - 1) * (h - edge);
      if (used.every((u) => Math.hypot(u.x - x, u.z - z) > u.r + r) && (!def.isle || seaGap(w, x, z) > r + 0.4)) { used.push({ x, z, r }); return { x, z }; }
    }
    return null;
  };
  for (const [t, n] of Object.entries(def.boxes) as [BoxType, number][]) {
    const already = w.boxes.filter((b) => b.t === t).length;
    for (let i = 0; i < n - already; i++) {
      const p = place(t === 'car' ? 2.8 : 1.3, 6);
      if (p) w.boxes.push({ id: `b${t}${i}`, t, ...p, rot: Math.floor(R() * 4) * Math.PI / 2 });
    }
  }
  for (const [t, n] of Object.entries(def.nodes) as [NodeType, number][]) {
    for (let i = 0; i < n; i++) {
      const p = place(NODES[t].r + 0.35, 2);
      if (p) w.nodes.push({ id: `${t}${i}`, t, ...p, rot: R() * 6.28, s: 0.85 + R() * 0.4 });
    }
  }
  const hall = def.layout === 'festhall';
  if (hall) { w.fest = fest; [FESTS[fest].boss, HALLS[fest].last].forEach((t, i) => w.enemies.push({ id: `hallboss${i + 1}`, t, ...HALL_BOSS[i] })); }
  for (const [t, n] of Object.entries(hall ? HALLS[fest].foes : def.enemies) as [EnemyType, number][]) {
    for (let i = 0; i < n; i++) {
      if (t === 'brute') { w.enemies.push({ id: `${t}${i}`, t, x: 6.5, z: -11 }); continue; }
      if (w.lair && isBoss(t)) { w.enemies.push({ id: `${t}${i}`, t, ...w.lair }); continue; }
      if (t === 'titan') { w.enemies.push({ id: `${t}${i}`, t, x: 0, z: 19 }); continue; }
      // 草原：狼四隻一群，河馬守在水塘邊
      const lead = zone === 'savanna' && t === 'wolf' && i % 4 ? w.enemies.find((e) => e.id === `wolf${i - i % 4}`) : undefined, bank = t === 'hippo' ? w.pond : undefined;
      for (let k = 0; k < 40; k++) {
        const near = lead ?? bank, spin = near ? R() * 6.28 : 0, off = lead ? 1.6 + R() * 3 : bank ? bank.r + 1.8 + R() * 2.5 : 0;
        const up = def.layout === 'ward', glass = t === 'mirror', x = near ? near.x + Math.sin(spin) * off : glass ? MIRRORS.x0 + R() * MIRRORS.size : (R() * 2 - 1) * (up ? WARD.x - 1 : h - 5), z = near ? near.z + Math.cos(spin) * off : glass ? MIRRORS.z0 + R() * MIRRORS.size : up ? -8 + (R() * 2 - 1) * 19 : (R() * 2 - 1) * (h - 5);
        if (def.layout === 'snowcamp' && inCamp(x, z)) continue; // 圍牆裡是安全的
        if (hall && (z < -4.5 || beltAt(w.belts, x, z))) continue; // 首領廳與輸送帶上不放敵人
        if (sealed(w, x, z)) continue;
        const clear = w.boxes.every((b) => Math.hypot(b.x - x, b.z - z) > 3)
          && w.walls.every((q) => Math.abs(q.x - x) > q.w / 2 + 1 || Math.abs(q.z - z) > q.d / 2 + 1)
          && (!w.pond || Math.hypot(w.pond.x - x, w.pond.z - z) > w.pond.r + 1) && seaGap(w, x, z) > 0.9
          && (!w.stairs || Math.hypot(STAIRS.x - x, STAIRS.z - z) > 3.5) && (def.layout !== 'ward' || Math.abs(x) < WARD.x - 1 && z > WARD.top + 1 && z < WARD.low - 1 && w.decor.every((d) => Math.hypot(d.x - x, d.z - z) > 2.2))
          && (!w.lift || Math.hypot(w.lift.x - x, w.lift.z - z) > 4 && w.decor.every((d) => Math.hypot(d.x - x, d.z - z) > (d.t === 'tank' ? 4 : 2)))
          && (!w.nest || Math.hypot(w.nest.x - x, w.nest.z - z) > 12)
          && (!w.lair || Math.hypot(w.lair.x - x, w.lair.z - z) > 6 && (t !== 'mannequin' || Math.abs(x) < 26 && z < 6 && z > -30)
            && w.decor.every((d) => { const q = DECOR_SIZE[d.t]; return !q || Math.abs(d.x - x) > q[0] / 2 + 1 || Math.abs(d.z - z) > q[1] / 2 + 1; }));
        if (clear && Math.hypot(x - spawn.x, z - spawn.z) > 15) { w.enemies.push({ id: `${t}${i}`, t, x, z }); break; }
      }
    }
  }
  hideAway(w, zone, seed);
  plantFruit(w, zone, seed);
  return w;
}
/** 果樹最後才種，用自己的亂數，原本的資源、箱子與敵人都不會移位 */
function plantFruit(w: World, zone: ZoneId, seed: number) {
  let k = 0;
  for (const [t, n] of ORCHARD[zone] ?? []) for (let i = 0; i < n; i++) {
    for (let tries = 0; tries < 8; tries++) {
      const p = openSpot(zone, w, seed ^ Math.imul(++k, 0x9e3779b1), 1.6);
      if (!p || w.enemies.some((e) => Math.hypot(e.x - p.x, e.z - p.z) < 1.6)) continue;
      // 沉船、建築殘骸等大型景物的範圍內不長樹
      if (w.decor.some((d) => { const q = DECOR_SIZE[d.t], half = q ? Math.max(q[0], q[1]) / 2 : 1; return Math.hypot(d.x - p.x, d.z - p.z) < half + (d.t === 'wreck' ? 5 : 2); })) continue;
      w.nodes.push({ id: `${t}${i}`, t, ...p, rot: (k * 2.4) % 6.28, s: 0.9 + (k % 4) * 0.08 }); break;
    }
  }
}

/** 箱中武器帶有詞綴的機率 */
/** 困難以上才會出現的珍貴物資 */
export function rollPrize(R: () => number): [ItemId, number] {
  let k = R() * PRIZES.reduce((a, x) => a + x[1], 0);
  const [id, , lo, hi] = PRIZES.find((x) => (k -= x[1]) < 0) ?? PRIZES[0];
  return [id, irand(R, lo, hi)];
}
/** tier 為關卡難易度；guns 為這個地點的箱子會不會有槍械 */
export function rollLoot(t: BoxType, seed: number, always = true, tier = NORMAL, guns = false): Slot[] {
  const R = rng(seed), def = LOOT[t], T = TIERS[tier], out: Slot[] = Array(tier > NORMAL ? 15 : 10).fill(null), table = armTable(t, def.table, T.flat, guns);
  if (always && def.always) addStack(out, newStack(def.always, def.sure ?? 1));
  const total = table.reduce((a, x) => a + x[1], 0);
  for (let i = Math.max(1, irand(R, ...def.rolls) + T.rolls); i > 0; i--) {
    let k = R() * total;
    const row = table.find((x) => (k -= x[1]) < 0) ?? table[0];
    const st = newStack(row[0], irand(R, row[2], row[3]));
    if (canAffix(st.id) && R() < T.affix) st.a = rollAffix(st.id, R);
    addStack(out, st);
  }
  if (always && T.prize && R() < T.prize) { const [id, n] = rollPrize(R); addStack(out, newStack(id, n)); }
  return out;
}
export const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

/** 上鎖的軍械庫裡；敵人與事件不會出現在這裡，免得被關住 */
const sealed = (w: World, x: number, z: number) => (w.locks ?? []).some((l) => l.id === 'arms' && x > l.room[0] - 1 && x < l.room[2] && z > l.room[1] && z < l.room[3] + 1);
/** 找一塊空地：離入口、資源、箱子與牆都有距離；同一種子結果相同 */
export function openSpot(z: ZoneId, w: World, seed: number, clear: number): { x: number; z: number } | null {
  const R = rng(seed >>> 0), h = ZONES[z].half - 7, start = arrival(z);
  for (let k = 0; k < 600; k++) {
    const x = (R() * 2 - 1) * h, y = (R() * 2 - 1) * h, far = (o: { x: number; z: number }, d: number) => Math.hypot(o.x - x, o.z - y) > d;
    if (!sealed(w, x, y) && far(start, 16) && w.nodes.every((o) => far(o, NODES[o.t].solid ? 2.4 : 1.4)) && w.boxes.every((o) => far(o, 3.6)) && w.pumps.every((o) => far(o, 3)) && (!w.pond || far(w.pond, w.pond.r + 3)) && seaGap(w, x, y) > 1.5 && w.decor.every((o) => far(o, 3)) && (!w.lift || far(w.lift, 6)) && (!w.stairs || far(STAIRS, 5)) && (!w.lair || far(w.lair, 9)) && (!w.nest || far(w.nest, 8))
      && [...w.walls, ...(w.seal ? [w.seal] : [])].every((q) => Math.abs(q.x - x) > q.w / 2 + clear || Math.abs(q.z - y) > q.d / 2 + clear)) return { x, z: y };
  }
  return null;
}
/** 進入區域時取得狀態；時間到就重生資源與物資 */
export function enterZone(s: SaveData, z: ZoneId, seed = Math.floor(Math.random() * 2 ** 31)): ZoneState {
  const cur = s.zones[z];
  if (cur && s.time < cur.resetAt) return cur;
  // 避難所地形固定，只有資源會長回來；箱子只給一次
  const next: ZoneState = {
    seed: z === 'home' && cur ? cur.seed : seed, resetAt: s.time + DAY, killed: [],
    gone: z === 'home' && cur ? cur.gone.filter((id) => id.startsWith(BOX_GONE)) : [], // 避難所拆掉的箱子不再出現
    loot: z === 'home' && cur ? cur.loot : {},
  };
  s.zones[z] = next;
  return next;
}
// ---- 軍事基地電梯 ----
export const LIFT_FLOORS: ZoneId[] = ['base', 'base_b1', 'base_b2'];
/** B2 授權記在 B1 的狀態裡，B1 重生時一併失效 */
const B2_OPEN = 'npc:b2';
export const b2Open = (s: SaveData) => { const st = s.zones.base_b1; return !!st && s.time < st.resetAt && st.gone.includes(B2_OPEN); };
/** 搭電梯前的檢查；第一次前往 B2 會用掉一張門禁卡 */
export function callLift(s: SaveData, to: ZoneId): string | null {
  if (!LIFT_FLOORS.includes(s.player.zone) || !LIFT_FLOORS.includes(to)) return '這裡沒有電梯';
  if (to === s.player.zone) return '已經在這一層';
  if (to !== 'base_b2' || b2Open(s)) return null;
  if (!count(s.inv, 'keycard')) return '需要門禁卡，在 B1 指揮官保險箱';
  removeItem(s.inv, 'keycard', 1);
  enterZone(s, 'base_b1').gone.push(B2_OPEN);
  return null;
}
/** 已拆箱子記在 gone 時的前綴，避免與資源編號混淆 */
const BOX_GONE = 'box:';
export const boxGone = (st: ZoneState, id: string) => st.gone.includes(BOX_GONE + id);
/** 拆解搜刮一空的箱子；還有東西、沒開過或已拆除時回傳原因 */
export function salvage(st: ZoneState, b: GBox, r: () => number = Math.random): { id: string; n: number }[] | string {
  if (boxGone(st, b.id)) return '已經拆掉了';
  if (!st.loot[b.id]) return '請先打開看看';
  if (st.loot[b.id].some(Boolean)) return '請先清空裡面的東西';
  st.gone.push(BOX_GONE + b.id);
  return SALVAGE[b.t].map(([id, lo, hi]) => ({ id, n: irand(r, lo, hi) }));
}
/** 迷宮寶箱開出回家捲軸的機率 */
export const SCROLL_ODDS = 0.12;
export function openBox(st: ZoneState, b: GBox, tier = NORMAL, maze = false, guns = false): Slot[] {
  if (!st.loot[b.id]) {
    const out = st.loot[b.id] = rollLoot(b.t, (st.seed ^ hash(b.id)) >>> 0, true, tier, guns);
    if (maze && rng((st.seed ^ hash(`scroll:${b.id}`)) >>> 0)() < SCROLL_ODDS) addStack(out, newStack('home_scroll'));
  }
  return st.loot[b.id];
}

import { denAt } from './den.ts';
import { giveItem } from './inventory.ts';
import type { Run } from './boon.ts';
import type { Hamlet } from './hamlet.ts';
import type { ItemId } from './items.ts';
import { DAY } from './rules.ts';
import type { Bag, SaveData, ZoneState } from './save.ts';
import { CAVE_CELL, hash, rng } from './worldgen.ts';
import { weekSeed } from './weekly.ts';
import type { World } from './worldgen.ts';
import { ZONES } from './zones.ts';
import type { BoxType, EnemyType, NodeType } from './zones.ts';

/** 無盡地下迷宮。d：目前樓層；best：到過最深的樓層；gate：已啟動的最深傳送門；floors：今天走過的樓層 */
export interface Maze { d: number; best: number; gate: number; resetAt: number; floors: Record<string, ZoneState>; /** 這趟的祝福，不在迷宮時沒有 */ run?: Run; /** 偷過商人的東西，記恨到什麼時候 */ grudge?: number; /** 第 15 層的小村，見 hamlet.ts */ town?: Hamlet }
export const newMaze = (): Maze => ({ d: 1, best: 0, gate: 0, resetAt: 0, floors: {} });
/** 每幾層一座傳送門 */
export const GATE_EVERY = 3;
export const isGate = (d: number) => d % GATE_EVERY === 0;
/** 已啟動的傳送門樓層，由深到淺 */
export const gatesOf = (s: SaveData) => Array.from({ length: s.maze.gate / GATE_EVERY }, (_, i) => s.maze.gate - i * GATE_EVERY);
const KEEP = 40;
const MAX = 9999;

/** 目前樓層的狀態；過了一天整座迷宮重新排列 */
export function mazeFloor(s: SaveData, r: () => number = Math.random): ZoneState {
  const m = s.maze;
  if (s.time >= m.resetAt) { m.floors = {}; m.resetAt = s.time + DAY; }
  const st = m.floors[m.d] ??= { seed: s.week === undefined ? Math.floor(r() * 2 ** 31) : weekSeed(s.week, m.d), resetAt: m.resetAt, gone: [], killed: [], loot: {} };
  // 走得很深時只留最近的樓層，避免存檔過大
  const far = Object.keys(m.floors).map(Number).sort((a, b) => Math.abs(a - m.d) - Math.abs(b - m.d)).slice(KEEP);
  for (const d of far) delete m.floors[d];
  return st;
}
export interface MazePrize { token: number; items: [ItemId, number][] }
/** 移動到某一層；第一次抵達傳送門樓層時啟動並領取獎勵 */
export function gotoFloor(s: SaveData, d: number): MazePrize | null {
  const m = s.maze;
  m.d = Math.max(1, Math.min(MAX, d));
  m.best = Math.max(m.best, m.d);
  if (!isGate(m.d) || m.d <= m.gate) return null;
  m.gate = m.d;
  const items: [ItemId, number][] = [['medkit', 1], ...(m.d % 6 === 0 ? [['skill_book', 1] as [ItemId, number]] : [['parts', 3] as [ItemId, number]]), ...(m.d >= 9 ? [['blueprint', Math.min(5, Math.floor(m.d / 6))] as [ItemId, number]] : [])];
  return { token: 8 + m.d * 2, items };
}
/** 發獎；放不下的回傳給畫面丟在地上 */
export const givePrize = (s: SaveData, p: MazePrize): [ItemId, number][] =>
  ([['token', p.token], ...p.items] as [ItemId, number][]).map(([id, n]) => [id, giveItem(s, id, n)] as [ItemId, number]).filter((x) => x[1] > 0);

/** 愈深愈強：生命每層 +7%，傷害每層 +4%，經驗跟著生命增加 */
export const mazePower = (d: number) => ({ hp: 1 + 0.07 * (d - 1), dmg: 1 + 0.04 * (d - 1) });
export const THEMES = ['岩窟', '苔原', '冰窖', '熔岩', '深淵'];
export const themeOf = (d: number) => Math.floor((d - 1) / GATE_EVERY) % THEMES.length;
/** [敵人, 出現的最淺樓層, 權重] */
const FOES: [EnemyType, number, number][] = [['walker', 1, 8], ['crawler', 1, 6], ['runner', 2, 5], ['bloater', 2, 3], ['screamer', 3, 1.5], ['stalker', 4, 3], ['soldier', 5, 5], ['breaker', 6, 2], ['brute', 10, 1]];
/** 傳送門樓層的守衛輪流出現 */
export const guardOf = (d: number): EnemyType | null => (isGate(d) ? (['brute', 'boss', 'titan'] as const)[(d / GATE_EVERY - 1) % 3] : null);
const boxesOf = (d: number): [BoxType, number][] => [['crate', 4], ['cabinet', 2], ['medcab', d % 2 ? 1 : 2], ['military', Math.min(4, 1 + Math.floor(d / 4))], ['armory', isGate(d) ? 1 : 0]];
const NODES_IN: [NodeType, number][] = [['iron', 4], ['rock', 2], ['mushroom', 5]];

/** 怪物廣場：沒有隔間、擠滿怪物的樓層。第 1 層與傳送門樓層不會出現 */
export const SWARM = { odds: 0.05, foes: 34, max: 60 };
export const swarmAt = (seed: number, d: number) => d > 1 && !isGate(d) && rng((seed ^ hash(`swarm${d}`)) >>> 0)() < SWARM.odds;
/** 迷宮商人的出現機率；第 1 層、傳送門樓層與怪物廣場不會出現 */
export const SHOP_ODDS = 0.12;
export const shopAt = (seed: number, d: number) => d > 1 && !isGate(d) && !swarmAt(seed, d) && rng((seed ^ hash(`peddler${d}`)) >>> 0)() < SHOP_ODDS;
export function mazeWorld(seed: number, d: number): World {
  const R = rng((seed ^ hash(`maze${d}`)) >>> 0), half = ZONES.maze.half, N = half * 2 / CAVE_CELL;
  const w: World = { nodes: [], boxes: [], enemies: [], walls: [], pumps: [], decor: [], theme: themeOf(d) };
  const open = Array.from({ length: N }, () => Array<boolean>(N).fill(false));
  const at = (c: number, r: number) => ({ x: (c + 0.5) * CAVE_CELL - half, z: (r + 0.5) * CAVE_CELL - half });
  const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // 從隨機的邊角開始挖，保證全部連通
  const [sc, sr] = [R() < 0.5 ? 1 : N - 2, R() < 0.5 ? 1 : N - 2], stack: [number, number][] = [[sc, sr]];
  open[sr][sc] = true;
  while (stack.length) {
    const [c, r] = stack.at(-1)!, next = shuffle([...dirs]).find(([dc, dr]) => open[r + dr * 2]?.[c + dc * 2] === false);
    if (!next) { stack.pop(); continue; }
    open[r + next[1]][c + next[0]] = open[r + next[1] * 2][c + next[0] * 2] = true;
    stack.push([c + next[0] * 2, r + next[1] * 2]);
  }
  for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) if (r % 2 !== c % 2 && R() < 0.13) open[r][c] = true;
  const rooms: [number, number][] = [];
  for (let k = 0; k < 3; k++) { // 幾處較大的空間
    const c = 1 + 2 * Math.floor(R() * ((N - 3) / 2)), r = 1 + 2 * Math.floor(R() * ((N - 3) / 2));
    rooms.push([c, r]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) open[r + i][c + j] = true;
  }
  const swarm = swarmAt(seed, d);
  if (swarm) for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) open[r][c] = true;
  const dist = Array.from({ length: N }, () => Array<number>(N).fill(-1)), queue: [number, number][] = [[sc, sr]];
  dist[sr][sc] = 0;
  for (const [c, r] of queue) for (const [dc, dr] of dirs) if (open[r + dr]?.[c + dc] && dist[r + dr][c + dc] < 0) { dist[r + dr][c + dc] = dist[r][c] + 1; queue.push([c + dc, r + dr]); }
  // 向下的樓梯在路程最遠、直線距離也夠遠的地方，守衛才不會隔牆就發現玩家
  const start = at(sc, sr), far = [...queue].reverse().find(([c, r]) => Math.hypot(at(c, r).x - start.x, at(c, r).z - start.z) > 28);
  const [ec, er] = far ?? queue.at(-1)!, end = at(ec, er);
  w.start = start;
  w.stairs = [{ k: 'up', ...start }, { k: 'down', ...end }];
  const taken = new Set([`${sc},${sr}`, `${ec},${er}`]);
  if (isGate(d)) { const [c, r] = queue[2]; taken.add(`${c},${r}`); w.stairs.push({ k: 'portal', ...at(c, r) }); }
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (open[r][c]) continue;
    let e = c; while (e + 1 < N && !open[r][e + 1]) e++;
    w.walls.push({ x: (at(c, r).x + at(e, r).x) / 2, z: at(c, r).z, w: (e - c + 1) * CAVE_CELL, d: CAVE_CELL });
    c = e;
  }
  const free = shuffle(queue.filter(([c, r]) => !taken.has(`${c},${r}`)));
  const byWall = (gap: number) => {
    const i = free.findIndex(([c, r]) => dirs.some(([dc, dr]) => !open[r + dr][c + dc]));
    if (i < 0) return null;
    const [c, r] = free.splice(i, 1)[0], [dc, dr] = shuffle([...dirs]).find(([x, z]) => !open[r + z][c + x])!, p = at(c, r);
    return { x: p.x + dc * gap, z: p.z + dr * gap, rot: Math.atan2(-dc, -dr) };
  };
  const chests = boxesOf(d).map(([t, n]) => [t, swarm ? n * 2 + (t === 'armory' ? 1 : 0) : n] as const);
  for (const [t, n] of chests) for (let i = 0; i < n; i++) { const p = byWall(1.4); if (p) w.boxes.push({ id: `b${t}${i}`, t, ...p }); }
  for (const s of w.stairs) w.decor.push({ t: 'torch', x: s.x + 1.6, z: s.z - 1.6, rot: 0 });
  for (let i = 0; i < (swarm ? 14 : 7); i++) { const p = byWall(1.6); if (p) w.decor.push({ t: 'torch', ...p }); }
  for (const [t, n] of NODES_IN) for (let i = 0; i < n; i++) { const p = byWall(1.1); if (p) w.nodes.push({ id: `${t}${i}`, t, x: p.x, z: p.z, rot: R() * 6.28, s: 0.8 + R() * 0.3 }); }
  const dens = shuffle(queue.filter(([c, r]) => dist[r][c] >= 4 && (!swarm || Math.hypot(at(c, r).x - start.x, at(c, r).z - start.z) > 13) && !taken.has(`${c},${r}`))), pool = FOES.filter((f) => f[1] <= d), total = pool.reduce((a, f) => a + f[2], 0);
  for (let i = 0; i < (swarm ? Math.min(SWARM.max, SWARM.foes + d) : Math.min(26, 10 + d)); i++) {
    let k = R() * total;
    const t = (pool.find((f) => (k -= f[2]) < 0) ?? pool[0])[0], p = at(...dens[i % dens.length]);
    w.enemies.push({ id: `${t}${i}`, t, x: p.x + (R() - 0.5) * 1.6, z: p.z + (R() - 0.5) * 1.6 });
  }
  if (shopAt(seed, d)) {
    const p = byWall(1);
    if (p) { w.shop = { x: p.x, z: p.z }; w.decor.push({ t: 'torch', x: p.x + 1.1, z: p.z, rot: 0 }); w.enemies = w.enemies.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) > 7); }
  }
  // 怪物屋：挑一間沒有樓梯、出入口不多的大房間；其他樓層的排列不受影響
  if (!swarm && !isGate(d) && !w.shop && denAt(seed, d)) for (const [c0, r0] of rooms) {
    const mid = at(c0 + 1, r0 + 1), r = CAVE_CELL * 1.5, inside = (o: { x: number; z: number }, m = 0) => Math.max(Math.abs(o.x - mid.x), Math.abs(o.z - mid.z)) < r + m, gates: { x: number; z: number }[] = [];
    for (let i = 0; i < 3; i++) for (const [c, q] of [[c0 + i, r0 - 1], [c0 + i, r0 + 3], [c0 - 1, r0 + i], [c0 + 3, r0 + i]]) if (open[q]?.[c]) gates.push(at(c, q));
    if (gates.length > 6 || w.stairs.some((s) => inside(s, CAVE_CELL))) continue;
    w.den = { ...mid, r, gates };
    w.enemies = w.enemies.filter((e) => !inside(e)); w.nodes = w.nodes.filter((n) => !inside(n)); w.boxes = w.boxes.filter((b) => !inside(b));
    for (const [i, t] of (['armory', 'military', d >= 6 ? 'armory' : 'military'] as const).entries()) w.boxes.push({ id: `den${i}`, t, x: mid.x + (i - 1) * 2.3, z: mid.z, rot: 0 });
    break;
  }
  const guard = guardOf(d);
  if (guard) w.enemies.push({ id: `guard${d}`, t: guard, ...end });
  return w;
}

/** 掉落袋是否在玩家目前所在的地方；迷宮的樓層與異世界的房間也要一起比對 */
export const bagHere = (s: SaveData, b: Bag) => b.zone === s.player.zone && (b.zone !== 'maze' || b.d === s.maze.d) && (b.zone !== 'realm' || b.d === s.realm?.now?.d);

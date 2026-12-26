import { addItem, addStack, count, removeItem, roomFor } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { item } from './items.ts';
import { BUILDS, RECIPES, recipeById } from './recipes.ts';
import type { Recipe } from './recipes.ts';
import { advanceJob, jobTime, stowJob } from './rules.ts';
import type { Building, SaveData } from './save.ts';
import { storageMul } from './stock.ts';
import { recipeOpen } from './world.ts';

/** 自動化生產線：輸送帶把後方設施的東西送到前方設施 */
export const DIRS = [[0, 1], [-1, 0], [0, -1], [1, 0]] as const;
/** 機器一次備料的份數、離家最多補算的時間、砲塔補到的子彈數 */
export const LINE = { batch: 5, max: 7 * 1440, ammo: 99, loops: 4000 };
/** 組裝機能做的東西：可以堆疊、本來在手上或工作台製作的 */
const ASSEMBLY = RECIPES.filter((r) => (r.at === 'hand' || r.at === 'workbench') && item(r.out).stack > 1);
const SMELT = RECIPES.filter((r) => r.at === 'furnace');
export const isMaker = (t: Building['t']) => t === 'furnace' || t === 'assembler';
/** 這台機器可以設定自動製作的配方 */
export const autoList = (s: SaveData, b: Building): Recipe[] => (b.t === 'furnace' ? SMELT : b.t === 'assembler' ? ASSEMBLY.filter((r) => recipeOpen(s, r)) : []);
/** 熔爐與組裝機上方的標籤：設定好的配方（停工時也看得到），沒設定就顯示手動排的工作 */
export const makeTitle = (b: Building) => { const r = isMaker(b.t) && recipeById.get(b.auto ?? b.job?.r ?? ''); return r ? `⚙ ${item(r.out).name}` : ''; };
export function setAuto(s: SaveData, b: Building, id: string): string | null {
  if (!id) { delete b.auto; return null; }
  const r = autoList(s, b).find((x) => x.id === id);
  if (!r) return '這台機器不能做這個';
  if (s.player.level < r.lv) return `需要等級 ${r.lv}`;
  b.auto = id;
  return null;
}
export const validAuto = (b: { t: unknown; auto?: unknown }) => b.auto === undefined || (typeof b.auto === 'string' && ((b.t === 'furnace' && SMELT.some((r) => r.id === b.auto)) || (b.t === 'assembler' && ASSEMBLY.some((r) => r.id === b.auto))));

export interface Route { from: Building; /** 經過的輸送帶，由起點到終點 */ path: Building[] }
const key = (x: number, z: number) => `${x},${z}`;
const giver = (b: Building) => !!b.box && (!!BUILDS[b.t].storage || isMaker(b.t) || b.t === 'robot' || b.t === 'pen');
const taker = (b: Building) => !!b.box && (!!BUILDS[b.t].storage || isMaker(b.t) || b.t === 'turret');
/** 每個目的設施由哪些設施、經過哪些輸送帶供應；可以轉彎與合流 */
export function routesOf(s: SaveData): Map<Building, Route[]> {
  const out = new Map<Building, Route[]>(), belts = s.builds.filter((b) => b.t === 'belt');
  if (!belts.length) return out;
  const at = new Map<string, Building>();
  for (const b of s.builds) if (BUILDS[b.t].kind === 'furniture') at.set(key(b.x, b.z), b);
  const step = (b: Building, k: 1 | -1) => { const [x, z] = DIRS[b.rot ?? 0]; return at.get(key(b.x + x * k, b.z + z * k)); };
  /** 每條輸送帶前面接的是誰 */
  const into = new Map<Building, Building[]>();
  for (const b of belts) { const n = step(b, 1); if (n) into.set(n, [...(into.get(n) ?? []), b]); }
  for (const [to, ends] of into) {
    if (to.t === 'belt' || !taker(to)) continue;
    const seen = new Set<Building>(), list: Route[] = [], queue: Building[][] = ends.map((e) => [e]);
    for (const path of queue) {
      const b = path[0]; if (seen.has(b)) continue;
      seen.add(b);
      const back = step(b, -1);
      if (back && back !== to && back.t !== 'belt' && giver(back) && !list.some((r) => r.from === back)) list.push({ from: back, path });
      for (const p of into.get(b) ?? []) if (p.t === 'belt' && !path.includes(p)) queue.push([p, ...path]);
    }
    if (list.length) out.set(to, list);
  }
  return out;
}
/** 運送的東西，給畫面用 */
export interface Parcel { id: string; route: Route; to: Building }
export interface LineRun { changed: Set<Building>; parcels: Parcel[] }
/** 儲物箱互相搬運時，只搬目的箱標籤指定的種類；沒有標籤就不搬，免得把整箱清空 */
const wants = (from: Building, to: Building, id: string) => (BUILDS[from.t].storage ? !!to.tag?.take?.includes(item(id).cat) : !(from.t === 'robot' && id === 'seeds'));
/** 執行到目前時間；離家與睡覺期間一併補算 */
export function runLines(s: SaveData): LineRun {
  const run: LineRun = { changed: new Set(), parcels: [] }, routes = routesOf(s), makers = s.builds.filter((b) => isMaker(b.t) && b.auto);
  let t = Math.max(s.lineAt ?? s.time, s.time - LINE.max);
  s.lineAt = s.time;
  if (!routes.size && !makers.length) { for (const b of s.builds) if (b.t === 'assembler' && b.job) { advanceJob(b, s.time); if (stowJob(s, b)) run.changed.add(b); } return run; }
  const say = (id: string, route: Route, to: Building) => { run.changed.add(route.from).add(to); if (!run.parcels.some((p) => p.to === to && p.route.from === route.from)) run.parcels.push({ id, route, to }); };
  const feed = (to: Building, r: Recipe, list: Route[]) => {
    if (to.job && (to.job.r !== r.id || to.job.out)) return;
    let k = LINE.batch - (to.job?.left ?? 0);
    const need = Object.entries(r.cost) as [string, number][], ok = (x: Route) => !(x.from.t === 'pen');
    for (const [id, n] of need) k = Math.min(k, Math.floor(list.filter(ok).reduce((a, x) => a + count(x.from.box!, id), 0) / n));
    if (k <= 0) return;
    for (const [id, n] of need) { let left = n * k; for (const x of list.filter(ok)) { const c = Math.min(left, count(x.from.box!, id)); if (c) { removeItem(x.from.box!, id, c); left -= c; say(id, x, to); } } }
    if (!to.job) to.job = { r: r.id, left: k, start: t, out: 0 }; else { if (!to.job.left) to.job.start = t; to.job.left += k; }
    run.changed.add(to);
  };
  const haul = (to: Building, x: Route) => {
    const src = x.from.box!, dst = to.box!, mul = storageMul(to);
    for (const [i, st] of src.entries()) {
      if (!st || st.k || !wants(x.from, to, st.id)) continue;
      const left = addStack(dst, { ...st }, mul);
      if (left === st.n) continue;
      if (left) st.n = left; else src[i] = null as Slot;
      say(st.id, x, to);
    }
  };
  for (let loop = 0; loop < LINE.loops; loop++) {
    for (const b of s.builds) if (isMaker(b.t) && b.job) { advanceJob(b, t); if (stowJob(s, b)) run.changed.add(b); }
    for (const [to, list] of routes) {
      const r = to.auto ? recipeById.get(to.auto) : undefined;
      if (r) feed(to, r, list);
      else if (to.t === 'turret') for (const x of list) { const n = Math.min(LINE.ammo - count(to.box!, 'ammo_9mm'), count(x.from.box!, 'ammo_9mm'), roomFor(to.box!, 'ammo_9mm')); if (n > 0) { removeItem(x.from.box!, 'ammo_9mm', n); addItem(to.box!, 'ammo_9mm', n); say('ammo_9mm', x, to); } }
      else if (BUILDS[to.t].storage) for (const x of list) haul(to, x);
    }
    // 直接跳到下一批完成的時間
    const next = Math.min(...makers.filter((b) => b.job?.left).map((b) => b.job!.start + jobTime(b, b.job!.r) * b.job!.left));
    if (!(next <= s.time)) break;
    t = Math.max(t, next);
  }
  return run;
}
/** 面板顯示的狀態 */
export function lineInfo(s: SaveData, b: Building): { from: Building[]; to: Building[]; note: string; ok: boolean } {
  const all = routesOf(s), list = all.get(b) ?? [], from = list.map((r) => r.from), to = [...all].filter(([, l]) => l.some((r) => r.from === b)).map(([x]) => x);
  const r = b.auto ? recipeById.get(b.auto) : undefined;
  if (isMaker(b.t)) {
    if (!r) return { from, to, ok: false, note: '還沒選擇要自動製作的東西' };
    if (!from.length) return { from, to, ok: false, note: '沒有材料來源：用輸送帶把儲物箱接到這台機器' };
    if (b.job && b.job.r !== r.id) return { from, to, ok: false, note: '等手動排隊的工作完成並取出後開始' };
    if (b.job?.out) return { from, to, ok: false, note: '儲存格滿了：在前方接輸送帶到儲物箱' };
    const lack = Object.entries(r.cost).filter(([id, n]) => list.reduce((a, x) => a + count(x.from.box!, id), 0) < n!);
    return !b.job?.left && lack.length ? { from, to, ok: false, note: `來源缺少：${lack.map(([id]) => item(id).name).join('、')}` } : { from, to, ok: true, note: '運作中' };
  }
  if (from.some((x) => BUILDS[x.t].storage) && BUILDS[b.t].storage && !b.tag?.take?.length) return { from, to, ok: false, note: '從其他儲物箱搬過來的種類由這個箱子的標籤決定，請先設定標籤' };
  return { from, to, ok: true, note: from.length || to.length ? '運作中' : '' };
}

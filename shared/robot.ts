import { addItem, count, removeItem, roomFor } from './inventory.ts';
import { recipeById } from './recipes.ts';
import { MUT_IDS, MUTS } from './mutate.ts';
import { advanceJob, tookMuts } from './rules.ts';
import { payStores, putStores, stores } from './stock.ts';
import type { Building, SaveData } from './save.ts';
import { CROPS, isCrop } from './crops.ts';
import { reap } from './farm.ts';

/** 照顧範圍（格），以機器人為中心的正方形 */
export const ROBOT_RANGE = 3;
const ALL = Object.keys(CROPS).map((id) => recipeById.get(id)!);
/** 機器人目前要種的作物 */
export const cropOf = (b: Building) => recipeById.get(isCrop(b.crop) ? b.crop : 'garden:carrot')!;

const near = (g: Building, b: Building) => Math.max(Math.abs(g.x - b.x), Math.abs(g.z - b.z)) <= ROBOT_RANGE;
/** 每塊菜圃只歸一台機器人；範圍重疊時平均分配，各台才能種自己指定的作物 */
export function assignGardens(s: SaveData): Map<number, Building[]> {
  const bots = s.builds.filter((b) => b.t === 'robot'), out = new Map(bots.map((b) => [b.id, [] as Building[]]));
  const rows = s.builds.filter((g) => g.t === 'garden').map((g) => ({ g, by: bots.filter((b) => near(g, b)) })).filter((r) => r.by.length).sort((a, b) => a.by.length - b.by.length);
  const far = (g: Building, b: Building) => Math.hypot(g.x - b.x, g.z - b.z);
  for (const { g, by } of rows) out.get(by.reduce((a, b) => (out.get(b.id)!.length - out.get(a.id)!.length || far(g, b) - far(g, a)) < 0 ? b : a).id)!.push(g);
  return out;
}
export const gardensOf = (s: SaveData, b: Building) => assignGardens(s).get(b.id) ?? [];
/** 範圍內還有其他機器人在分擔菜圃 */
export const sharesFields = (s: SaveData, b: Building) => s.builds.some((o) => o.t === 'robot' && o.id !== b.id && s.builds.some((g) => g.t === 'garden' && near(g, b) && near(g, o)));

/** 執行到目前時間，離家與睡覺期間的收成一併補算；回傳有變動的菜圃 */
export function runRobots(s: SaveData, roll = Math.random): Set<Building> {
  const changed = new Set<Building>(), plots = assignGardens(s);
  for (const b of s.builds) {
    if (b.t !== 'robot' || !b.box) continue;
    const from = b.last ?? s.time, fields = plots.get(b.id) ?? [];
    // 先前放不下的作物，箱子有空位時補放
    for (const out of [...ALL.map((r) => r.out), ...MUT_IDS.map((k) => MUTS[k].out)]) {
      const held = count(b.box, out), rest = held && putStores(s, out, held);
      if (rest < held) { removeItem(b.box, out, held - rest); changed.add(b); }
    }
    // 每輪每塊菜圃只做一次，種子才會平均分配
    for (let moved = true; moved;) {
      moved = false;
      for (const g of fields) {
        advanceJob(g, s.time);
        let start = from;
        if (g.job) {
          if (!g.job.out) continue;
          const CROP = recipeById.get(g.job.r)!;
          // 先放進避難所的儲物箱，放不下的留在機器人身上；兩邊都滿了就留在菜圃
          const room = stores(s).reduce((a, x) => a + roomFor(x.slots, CROP.out, x.mul), 0) + roomFor(b.box, CROP.out);
          const k = Math.min(g.job.out, Math.floor(room / CROP.n));
          if (!k) continue;
          const mut = g.job.mut;
          if (mut) { // 變種果實放不下時先不收成
            if (MUT_IDS.some((m) => mut[m] && stores(s).reduce((a, x) => a + roomFor(x.slots, MUTS[m].out, x.mul), 0) + roomFor(b.box!, MUTS[m].out) < mut[m]!)) continue;
            for (const m of MUT_IDS) if (mut[m]) addItem(b.box, MUTS[m].out, putStores(s, MUTS[m].out, mut[m]!));
            delete g.job.mut; tookMuts(s, mut);
          }
          addItem(b.box, CROP.out, putStores(s, CROP.out, k * CROP.n));
          const more = reap(s, k, roll, !!g.bees);
          if (more.seeds) putStores(s, 'seeds', addItem(b.box, 'seeds', more.seeds));
          const twin = more.twin * CROP.n, got = twin - (twin && addItem(b.box, CROP.out, putStores(s, CROP.out, twin)));
          s.stats.crafted[CROP.out] = (s.stats.crafted[CROP.out] ?? 0) + CROP.n * k + got;
          g.job.out -= k; changed.add(g);
          if (g.job.left || g.job.out) continue; // 玩家排隊的份數繼續種
          start = Math.max(from, g.job.start); // 成熟的時間點，但不早於上次執行
          delete g.job;
          changed.add(g); moved = true;
        }
        // 先用身上的種子，沒有才從儲物箱或其他機器人拿
        if (!removeItem(b.box, 'seeds', 1) && !payStores(s, { seeds: 1 }) && !s.builds.some((o) => o.t === 'robot' && o.box && removeItem(o.box, 'seeds', 1))) continue;
        g.job = { r: cropOf(b).id, left: 1, start, out: 0 };
        changed.add(g); moved = true;
      }
    }
    b.last = s.time;
  }
  return changed;
}

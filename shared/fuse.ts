import { GEM_KINDS } from './gem.ts';
import type { GemKind } from './gem.ts';
import { addItem, giveItem } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { item } from './items.ts';
import type { ItemId } from './items.ts';
import { recipeById, RECIPES } from './recipes.ts';
import type { Recipe } from './recipes.ts';
import type { SaveData } from './save.ts';
import { hasUlt, UV } from './perks.ts';
import { bonus } from './skills.ts';
import { benches, pooled, putStores, snapshot, sources } from './stock.ts';

/** 寶石一鍵合成：整批一次結算；每一次的機率、經驗與統計都和逐一製作相同 */
export type FuseTo = 2 | 3;
export const FUSE_NAME: Record<FuseTo, string> = { 2: '精緻', 3: '完美' };
const NEED = 3;
const recipeOf = (k: GemKind, to: FuseTo): Recipe => RECIPES.find((r) => r.out === `${k}${to}`) ?? recipeById.get(`${k}${to}`)!;
export const feeOf = (to: FuseTo) => (recipeOf('ruby', to).cost as Record<string, number>).token;
export const lvOf = (to: FuseTo) => recipeOf('ruby', to).lv;
/** 沒有鎖定的數量；鎖定的那一格不使用 */
export const free = (s: SaveData, id: string) => sources(s).reduce((a, l) => a + l.reduce((n, x) => n + (x && x.id === id && !x.k ? x.n : 0), 0), 0);
export interface FuseRow { k: GemKind; /** 粗糙、精緻、完美目前可用的數量 */ have: [number, number, number]; /** 合成精緻、完美各幾次 */ to2: number; to3: number; /** 合成後的數量 */ left: [number, number, number] }
export interface FusePlan { to: FuseTo; rows: FuseRow[]; /** 總共幾次、花多少金幣 */ n: number; coin: number; /** 錢夠的話可以合成幾次 */ want: number }
function fill(s: SaveData, to: FuseTo, purse: number): FusePlan {
  const rows: FuseRow[] = GEM_KINDS.map((k) => { const have = [1, 2, 3].map((n) => free(s, `${k}${n}`)) as FuseRow['have']; return { k, have, to2: 0, to3: 0, left: [...have] as FuseRow['left'] }; });
  let coin = 0;
  /** 由上而下每種輪流一次，直到材料或金幣用完 */
  const round = (step: FuseTo) => {
    const fee = feeOf(step);
    for (let go = true; go;) { go = false; for (const r of rows) if (r.left[step - 2] >= NEED && coin + fee <= purse) { r.left[step - 2] -= NEED; r.left[step - 1]++; if (step === 2) r.to2++; else r.to3++; coin += fee; go = true; } }
  };
  if (to === 3) round(3); // 手上現成的精緻先合成，錢不夠時才不會全花在前一步
  round(2); if (to === 3) round(3);
  return { to, rows: rows.filter((r) => r.to2 || r.to3), n: rows.reduce((a, r) => a + r.to2 + r.to3, 0), coin, want: 0 };
}
export function fusePlan(s: SaveData, to: FuseTo): FusePlan { const p = fill(s, to, free(s, 'token')); p.want = fill(s, to, Infinity).n; return p; }
/** 不能合成的原因；可以時為 null */
export function fuseLock(s: SaveData, to: FuseTo): string | null {
  const lv = lvOf(to); if (s.player.level < lv) return `需要等級 ${lv}`;
  const p = fusePlan(s, to); if (p.n) return null;
  if (!p.want) return to === 2 ? '沒有 3 顆以上的同種粗糙寶石' : '沒有 3 顆以上的同種寶石可以合成';
  return `金幣不足，合成一次至少要 ${feeOf(fill(s, 2, Infinity).n ? 2 : 3)} 金幣`;
}
function take(from: Slot[][], id: string, n: number) {
  for (const l of from) for (let i = 0; i < l.length && n; i++) { const x = l[i]; if (!x || x.id !== id || x.k) continue; const k = Math.min(n, x.n); x.n -= k; n -= k; if (!x.n) l[i] = null; }
  return n;
}
/** 鎖定的格子不收新的寶石 */
const shield = (from: Slot[][], on: boolean) => { for (const l of from) for (const x of l) if (x) { if (on && x.k) x.id = `#${x.id}` as ItemId; else if (!on && x.id.startsWith('#')) x.id = x.id.slice(1) as ItemId; } };
export interface Fused { err?: string; /** 每一次製作的配方，供結算經驗 */ made: Recipe[]; /** 大師之手多得的數量 */ extra: number; /** 省料沒用掉材料的次數 */ saved: number; plan: FusePlan }
/** 依預覽合成；放不下時全部還原 */
export function fuse(s: SaveData, to: FuseTo, R: () => number = Math.random): Fused {
  const plan = fusePlan(s, to), out: Fused = { made: [], extra: 0, saved: 0, plan }, why = fuseLock(s, to); if (why) return { ...out, err: why };
  const undo = snapshot(s), crafted = { ...s.stats.crafted }, thrift = bonus(s, 'thrift'), twin = hasUlt(s, '製作', 0) ? UV.twin : 0, home = s.player.zone === 'home';
  const back = (err: string): Fused => { undo(); s.stats.crafted = crafted; return { plan, made: [], extra: 0, saved: 0, err }; };
  const give = (id: ItemId, n: number) => { const from = sources(s); shield(from, true); let left = giveItem(s, id, n); if (home) for (const b of benches(s)) left = left && addItem(b, id, left); if (left && pooled(s)) left = putStores(s, id, left); shield(from, false); return left; };
  for (const step of [2, 3] as const) for (const row of plan.rows) {
    const n = step === 2 ? row.to2 : row.to3; if (!n) continue;
    const r = recipeOf(row.k, step); let paid = 0, more = 0;
    for (let i = 0; i < n; i++) { if (R() >= thrift) paid++; else out.saved++; if (twin && R() < twin) more += r.n; out.made.push(r); }
    for (const [id, c] of Object.entries(r.cost)) if (take(sources(s), id, c * paid)) return back('材料不足');
    if (give(r.out as ItemId, n * r.n + more)) return back('背包和箱子都放不下，這次沒有合成');
    out.extra += more; s.stats.crafted[r.out] = (s.stats.crafted[r.out] ?? 0) + n * r.n + more;
  }
  return out;
}
export const gemName = (k: GemKind, lv: 1 | 2 | 3) => item(`${k}${lv}`).name;

import { below } from './cellar.ts';
import { canPaint } from './paint.ts';
import { BUILDS } from './recipes.ts';
import type { BuildType, Cost } from './recipes.ts';
import { BUILD_LIMIT, buildAt, buildCost, buildHp, canBuild, placeBuild, upgradeBuild } from './rules.ts';
import type { Building, SaveData } from './save.ts';
import { COLORS } from './look.ts';

/** 藍圖：只記錄格局與外觀，不含箱子內容與升級 */
export type PlanItem = [t: number, x: number, z: number, dir: number, tier: number, rot: number, c: number];
export interface Plan { name: string; list: PlanItem[] }
export const PLAN_MAX = 5, PLAN_NAME = 12, PLAN_SIZE = 1500;
/** 代碼使用的順序：只能往後加，不能更動 */
const ORDER: BuildType[] = ['floor', 'wall', 'door', 'workbench', 'campfire', 'chest', 'furnace', 'rain', 'garden', 'grove', 'sprinkler', 'hive', 'cask', 'bed', 'spikes', 'turret', 'robot', 'recycler', 'kitchen', 'cabinet', 'table', 'chair', 'lamp', 'rug', 'pen', 'beacon', 'altar', 'rift', 'compass', 'sword_shrine', 'war_drum', 'soul_lamp', 'dragon_egg', 'guild_banner', 'guild_crest', 'stand', 'trophy', 'dummy', 'belt', 'assembler', 'incubator', 'generator', 'spotlight', 'fence', 'siren', 'cellar', 'boss_shelf', 'greenhouse', 'gun_bench', 'gem_bench', 'garage', 'bookcase', 'desk', 'ward_bed', 'medshelf', 'weaponrack', 'sandbag', 'winerack', 'toolwall'];
export const planType = (p: PlanItem) => ORDER[p[0]];
const EMPTY = 31;
export const capture = (builds: Pick<Building, 't' | 'x' | 'z' | 'dir' | 'tier' | 'rot' | 'c'>[]): PlanItem[] => builds.filter((b) => !below(b.x)).map((b) => [ORDER.indexOf(b.t), b.x, b.z, b.dir, b.tier, b.rot ?? 0, b.c ?? EMPTY]);
const ok = (p: unknown): p is PlanItem => Array.isArray(p) && p.length === 7 && p.every((n) => Number.isInteger(n)) && !!ORDER[p[0]] && Math.abs(p[1]) <= BUILD_LIMIT && Math.abs(p[2]) <= BUILD_LIMIT
  && (p[3] === 0 || p[3] === 1) && (p[4] === 0 || (p[4] === 1 && !!BUILDS[ORDER[p[0]]].upgrade) || (p[4] === 2 && !!BUILDS[ORDER[p[0]]].steel)) && p[5] >= 0 && p[5] <= 3 && (p[6] === EMPTY || (canPaint(ORDER[p[0]]) && !!COLORS[p[6]]));
const list = (x: unknown): x is PlanItem[] => Array.isArray(x) && x.length > 0 && x.length <= PLAN_SIZE && x.every(ok);
export const cleanPlanName = (v: string) => Array.from(v.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()).slice(0, PLAN_NAME).join('');
export const validPlans = (x: unknown) => Array.isArray(x) && x.length <= PLAN_MAX && x.every((p: Plan) => typeof p === 'object' && p !== null && typeof p.name === 'string' && p.name.length <= PLAN_NAME * 2 && list(p.list));

const HEAD = 'LDID-';
const sum = (b: Uint8Array) => b.reduce((a, x) => (a * 31 + x) % 65521, 7);
/** 分享代碼：每件 4 個位元組，附檢查碼 */
export function encode(items: PlanItem[]): string {
  const b = new Uint8Array(items.length * 4 + 2);
  items.forEach(([t, x, z, dir, tier, rot, c], i) => { b.set([t, x + 16, z + 16, 0], i * 4 + 2); b[i * 4 + 5] = c | (dir << 5) | (tier << 6); b[i * 4 + 3] |= (rot & 1) << 6; b[i * 4 + 4] |= (rot >> 1) << 6; });
  const s = sum(b.subarray(2)); b[0] = s >> 8; b[1] = s & 255;
  let out = ''; for (const x of b) out += String.fromCharCode(x);
  return HEAD + btoa(out).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(code: string): PlanItem[] | string {
  const t = code.replace(/\s+/g, '');
  if (!t.startsWith(HEAD) || t.length > 9000) return '這不是藍圖代碼';
  let b: Uint8Array;
  try { b = Uint8Array.from(atob(t.slice(HEAD.length).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); } catch { return '代碼不完整'; }
  if (b.length < 6 || (b.length - 2) % 4 || sum(b.subarray(2)) !== b[0] * 256 + b[1]) return '代碼不完整，請整段複製';
  const out: PlanItem[] = [];
  for (let i = 2; i < b.length; i += 4) out.push([b[i], (b[i + 1] & 63) - 16, (b[i + 2] & 63) - 16, (b[i + 3] >> 5) & 1, (b[i + 3] >> 6) & 3, ((b[i + 1] >> 6) & 1) | (((b[i + 2] >> 6) & 1) << 1), b[i + 3] & 31]);
  return list(out) ? out : '代碼內容錯誤';
}

const RANK = { floor: 0, edge: 1, furniture: 2 };
/** 避難所還缺的部分，地板優先 */
export const lackOf = (s: SaveData, items: PlanItem[]) => items.filter((p) => !buildAt(s, planType(p), p[1], p[2], p[3] as 0 | 1) || needsTier(s, p)).sort((a, b) => RANK[BUILDS[planType(a)].kind] - RANK[BUILDS[planType(b)].kind]);
const needsTier = (s: SaveData, p: PlanItem) => { const b = buildAt(s, planType(p), p[1], p[2], p[3] as 0 | 1); return b?.t === planType(p) && b.tier < p[4]; };
/** 補齊需要的材料 */
export function planCost(s: SaveData, items: PlanItem[]): Cost {
  const all: Record<string, number> = {}, add = (c: Cost) => { for (const [id, n] of Object.entries(c)) all[id] = (all[id] ?? 0) + n; };
  for (const p of lackOf(s, items)) { const t = planType(p), old = needsTier(s, p) ? buildAt(s, t, p[1], p[2], p[3] as 0 | 1)!.tier : -1; if (old < 0) add(buildCost(s, t)); if (old < 1 && p[4] > 0) add(BUILDS[t].upgrade!); if (p[4] > 1) add(BUILDS[t].steel!); }
  return all;
}
/** 依藍圖蓋出缺少的部分；材料不夠的先跳過。block：這個位置被擋住 */
export function rebuild(s: SaveData, items: PlanItem[], block: (t: BuildType, x: number, z: number, dir: 0 | 1) => boolean = () => false): { made: Building[]; left: number; why: string } {
  const made: Building[] = []; let left = 0, why = '';
  for (const p of lackOf(s, items)) {
    const t = planType(p), [, x, z, dir, tier, rot, c] = p, d = dir as 0 | 1, fail = (m: string) => { left++; why ||= m; };
    let b = buildAt(s, t, x, z, d);
    if (!b) {
      const err = canBuild(s, t, x, z, d) ?? (block(t, x, z, d) ? '位置被擋住' : null);
      if (err) { fail(err); continue; }
      const r = placeBuild(s, t, x, z, d, rot);
      if (typeof r === 'string') { fail(r); continue; }
      b = r; if (c !== EMPTY) b.c = c;
      made.push(b);
    } else if (b.t !== t) { fail('這裡已有建築'); continue; }
    while (b.tier < tier) {
      const err = upgradeBuild(s, b);
      if (err) { fail(err); break; }
      if (!made.includes(b)) made.push(b);
    }
  }
  return { made, left, why };
}
/** 藍圖還原成可以顯示的建築 */
export const ghosts = (items: PlanItem[]): Building[] => items.map((p, i) => { const b: Building = { id: i + 1, t: planType(p), x: p[1], z: p[2], dir: p[3] as 0 | 1, tier: p[4] as 0 | 1 | 2, hp: 1 }; b.hp = buildHp(b); if (p[5]) b.rot = p[5]; if (p[6] !== EMPTY) b.c = p[6]; return b; });

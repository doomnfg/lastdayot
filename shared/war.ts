import { BUILDS } from './recipes.ts';
import type { BuildType } from './recipes.ts';
import { below } from './cellar.ts';
import type { Building, SaveData } from './save.ts';

/** 屍潮中受到攻擊的建築 */
export interface Hit { id: number; t: BuildType; x: number; z: number; dir: 0 | 1; tier: number; dmg: number; lost?: boolean }
export interface War { /** 第幾次屍潮 */ n: number; side: number; hits: Hit[]; kills: number; /** 已經結束 */ end?: boolean }
const HITS = 300;

export function openWar(s: SaveData) { s.war = { n: s.horde.n + 1, side: s.horde.side, hits: [], kills: 0 }; }
/** 記下一次損傷；只在屍潮期間計算 */
export function recordHit(s: SaveData, b: Building, dmg: number) {
  const w = s.war;
  if (!s.horde.wave || !w || w.end || dmg <= 0) return;
  let h = w.hits.find((x) => x.id === b.id);
  if (!h) { if (w.hits.length >= HITS) return; h = { id: b.id, t: b.t, x: b.x, z: b.z, dir: b.dir, tier: b.tier, dmg: 0 }; w.hits.push(h); }
  h.dmg += Math.round(dmg); h.tier = b.tier;
  if (b.hp <= 0) h.lost = true;
}
export const centre = (h: Pick<Building, 't' | 'x' | 'z' | 'dir'>) => (BUILDS[h.t].kind === 'edge' ? { x: h.x + (h.dir ? 0 : 0.5), z: h.z + (h.dir ? 0.5 : 0) } : { x: h.x + 0.5, z: h.z + 0.5 });
/** 地面建築的範圍（格）；沒有建築時為 null */
export function span(s: SaveData, w: War) {
  const at = [...s.builds.filter((b) => !below(b.x)), ...w.hits].map(centre);
  if (!at.length) return null;
  const xs = at.map((p) => p.x), zs = at.map((p) => p.z);
  return { x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, z0: Math.min(...zs) - 1, z1: Math.max(...zs) + 1 };
}
/** 各方向的損傷：北、東、南、西 */
export function bySide(s: SaveData, w: War): number[] {
  const r = span(s, w), out = [0, 0, 0, 0];
  if (!r) return out;
  const mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
  for (const h of w.hits) { const p = centre(h), dx = p.x - mx, dz = p.z - mz, ew = BUILDS[h.t].kind === 'edge' ? h.dir === 1 : Math.abs(dx) > Math.abs(dz); out[ew ? (dx > 0 ? 1 : 3) : dz < 0 ? 0 : 2] += h.dmg; }
  return out;
}
export const NAMES = ['北', '東', '南', '西'];
/** 依實際損傷給的補強建議 */
export function advice(s: SaveData, w: War): string[] {
  const out: string[] = [], hits = [...w.hits].sort((a, b) => b.dmg - a.dmg), top = hits[0];
  if (!top) return ['這次沒有任何建築受損。下一次屍潮會更大，先把庫存補滿。'];
  const side = bySide(s, w), at = side.indexOf(Math.max(...side)), p = centre(top), near = (t: BuildType, r: number) => s.builds.some((b) => b.t === t && !below(b.x) && Math.hypot(b.x + 0.5 - p.x, b.z + 0.5 - p.z) <= r);
  const weak = hits.filter((h) => BUILDS[h.t].kind === 'edge' && h.tier === 0).length, stone = hits.filter((h) => BUILDS[h.t].kind === 'edge' && h.tier === 1).length, lost = hits.filter((h) => h.lost).length;
  if (lost) out.push(`${lost} 處被打掉，先補回來再睡。`);
  if (weak) out.push(`受損的牆與門有 ${weak} 處還是木造，升級成石造耐久變 3 倍。`);
  else if (stone && s.player.level >= 12) out.push(`受損的牆與門有 ${stone} 處是石造，可以升級成鐵造。`);
  if (!near('turret', 5)) out.push(`${NAMES[at]}側損傷最重，附近沒有自動砲塔。`);
  if (!near('fence', 3) && !near('spikes', 3)) out.push(`在${NAMES[at]}側牆外鋪尖刺陷阱或通電鐵網，敵人會先受傷。`);
  if (!s.crew.some((c) => c.job === 'mend')) out.push('派一位倖存者負責修繕，屍潮中會自己補牆。');
  if (!s.builds.some((b) => b.t === 'spotlight')) out.push('探照燈能讓砲塔與守衛打得更遠。');
  return out.slice(0, 4);
}
const num = (v: unknown, a = 0, b = 1e9) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
export function validWar(v: unknown): boolean {
  if (typeof v !== 'object' || v === null) return false;
  const w = v as War;
  return num(w.n) && num(w.side, 0, 3) && num(w.kills) && (w.end === undefined || w.end === true) && Array.isArray(w.hits) && w.hits.length <= HITS
    && w.hits.every((h) => typeof h === 'object' && h !== null && num(h.id) && Object.hasOwn(BUILDS, h.t) && num(h.x, -200, 200) && num(h.z, -200, 200) && (h.dir === 0 || h.dir === 1) && num(h.tier, 0, 2) && num(h.dmg) && (h.lost === undefined || h.lost === true));
}

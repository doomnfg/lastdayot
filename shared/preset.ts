import { powersOf, treePool, treeUsed, validTree } from './jobtree.ts';
import type { JobTree } from './jobtree.ts';
import { validMastery } from './mastery.ts';
import { isJob } from './job.ts';
import type { PowerId } from './job.ts';
import { BRANCHES, isBranch } from './branch.ts';
import type { SaveData } from './save.ts';
import { maxHp } from './rules.ts';
import { ultCost, validUlts } from './perks.ts';
import type { Ults } from './perks.ts';
import { isSkill, SKILLS } from './skills.ts';
import type { SkillId } from './skills.ts';

/** 配點存檔：技能點、終極技能，以及存檔當時職業的職業樹 */
export interface Preset { name: string; skills: Partial<Record<SkillId, number>>; ults?: Ults; job?: SaveData['job']; branch?: SaveData['branch']; jtree?: JobTree; m?: Partial<Record<PowerId, { p: number; c: number; x?: number; f?: 1 }>> }
export const PRESETS = 3, PRESET_NAME = 8;
export const PRESET_NAMES = ['打首領', '採集', '備用'];
const clean = (x: string) => [...x.replace(/[<>&"'\p{C}]/gu, '').trim()].slice(0, PRESET_NAME).join('');
export const costOf = (p: Pick<Preset, 'skills' | 'ults'>) => Object.values(p.skills).reduce((a, b) => a + b, 0) + ultCost(p.ults);
export function savePreset(s: SaveData, i: number, name?: string): string | null {
  if (!(i >= 0 && i < PRESETS)) return '沒有這一格';
  const list = (s.presets ??= Array(PRESETS).fill(null)), was = list[i];
  const m: Preset['m'] = {};
  for (const id of powersOf(s)) { const x = s.mastery?.[id]; if (x && x.p + x.c + (x.x ?? 0) + (x.f ?? 0)) m[id] = { p: x.p, c: x.c, ...(x.x ? { x: x.x } : {}), ...(x.f ? { f: 1 } : {}) }; }
  list[i] = structuredClone({ name: clean(name ?? was?.name ?? '') || PRESET_NAMES[i], skills: s.skills, ...(s.ults && Object.keys(s.ults).length ? { ults: s.ults } : {}), ...(s.job ? { job: s.job } : {}), ...(s.branch ? { branch: s.branch } : {}), ...(s.jtree ? { jtree: s.jtree } : {}), m });
  return null;
}
export function namePreset(s: SaveData, i: number, name: string): string | null {
  const p = s.presets?.[i], n = clean(name);
  if (!p) return '這一格還沒有存檔';
  if (!n) return '請輸入名稱';
  p.name = n; return null;
}
/** 目前的配點和這一格完全相同 */
export const isPreset = (s: SaveData, i: number) => { const p = s.presets?.[i]; if (!p) return false; const t = { presets: Array(PRESETS).fill(null) as (Preset | null)[] }; const now = { ...s, ...t }; savePreset(now, i, p.name); return JSON.stringify(sorted(now.presets![i])) === JSON.stringify(sorted(p)); };
const sorted = (x: unknown): unknown => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== 0).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : x);
/** 套用；職業或進階不同時只換技能點。成功時 note 說明職業樹有沒有一起換 */
export function usePreset(s: SaveData, i: number): string | { note: string } {
  const p = s.presets?.[i];
  if (!p) return '這一格還沒有存檔';
  const have = s.player.level - 1 + s.books, need = costOf(p);
  if (need > have) return `技能點不足：這套需要 ${need} 點，目前共 ${have} 點`;
  s.skills = { ...p.skills }; if (p.ults) s.ults = { ...p.ults }; else delete s.ults;
  let note = '';
  if (p.job && p.job === s.job && p.branch === s.branch) {
    const mastery = structuredClone(s.mastery ?? {});
    for (const id of powersOf(s)) { const m = mastery[id]; if (!m) continue; const q = p.m?.[id]; m.p = q?.p ?? 0; m.c = q?.c ?? 0; if (q?.x) m.x = q.x; else delete m.x; if (q?.f) m.f = 1; else delete m.f; }
    const next = { job: s.job, branch: s.branch, mastery, jtree: p.jtree && structuredClone(p.jtree) };
    if (treeUsed(next) <= treePool(next)) { s.mastery = mastery; if (next.jtree) s.jtree = next.jtree; else delete s.jtree; } else note = '職業點數不足，職業樹沒有更換';
  } else if (p.job) note = '職業或進階不同，職業樹沒有更換';
  s.player.hp = Math.min(s.player.hp, maxHp(s));
  return { note };
}
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** 配點內容只檢查格式；點數夠不夠在套用時判斷 */
export function validPresets(x: unknown): boolean {
  if (x === undefined) return true;
  return Array.isArray(x) && x.length === PRESETS && x.every((p) => {
    if (p === null) return true;
    if (!obj(p) || typeof p.name !== 'string' || !p.name || p.name !== clean(p.name) || !obj(p.skills)) return false;
    if (!Object.entries(p.skills).every(([k, n]) => isSkill(k) && Number.isInteger(n) && (n as number) >= 0 && (n as number) <= SKILLS[k].max) || !validUlts(p.ults, p.skills)) return false;
    if ((p.job !== undefined && !isJob(p.job)) || (p.branch !== undefined && (!isBranch(p.branch) || BRANCHES[p.branch].job !== p.job)) || (p.m !== undefined && !obj(p.m))) return false;
    const mastery = Object.fromEntries(Object.entries(p.m ?? {}).map(([k, m]) => [k, obj(m) ? { ...m, n: 120 } : m]));
    return validMastery(mastery) && validTree({ job: p.job, branch: p.branch, jtree: p.jtree, mastery } as never);
  });
}

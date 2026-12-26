import { taught } from './elders.ts';
import { powersOf, treePool, treeUsed, validTree } from './jobtree.ts';
import type { JobTree } from './jobtree.ts';
import { validMastery } from './mastery.ts';
import { isJob } from './job.ts';
import type { PowerId } from './job.ts';
import { BRANCHES, isBranch } from './branch.ts';
import { HOTBAR } from './inventory.ts';
import { isItem, item } from './items.ts';
import { type Loadout, validLoadout, wearList, wornNow } from './loadout.ts';
import type { SaveData } from './save.ts';
import { maxHp } from './rules.ts';
import { ULT2, ultCost, validUlts } from './perks.ts';
import type { Ults } from './perks.ts';
import { isSkill, SKILLS } from './skills.ts';
import type { SkillId } from './skills.ts';

/** 配點存檔：技能點、終極技能、存檔當時職業的職業樹，以及身上的裝備與快捷列 */
export interface Preset { name: string; skills: Partial<Record<SkillId, number>>; ults?: Ults; ults2?: Ults; /** 裝備；舊的配點沒有，套用時不換裝 */ gear?: Loadout; /** 快捷列每一格的物品 */ bar?: (string | null)[]; job?: SaveData['job']; branch?: SaveData['branch']; jtree?: JobTree; m?: Partial<Record<PowerId, { p: number; c: number; x?: number; f?: 1 | 2 }>> }
export const PRESETS = 3, PRESET_NAME = 8;
export const PRESET_NAMES = ['打首領', '採集', '備用'];
const clean = (x: string) => [...x.replace(/[<>&"'\p{C}]/gu, '').trim()].slice(0, PRESET_NAME).join('');
export const costOf = (p: Pick<Preset, 'skills' | 'ults' | 'ults2'>) => Object.values(p.skills).reduce((a, b) => a + b, 0) + ultCost(p.ults, p.ults2);
export function savePreset(s: SaveData, i: number, name?: string): string | null {
  if (!(i >= 0 && i < PRESETS)) return '沒有這一格';
  const list = (s.presets ??= Array(PRESETS).fill(null)), was = list[i];
  const m: Preset['m'] = {};
  for (const id of powersOf(s)) { const x = s.mastery?.[id]; if (x && x.p + x.c + (x.x ?? 0) + (x.f ? 1 : 0)) m[id] = { p: x.p, c: x.c, ...(x.x ? { x: x.x } : {}), ...(x.f ? { f: x.f } : {}) }; }
  list[i] = structuredClone({ name: clean(name ?? was?.name ?? '') || PRESET_NAMES[i], skills: s.skills, ...(s.ults && Object.keys(s.ults).length ? { ults: s.ults } : {}), ...(s.ults2 && Object.keys(s.ults2).length ? { ults2: s.ults2 } : {}), gear: wornNow(s), bar: Array.from({ length: HOTBAR }, (_, k) => s.inv[k]?.id ?? null), ...(s.job ? { job: s.job } : {}), ...(s.branch ? { branch: s.branch } : {}), ...(s.jtree ? { jtree: s.jtree } : {}), m });
  return null;
}
export function namePreset(s: SaveData, i: number, name: string): string | null {
  const p = s.presets?.[i], n = clean(name);
  if (!p) return '這一格還沒有存檔';
  if (!n) return '請輸入名稱';
  p.name = n; return null;
}
/** 目前的配點和這一格完全相同 */
export const isPreset = (s: SaveData, i: number) => { const p = s.presets?.[i]; if (!p) return false; const t = { presets: Array(PRESETS).fill(null) as (Preset | null)[] }; const now = { ...s, ...t }; savePreset(now, i, p.name); const mine = now.presets![i]!; if (!p.gear) delete mine.gear; if (!p.bar) delete mine.bar; return JSON.stringify(sorted(now.presets![i])) === JSON.stringify(sorted(p)); };
const sorted = (x: unknown): unknown => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(([, v]) => v !== 0).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, sorted(v)])) : x);
/** 套用；職業或進階不同時只換技能點。成功時 note 說明職業樹有沒有一起換 */
export function usePreset(s: SaveData, i: number): string | { note: string } {
  const p = s.presets?.[i];
  if (!p) return '這一格還沒有存檔';
  const have = s.player.level - 1 + s.books, need = costOf(p);
  if (need > have) return `技能點不足：這套需要 ${need} 點，目前共 ${have} 點`;
  s.skills = { ...p.skills }; if (p.ults) s.ults = { ...p.ults }; else delete s.ults; if (p.ults2) s.ults2 = { ...p.ults2 }; else delete s.ults2;
  let note = '';
  if (p.job && p.job === s.job && p.branch === s.branch) {
    const mastery = structuredClone(s.mastery ?? {});
    for (const id of powersOf(s)) { const m = mastery[id]; if (!m) continue; const q = p.m?.[id]; m.p = q?.p ?? 0; m.c = q?.c ?? 0; if (q?.x) m.x = q.x; else delete m.x; if (q?.f) m.f = q.f === 2 && !taught(s, id) ? 1 : q.f; else delete m.f; }
    const next = { job: s.job, branch: s.branch, mastery, jtree: p.jtree && structuredClone(p.jtree) };
    if (treeUsed(next) <= treePool(next)) { s.mastery = mastery; if (next.jtree) s.jtree = next.jtree; else delete s.jtree; } else note = '職業點數不足，職業樹沒有更換';
  } else if (p.job) note = '職業或進階不同，職業樹沒有更換';
  const lack = new Set<string>(); let full = false;
  if (p.gear) { const w = wearList(s, p.gear); w.lack.forEach((id) => lack.add(id)); full = w.full; }
  if (p.bar) setBar(s, p.bar).forEach((id) => lack.add(id));
  if (lack.size) note += `${note ? '；' : ''}找不到${[...lack].slice(0, 4).map((id) => item(id).name).join('、')}${lack.size > 4 ? `等 ${lack.size} 樣` : ''}`;
  if (full) note += `${note ? '；' : ''}背包已滿，有裝備沒能卸下`;
  s.player.hp = Math.min(s.player.hp, maxHp(s));
  return { note };
}
/** 把背包裡的東西換到記住的快捷列位置；回傳身上沒有的 */
function setBar(s: SaveData, bar: (string | null)[]): string[] {
  const lack: string[] = [];
  bar.forEach((id, i) => {
    if (!id || s.inv[i]?.id === id) return;
    const at = s.inv.findIndex((x, k) => x?.id === id && (k >= bar.length || k > i || bar[k] !== id));
    if (at < 0) { lack.push(id); return; }
    [s.inv[i], s.inv[at]] = [s.inv[at], s.inv[i]];
  });
  return lack;
}
const obj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
/** 配點內容只檢查格式；點數夠不夠在套用時判斷 */
/** 只檢查第二種變招是否存在；套用時才看有沒有學會 */
const MET = { xian: { n: 4 }, war: { n: 4 }, dead: { n: 4 }, ember: { n: 4 } };
export function validPresets(x: unknown): boolean {
  if (x === undefined) return true;
  return Array.isArray(x) && x.length === PRESETS && x.every((p) => {
    if (p === null) return true;
    if (!obj(p) || typeof p.name !== 'string' || !p.name || p.name !== clean(p.name) || !obj(p.skills)) return false;
    if (!Object.entries(p.skills).every(([k, n]) => isSkill(k) && Number.isInteger(n) && (n as number) >= 0 && (n as number) <= SKILLS[k].max) || !validUlts(p.ults, p.skills) || !validUlts(p.ults2, p.skills, ULT2.need)) return false;
    if ((p.gear !== undefined && !validLoadout(p.gear)) || (p.bar !== undefined && !(Array.isArray(p.bar) && p.bar.length === HOTBAR && p.bar.every((x) => x === null || isItem(x))))) return false;
    if ((p.job !== undefined && !isJob(p.job)) || (p.branch !== undefined && (!isBranch(p.branch) || BRANCHES[p.branch].job !== p.job)) || (p.m !== undefined && !obj(p.m))) return false;
    const mastery = Object.fromEntries(Object.entries(p.m ?? {}).map(([k, m]) => [k, obj(m) ? { ...m, n: 120 } : m]));
    return validMastery(mastery) && validTree({ job: p.job, branch: p.branch, jtree: p.jtree, mastery, elder: MET } as never);
  });
}

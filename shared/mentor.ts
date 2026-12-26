import { ELDERS } from './elders.ts';
import { GEM_KINDS } from './gem.ts';
import type { ItemId } from './items.ts';
import type { PowerId } from './job.ts';
import { powersOf } from './jobtree.ts';
import { gainMastery, gainOf, masteryOf, rankOf, STEPS } from './mastery.ts';
import type { Gain } from './mastery.ts';
import { questDay } from './quests.ts';
import { REALM_IDS, REALMS } from './realm.ts';
import type { RealmGrade, RealmId } from './realm.ts';
import type { SaveData } from './save.ts';

/** 前輩的指點：已有這份傳承時再完成隱藏任務，或替來訪的前輩辦完事，都能選一個技能增加熟練度 */
export interface MentorLog {
  /** 各前輩指點過幾次 */ n?: Partial<Record<RealmId, number>>;
  /** 上次指點的日子；每位前輩每天一次 */ day?: Partial<Record<RealmId, number>>;
  /** 還沒選技能的指點：前輩與熟練度。選了才移除，關掉畫面或重新整理都不會遺失 */ owe?: [RealmId, number][];
}
/** 隱藏任務依傳送門等級給的熟練度；D、C 級沒有隱藏任務 */
export const TEACH: Record<RealmGrade, number> = { D: 0, C: 0, B: 12, A: 20, S: 30 };
/** 前輩來訪的四件事 */
export const VISIT = [10, 15, 20, 30];
/** 前輩的技能都滿級後，改教目前職業時的比例 */
export const OTHER = 2 / 3;
/** 指點累計次數的一次性獎勵；第 15 次為稱號與披風 */
export const MARKS = [3, 7, 15];
export const mentorN = (s: SaveData, w: RealmId) => s.mentor?.n?.[w] ?? 0;
export const owed = (s: SaveData) => s.mentor?.owe ?? [];
const full = (s: SaveData, id: PowerId) => masteryOf(s, id).n >= STEPS.at(-1)!;

export interface Lesson { /** 能選的技能；空的表示都已滿級 */ list: PowerId[]; n: number; /** 改教目前職業的技能 */ other?: true }
export function lessonOf(s: SaveData, w: RealmId, n: number): Lesson {
  const own = ELDERS[w].teach.filter((id) => !full(s, id)); if (own.length) return { list: own, n };
  return { list: powersOf(s).filter((id) => !full(s, id)), n: Math.round(n * OTHER), other: true };
}
/** 選了之後會變成多少 */
export function peek(s: SaveData, id: PowerId, n: number) {
  const m = masteryOf(s, id), add = gainOf(s, id, n), lv = rankOf(m), to = rankOf({ ...m, n: m.n + add });
  return { from: m.n, to: m.n + add, lv, next: to, up: to - lv };
}
/** 全部技能都滿級時的替代獎勵 */
const spare = (r: () => number): [ItemId, number][] => [[`${GEM_KINDS[Math.floor(r() * GEM_KINDS.length)]}2` as ItemId, 2], ['rift_shard', 5]];
/** 記下一次指點；沒有技能可教時直接回傳替代獎勵 */
export function oweLesson(s: SaveData, w: RealmId, n: number, r: () => number = Math.random): [ItemId, number][] {
  if (!lessonOf(s, w, n).list.length) return spare(r);
  ((s.mentor ??= {}).owe ??= []).push([w, n]); return [];
}
/** 選好技能，at 為第幾筆；回傳錯誤或結果。等待期間技能都練滿了就換成替代獎勵 */
export function learnLesson(s: SaveData, id: PowerId | null, r: () => number = Math.random, at = 0): { err?: string; gain?: Gain; items?: [ItemId, number][] } {
  const m = s.mentor, o = m?.owe?.[at]; if (!m || !o) return { err: '沒有等待中的指點' };
  const l = lessonOf(s, ...o); if (l.list.length && !(id && l.list.includes(id))) return { err: '不能選這個技能' };
  m.owe!.splice(at, 1); if (!m.owe!.length) delete m.owe;
  return l.list.length ? { gain: gainMastery(s, id!, l.n) } : { items: spare(r) };
}

export interface Taught { w: RealmId; /** 這次的熟練度；0 表示今天已經指點過 */ n: number; /** 累計第幾次 */ count: number; /** 達成的次數獎勵 */ mark?: number; /** 有技能可選 */ pick?: true; items: [ItemId, number][] }
/** 已有傳承時再完成隱藏任務：技能書與金幣每次都給，指點每位前輩每天一次 */
export function teach(s: SaveData, w: RealmId, g: RealmGrade, r: () => number = Math.random): Taught {
  const m = (s.mentor ??= {}), today = questDay(s.time), items: [ItemId, number][] = [['skill_book', 2], ['token', 40 + s.player.level * 2]];
  if (m.day?.[w] === today || !TEACH[g]) return { w, n: 0, count: mentorN(s, w), items };
  (m.day ??= {})[w] = today; const count = ((m.n ??= {})[w] = mentorN(s, w) + 1), more = oweLesson(s, w, TEACH[g], r); items.push(...more);
  if (count === MARKS[0]) items.push([`${GEM_KINDS[Math.floor(r() * GEM_KINDS.length)]}3` as ItemId, 1]);
  if (count === MARKS[1]) items.push(['gene3', 1]);
  return { w, n: TEACH[g], count, items, ...(more.length ? {} : { pick: true }), ...(MARKS.includes(count) ? { mark: count } : {}) };
}

// ---------- 第 15 次：稱號與披風 ----------
/** 披風編號接在公會披風之後（merit.ts 的 CAPES） */
export const mentorCape = (w: RealmId) => 3 + REALM_IDS.indexOf(w);
export const capeWon = (s: SaveData, w: RealmId) => mentorN(s, w) >= MARKS[2];
/** 傳承外觀會蓋住披風，穿披風時先脫下 */
export function wearMentorCape(s: SaveData, w: RealmId): boolean {
  if (!capeWon(s, w)) return false;
  const l = (s.look ??= { dye: {} }), k = mentorCape(w); if (l.cape === k && !l.robe) delete l.cape; else { l.cape = k; delete l.robe; } return true;
}
export function validMentor(s: Pick<SaveData, 'mentor' | 'look'>): boolean {
  const m = s.mentor, int = (n: unknown, hi: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= hi, has = (w: unknown) => typeof w === 'string' && Object.hasOwn(REALMS, w);
  const map = (o: unknown) => o === undefined || (typeof o === 'object' && o !== null && !Array.isArray(o) && Object.entries(o).every(([w, n]) => has(w) && int(n, 1e7)));
  const k = s.look?.cape; if (k !== undefined && k >= 3 && k < 3 + REALM_IDS.length && !((m?.n?.[REALM_IDS[k - 3]] ?? 0) >= MARKS[2])) return false;
  return m === undefined || (typeof m === 'object' && m !== null && !Array.isArray(m) && map(m.n) && map(m.day) && (m.owe === undefined || (Array.isArray(m.owe) && m.owe.length > 0 && m.owe.length <= 1000 && m.owe.every((o) => Array.isArray(o) && o.length === 2 && has(o[0]) && int(o[1], 30) && o[1] > 0))));
}

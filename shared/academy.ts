import { ARM_IDS, ARM_KINDS, ARM_STEPS, armHit, armHits, armLv } from './armsman.ts';
import type { ArmKind } from './armsman.ts';
import { bondBonus, closeTo } from './bond.ts';
import { CLV, crewLv, crewNeed, trainCrew } from './crewlv.ts';
import type { Worker } from './crew.ts';
import { townTier } from './growth.ts';
import { JOBS4, jobLock, POWERS } from './job.ts';
import type { JobId, PowerId } from './job.ts';
import { powersOf } from './jobtree.ts';
import { gainMastery, gainOf, masteryOf, STEPS } from './mastery.ts';
import type { Gain } from './mastery.ts';
import type { SaveData } from './save.ts';
import { pay } from './stock.ts';
import { given, isTome, TOMES, tomeSum } from './tomes.ts';
import type { TomeId } from './tomes.ts';
import { priceOf, usedToday, useToday } from './village.ts';

/** 書院：每日課程、進修、考場與藏書閣。職業熟練度一律經由 mastery.ts 的 gainMastery 增加 */
export const ACAD = { points: 3, city: 1, drill: 6, drillFee: 30, armShare: 0.1, armFee: 30, crewShare: 0.15, crewFee: 25, topic: 25, topicFee: 60, topicDays: 1, audit: 20, auditFee: 80, auditDays: 2, book: 10, books: 3 };
const SHUT = '還沒開張', POOR = '金幣不足', NOPOINT = '今天的學習點用完了', DONE = '已精通';
export const feeOf = (s: SaveData, n: number) => Math.max(1, Math.round(priceOf(s, n, 'scholar') * (closeTo(s, 'scholar') ? 0.85 : 1) * (1 - tomeSum(s, 'fee') / 100)));
export const pointMax = (s: SaveData) => ACAD.points + (townTier(s) > 1 ? ACAD.city : 0) + tomeSum(s, 'point') + (closeTo(s, 'scholar', 5) ? 1 : 0);
export const pointLeft = (s: SaveData) => Math.max(0, pointMax(s) - usedToday(s, 'study'));
export const mastered = (s: SaveData, id: PowerId) => masteryOf(s, id).n >= STEPS.at(-1)!;
export const armFull = (s: SaveData, k: ArmKind) => armHits(s, k) >= ARM_STEPS.at(-1)!;
/** 武器目前這一級總共要多少熟練 */
const armSpan = (s: SaveData, k: ArmKind) => { const lv = armLv(s, k); return ARM_STEPS[lv] === undefined ? 0 : ARM_STEPS[lv] - (ARM_STEPS[lv - 1] ?? 0); };
export const armGain = (s: SaveData, k: ArmKind, share = ACAD.armShare, more = tomeSum(s, 'arms')) => Math.min(ARM_STEPS.at(-1)! - armHits(s, k), Math.max(1, Math.round(armSpan(s, k) * share * (1 + more / 100 + bondBonus(s, 'study')))));
export const crewGain = (s: SaveData, w: Worker) => { const lv = crewLv(w); return lv >= CLV.max ? 0 : Math.min(crewNeed(CLV.max) - (w.xp ?? 0), Math.max(10, Math.round((crewNeed(lv + 1) - crewNeed(lv)) * ACAD.crewShare * (1 + tomeSum(s, 'crew') / 100)))); };
/** 目前開放給這份存檔的職業 */
export const openJobs = (s: SaveData): JobId[] => (Object.keys(JOBS4) as JobId[]).filter((j) => j !== s.job && !jobLock(s, j));

export interface Learnt { err?: string; gain?: Gain; /** 武器熟練或夥伴經驗 */ add?: number; /** 升到的等級 */ lv?: number }
const enter = (s: SaveData, fee: number): string | null => {
  if (townTier(s) < 1) return SHUT; if (pointLeft(s) < 1) return NOPOINT;
  if (!pay(s, { token: feeOf(s, fee) })) return POOR; useToday(s, 'study'); return null;
};
export function drill(s: SaveData, id: string): Learnt {
  if (!powersOf(s).includes(id as PowerId)) return { err: '不是目前職業的技能' }; if (mastered(s, id as PowerId)) return { err: DONE };
  const err = enter(s, ACAD.drillFee); return err ? { err } : { gain: gainMastery(s, id as PowerId, ACAD.drill) };
}
export function armClass(s: SaveData, k: string): Learnt {
  if (!Object.hasOwn(ARM_KINDS, k)) return { err: '沒有這種武器' }; const a = k as ArmKind; if (armFull(s, a)) return { err: DONE };
  const err = enter(s, ACAD.armFee); if (err) return { err }; const add = armGain(s, a); return { add, lv: armHit(s, a, add) };
}
export function crewClass(s: SaveData, id: number): Learnt {
  const w = s.crew.find((x) => x.id === id); if (!w) return { err: '找不到這位同伴' }; if (!crewGain(s, w)) return { err: DONE };
  const err = enter(s, ACAD.crewFee); if (err) return { err }; const add = crewGain(s, w); return { add, lv: trainCrew(w, add) };
}

// ---------- 進修 ----------
export const termOf = (s: SaveData, k: 'topic' | 'audit') => Math.round(1440 * (k === 'topic' ? ACAD.topicDays : ACAD.auditDays) * (1 - tomeSum(s, 'term') / 100));
export const courseGain = (k: 'topic' | 'audit') => ACAD[k];
export const courseReady = (s: SaveData) => !!s.acad?.on && s.time >= s.acad.on.until;
export function takeCourse(s: SaveData, k: string, id: string): string | null {
  if (townTier(s) < 1) return SHUT; if (k !== 'topic' && k !== 'audit') return '沒有這門課';
  if (s.acad?.on) return '一次只能修一門課'; const p = id as PowerId;
  if (k === 'topic' ? !powersOf(s).includes(p) : !openJobs(s).some((j) => JOBS4[j].powers.includes(p))) return k === 'topic' ? '不是目前職業的技能' : '這個職業還沒有解鎖';
  if (mastered(s, p)) return DONE; if (!pay(s, { token: feeOf(s, k === 'topic' ? ACAD.topicFee : ACAD.auditFee) })) return POOR;
  (s.acad ??= { give: [] }).on = { k, id: p, from: s.time, until: s.time + termOf(s, k) }; return null;
}
export function claimCourse(s: SaveData): Learnt & { id?: PowerId } {
  const c = s.acad?.on; if (!c) return { err: '沒有進修中的課程' }; if (!courseReady(s)) return { err: '課程還沒有完成' };
  delete s.acad!.on; return { id: c.id, gain: gainMastery(s, c.id, courseGain(c.k)) };
}
export const bookMax = (s: SaveData) => ACAD.books + tomeSum(s, 'book');
export function readBook(s: SaveData, id: string): Learnt {
  if (townTier(s) < 1) return { err: SHUT }; if (!powersOf(s).includes(id as PowerId)) return { err: '不是目前職業的技能' }; if (mastered(s, id as PowerId)) return { err: DONE };
  if (usedToday(s, 'read') >= bookMax(s)) return { err: '今天讀得夠多了' }; if (!pay(s, { skill_book: 1 })) return { err: '沒有技能書' };
  useToday(s, 'read'); return { gain: gainMastery(s, id as PowerId, ACAD.book) };
}

// ---------- 藏書閣 ----------
export function donateTome(s: SaveData, id: string): string | null {
  if (townTier(s) < 1) return SHUT; if (!isTome(id)) return '這不是古籍'; if (given(s).includes(id)) return '書院已經收藏這本書';
  if (!pay(s, { [id]: 1 })) return `沒有${TOMES[id as TomeId].name}`;
  const a = (s.acad ??= { give: [] }); a.give.push(id); if (a.miss) delete a.miss[id]; return null;
}

// ---------- 考場 ----------
export type Pick = { k: 'power'; id: PowerId } | { k: 'arm'; id: ArmKind };
export type Grade = 'S' | 'A' | 'B' | 'C';
export const EXAM = { sec: 60, ready: 3, /** 指定技能在考場裡的冷卻上限（秒） */ cool: 4, /** 輔助技能的有效距離 */ aura: 5, /** 武器要命中幾次才算擊中一個目標；槍械出手快，要更多次 */ hits: 3, shots: 7, prize: { S: 20, A: 15, B: 10, C: 5 } as Record<Grade, number> };
const MARK = { power: { S: 11, A: 8, B: 5, C: 1 }, arm: { S: 15, A: 11, B: 6, C: 1 } };
export const hitsOf = (p: Pick) => (p.id === 'gun' ? EXAM.shots : EXAM.hits);
export const markOf = (k: Pick['k']): Record<Grade, number> => MARK[k];
export const gradeOf = (k: Pick['k'], n: number): Grade | null => (['S', 'A', 'B', 'C'] as const).find((g) => n >= MARK[k][g]) ?? null;
/** 不造成傷害的技能：在目標旁施放就算命中 */
export const supports = (id: PowerId) => POWERS[id].gain !== '傷害';
export const examSec = (s: SaveData) => EXAM.sec + tomeSum(s, 'exam');
/** 沒有職業，或目前職業的技能都已精通時，改考武器 */
export const examPicks = (s: SaveData): Pick[] => { const p = powersOf(s).filter((id) => !mastered(s, id)); return p.length ? p.map((id) => ({ k: 'power', id })) : ARM_IDS.filter((k) => !armFull(s, k)).map((id) => ({ k: 'arm', id })); };
export const parsePick = (s: SaveData, v: string): Pick | undefined => examPicks(s).find((p) => `${p.k}:${p.id}` === v);
export function examLock(s: SaveData): string | null { return townTier(s) < 1 ? SHUT : usedToday(s, 'exam') ? '今天已經考過了，明天再來' : null; }
/** 開考就算用掉今天的次數，中途離開不能重來 */
export function beginExam(s: SaveData, p: Pick): string | null { const why = examLock(s) ?? (examPicks(s).some((x) => x.k === p.k && x.id === p.id) ? null : '不能考這一項'); if (!why) useToday(s, 'exam'); return why; }
export function endExam(s: SaveData, p: Pick, n: number): Learnt & { grade: Grade | null; /** 首次 S 級，另給技能書 */ first?: boolean } {
  const grade = gradeOf(p.k, n); if (!grade) return { grade };
  const first = grade === 'S' && !s.acad?.ace; if (first) (s.acad ??= { give: [] }).ace = true;
  if (p.k === 'power') return { grade, first, gain: gainMastery(s, p.id, EXAM.prize[grade]) };
  const add = armGain(s, p.id, EXAM.prize[grade] / 100, 0); return { grade, first, add, lv: armHit(s, p.id, add) };
}
export { gainOf };

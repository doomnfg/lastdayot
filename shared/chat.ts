import { beastOf, isBeast, PACT } from './beast.ts';
import { bedOf } from './beds.ts';
import { crewName } from './crew.ts';
import type { Worker } from './crew.ts';
import { crewLv, perkLeft } from './crewlv.ts';
import { MOOD, moodCap, moodOf, friend, taleProg, taleReady } from './mood.ts';
import { dayOf, isNight } from './rules.ts';
import type { SaveData } from './save.ts';
import { injured } from './trips.ts';
import { VOICES } from './voice.ts';
import type { Ctx, Reply, Topic } from './voice.ts';
import { weatherIn } from './weather.ts';

/** 剛發生的事，同伴會提起；保留一天 */
export type BuzzKind = 'horde' | 'boss' | 'bed';
export interface Buzz { at: number; /** 換床的人 */ id?: number; /** 首領的名字 */ name?: string }
export const FRESH = 1440;
export const tell = (s: SaveData, k: BuzzKind, o: Omit<Buzz, 'at'> = {}) => { (s.buzz ??= {})[k] = { at: Math.round(s.time), ...o }; };
const fresh = (s: SaveData, k: BuzzKind) => { const b = s.buzz?.[k]; return b && s.time - b.at < FRESH && s.time >= b.at ? b : null; };

/** 聊天紀錄：上次影響心情的日子，以及最近說過的台詞 */
export interface Talk { day?: number; seen?: string[] }
/** 每人每天第一次聊天會改變心情；記住最近說過的 KEEP 句 */
export const CHAT = { keep: 8 };
export const voiceOf = (who: number) => VOICES[beastOf(who) ? 12 + beastOf(who)!.i : who];
const see = (w: Worker, id: string) => { const t = (w.talk ??= {}); t.seen = [...(t.seen ?? []).filter((x) => x !== id), id].slice(-CHAT.keep); };

/** 目前適用的情境，越前面越優先：每一組都說過了才輪到下一組 */
export function contexts(s: SaveData, w: Worker): (Ctx | 'pact')[][] {
  const n = moodOf(w), now: (Ctx | 'pact')[] = [], news: Ctx[] = [], sky = weatherIn('home', s.time), h = Math.floor(s.time / 60) % 24;
  if (injured(s, w)) now.push('hurt'); if (w.food <= 0) now.push('hungry');
  if (fresh(s, 'bed')?.id === w.id && bedOf(s, w) === 'own') news.push('bed');
  if (fresh(s, 'horde')) news.push('horde'); if (fresh(s, 'boss')) news.push('boss'); if (mateOf(s, w)) news.push('mate');
  const day: (Ctx | 'pact')[] = [w.job];
  if (w.pact) day.push('pact'); else { day.push('hi'); if (friend(w)) day.push('pal'); if (n >= MOOD.good) day.push('glad'); }
  if (n < MOOD.low) day.push('sad'); if (sky === 'rain') day.push('rain'); if (sky === 'snow' || sky === 'freeze') day.push('cold');
  if (isNight(s.time)) day.push('night'); else if (h >= 5 && h < 9) day.push('dawn');
  return [now, news, day].filter((l) => l.length);
}
/** 正在休養的其他同伴 */
const mateOf = (s: SaveData, w: Worker) => s.crew.find((x) => x !== w && injured(s, x));
const fill = (s: SaveData, w: Worker, text: string) => text.replaceAll('{b}', fresh(s, 'boss')?.name ?? '那個首領').replaceAll('{m}', () => { const m = mateOf(s, w); return m ? crewName(m.who) : '受傷的同伴'; });
/** 指定情境的一句話 */
export function lineAt(s: SaveData, w: Worker, c: Ctx | 'pact', roll = Math.random): string {
  const l = voiceOf(w.who).l[c]!, ids = l.map((_, i) => `${c}${i}`), left = ids.filter((x) => !w.talk?.seen?.includes(x)), id = (left.length ? left : ids)[Math.floor(roll() * (left.length || ids.length))];
  see(w, id); return fill(s, w, l[Number(id.slice(c.length))]);
}
/** 主動開口的一句：先說最要緊的，最近說過的不重複 */
export function speak(s: SaveData, w: Worker, roll = Math.random): string {
  const v = voiceOf(w.who).l, groups = contexts(s, w), seen = w.talk?.seen ?? [], open = (g: (Ctx | 'pact')[]) => g.filter((c) => v[c]!.some((_, i) => !seen.includes(`${c}${i}`)));
  for (const g of groups) { const l = open(g); if (l.length) return lineAt(s, w, l[Math.floor(roll() * l.length)], roll); }
  // 全部都說過：挑最久以前說的那一句
  const all = groups.flat().flatMap((c) => v[c]!.map((_, i) => `${c}${i}`)), id = seen.find((x) => all.includes(x)) ?? all[0], c = id.replace(/\d+$/, '') as Ctx;
  see(w, id); return fill(s, w, v[c][Number(id.slice(c.length))]);
}

/** 等著你處理的事與對應的小分頁 */
export type Matter = { k: 'tale' | 'end' | 'perk' | 'bring' | 'hurt' | 'pact'; tab: 'job' | 'grow' | 'mood'; text: string };
export function matters(s: SaveData, w: Worker): Matter[] {
  const out: Matter[] = [], p = taleProg(s, w); if (w.trip) return out;
  if (w.bring?.length) out.push({ k: 'bring', tab: 'job', text: '收下帶回的物資' });
  if (taleReady(w) && w.seek === undefined) out.push({ k: 'tale', tab: 'mood', text: '聽對方說心事' });
  if (p && p.n >= p.max) out.push({ k: 'end', tab: 'mood', text: '完成心事任務' });
  if (perkLeft(w) > 0) out.push({ k: 'perk', tab: 'grow', text: `選擇專精（等級 ${crewLv(w)}）` });
  if (injured(s, w)) out.push({ k: 'hurt', tab: 'job', text: '用急救包治療' });
  return out;
}

/** 挑一個話題：最近聊過的排後面 */
export function topicOf(w: Worker, roll = Math.random): number {
  const l = voiceOf(w.who).talk, seen = w.talk?.seen ?? [], left = l.map((_, i) => i).filter((i) => !seen.includes(`talk${i}`));
  const i = left.length ? left[Math.floor(roll() * left.length)] : l.map((_, k) => k).sort((a, b) => seen.indexOf(`talk${a}`) - seen.indexOf(`talk${b}`))[0];
  see(w, `talk${i}`); return i;
}
export const topicAt = (w: Worker, i: number): Topic | undefined => voiceOf(w.who).talk[i];
export const chatted = (s: SaveData, w: Worker) => w.talk?.day === dayOf(s.time);
/** 回應話題；每人每天第一次會改變心情，之後只聊天。受契約約束時心情有上限 */
export function reply(s: SaveData, w: Worker, topic: number, i: number): { text: string; add: number; why: string } | string {
  const r: Reply | undefined = topicAt(w, topic)?.r[i];
  if (w.trip) return '出門中，回來再聊'; if (!r) return '沒有這個回應';
  if (chatted(s, w)) return { text: r[1], add: 0, why: '今天聊過了，心情明天才會再變動' };
  const was = moodOf(w), now = Math.max(0, Math.min(Math.max(was, moodCap(w)), was + r[2])); w.mood = now; (w.talk ??= {}).day = dayOf(s.time);
  return { text: r[1], add: now - was, why: now === was && r[2] > 0 ? w.pact && isBeast(w) ? `契約還在，心情最高 ${PACT.mood}` : '心情已經滿了' : r[3] };
}

const num = (x: unknown, hi: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= hi;
export const validTalk = (x: unknown) => { if (x === undefined) return true; const t = x as Talk; return typeof t === 'object' && t !== null && (t.day === undefined || num(t.day, 1e7)) && (t.seen === undefined || (Array.isArray(t.seen) && t.seen.length <= CHAT.keep && t.seen.every((v) => typeof v === 'string' && v.length < 12))); };
export const validBuzz = (x: unknown) => x === undefined || (typeof x === 'object' && x !== null && !Array.isArray(x) && Object.entries(x).every(([k, b]) => ['horde', 'boss', 'bed'].includes(k) && !!b && num((b as Buzz).at, 1e9) && ((b as Buzz).id === undefined || num((b as Buzz).id, 1e9)) && ((b as Buzz).name === undefined || (typeof (b as Buzz).name === 'string' && (b as Buzz).name!.length < 40))));

// ---------- 全員工作 ----------
/** 全員改當守衛，並記住原本的工作；外出與受傷的人也會先改好 */
export function allGuard(s: SaveData): number { let n = 0; for (const w of s.crew) if (w.job !== 'guard') { w.was = w.job; w.job = 'guard'; n++; } return n; }
export function allBack(s: SaveData): number { let n = 0; for (const w of s.crew) if (w.was) { w.job = w.was; delete w.was; n++; } return n; }

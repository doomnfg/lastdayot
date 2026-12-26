import { GATE, jobOf, RANKS } from './adventure.ts';
import type { Adv } from './adventure.ts';
import { crewNeed } from './crewlv.ts';
import type { PerkId } from './crewlv.ts';
import type { Worker } from './crew.ts';
import { newStack } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { EQUIP_ORDER, RIGHT } from './items.ts';
import type { ItemId } from './items.ts';
import { questDay } from './quests.ts';
import { sagaPerk } from './saga.ts';
import type { SaveData } from './save.ts';
import { pay, stock } from './stock.ts';
import { rng } from './worldgen.ts';

/** 公會裡的其他冒險者隊伍：每天會接走告示板上的委託、每週比排名，也可以雇來同行 */
export interface Team { name: string; lead: string; icon: string; color: string; who: number; text: string; /** 每週積分的快慢 */ pace: number; perk: PerkId[]; /** 依證件等級換的武器 */ arms: [ItemId, ItemId, ItemId, ItemId]; lines: string[] }
export const TEAMS: Team[] = [
  { name: '灰狼隊', lead: '布蘭', icon: '🐺', color: '#a9b4c0', who: 0, text: '貼身近戰，血厚耐打', pace: 1.2, perk: ['iron', 'hunter'], arms: ['machete', 'iron_sword', 'cutlass', 'meteor_sword'], lines: ['「這週的第一，灰狼隊收下了。」', '「你也不賴，要不要比誰先交件？」'] },
  { name: '提燈人', lead: '伊芙', icon: '🏮', color: '#ffd27a', who: 1, text: '弓箭支援，會替你包紮', pace: 0.7, perk: ['medic', 'sharp'], arms: ['bow', 'bow', 'bow', 'bow'], lines: ['「活著回來，比交件重要。」', '「我們只接找人的委託。」'] },
  { name: '鐵砧兄弟', lead: '葛羅', icon: '🔨', color: '#e09a5a', who: 6, text: '重鎚專打大型敵人', pace: 0.95, perk: ['iron', 'hunter'], arms: ['nail_bat', 'mallet', 'mallet', 'mallet'], lines: ['「大的留給我們，小的你隨意。」', '「馬卡斯說這把鎚子不會斷。我試試。」'] },
  { name: '夜鴉', lead: '蕾', icon: '🐦‍⬛', color: '#b79af0', who: 9, text: '遠距離射擊，出手很快', pace: 0.5, perk: ['sharp', 'hunter'], arms: ['bow', 'pistol', 'rifle', 'rifle'], lines: ['「……你沒看到我們。」', '「錢先付，話少說。」'] },
];
/** 每天 12:00 與 18:00 各有一件委託被其他隊伍接走，告示板至少留 LEAVE 件 */
export const SNATCH_AT = [6, 12], LEAVE = 3;
export function snatch(s: SaveData): { id: string; team: number }[] {
  const a = s.adv, day = questDay(s.time), h = (((s.time - 360) % 1440) + 1440) % 1440 / 60, want = SNATCH_AT.filter((n) => h >= n).length, out: { id: string; team: number }[] = [];
  if (a.day !== day) return out;
  const took = (a.taken ??= []);
  while (took.length < want) {
    const R = rng(day * 4219 + took.length * 77 + 5), team = Math.floor(R() * TEAMS.length);
    if (a.board.length <= LEAVE) { took.push({ id: '', team }); continue; }
    const x = { id: a.board.splice(Math.floor(R() * a.board.length), 1)[0], team }; took.push(x); out.push(x);
  }
  return out;
}

// ---------- 每週排名 ----------
export const WEEK = 7, PLACE = [40, 25, 15, 8, 4];
export const jobPts = (rank: number) => (rank + 1) * 10;
/** 某隊在這一週前 days 天累積的積分；只看週次，重新載入結果相同 */
export function teamPts(i: number, week: number, rank: number, days: number): number {
  let n = 0; for (let d = 0; d < Math.min(WEEK, days); d++) n += Math.round(rng(week * 911 + i * 57 + d * 13 + 1)() * jobPts(rank) * TEAMS[i].pace);
  return n;
}
export interface Seat { name: string; icon: string; pts: number; me?: true }
export function standings(s: SaveData): Seat[] {
  const w = s.adv.week, days = questDay(s.time) % WEEK;
  return [...TEAMS.map((t, i): Seat => ({ name: t.name, icon: t.icon, pts: w ? teamPts(i, w.n, w.r, days) : 0 })), { name: '你', icon: '🪪', pts: w?.pts ?? 0, me: true as const }].sort((a, b) => b.pts - a.pts || (a.me ? -1 : 1));
}
export const daysLeft = (s: SaveData) => WEEK - questDay(s.time) % WEEK;
/** 換週時結算上一週；完成過委託才有功勳 */
export function rollWeek(a: Adv, day: number) {
  const n = Math.floor(day / WEEK), w = a.week; if (w?.n === n) return;
  if (w && w.pts > 0) { const place = 1 + TEAMS.filter((_, i) => teamPts(i, w.n, w.r, WEEK) > w.pts).length, merit = PLACE[place - 1]; a.merit = (a.merit ?? 0) + merit; a.last = { place, merit }; } else delete a.last;
  a.week = { n, r: a.rank, pts: 0 };
}

// ---------- 雇用 ----------
export const HIRE_MIN = 1440;
export const hireCost = (s: SaveData) => Math.round((12 + 10 * s.adv.rank) * (sagaPerk(s, 'mates') ? 0.5 : 1));
export const hired = (s: SaveData): Team | null => { const h = s.adv?.hire; return h && s.time < h.until ? TEAMS[h.team] : null; };
export function hire(s: SaveData, i: number): string | null {
  if (!TEAMS[i]) return '沒有這支隊伍';
  if (hired(s)) return `${hired(s)!.lead}正在和你同行`;
  if (stock(s, 'token') < hireCost(s)) return '金幣不足';
  pay(s, { token: hireCost(s) }); s.adv.hire = { team: i, until: Math.round(s.time) + HIRE_MIN }; return null;
}
/** 同行的冒險者：用和倖存者相同的戰鬥規則，裝備與等級跟著你的證件成長；id 為負數，不會存進避難所 */
export function mercOf(s: SaveData): Worker | null {
  const t = hired(s); if (!t) return null;
  const r = s.adv.rank, k = Math.min(3, Math.floor((r + 1) / 2)), gear: Slot[] = EQUIP_ORDER.map(() => null), lv = Math.min(10, 2 + r + Math.floor(s.player.level / 12));
  gear[RIGHT] = { ...newStack(t.arms[k]), u: Math.min(3, Math.floor(r / 2)) }; gear[0] = newStack(k > 1 ? 'helmet' : 'leather_cap'); gear[1] = newStack(k > 1 ? 'plate_vest' : 'leather_vest');
  return { id: -1 - TEAMS.indexOf(t), who: t.who, job: 'guard', sp: 'guard', food: 100, last: s.time, out: true, xp: crewNeed(lv), perk: [...t.perk], gear };
}
export const teamRank = (s: SaveData) => RANKS[Math.max(s.adv.rank, GATE.findLastIndex((g) => g.lv <= s.player.level) - 1)];
export const tookName = (id: string) => jobOf(id).name;

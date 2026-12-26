import type { SaveData } from './save.ts';
import { ZONES } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 獨特技能：不能用技能點學，要接下試煉並達成目標才能領悟；一次只能進行一個，領悟後永久生效 */
export type UniqueId = 'phoenix' | 'frenzy' | 'mirage' | 'giant' | 'laststand' | 'gale' | 'greedeye' | 'salvager';
interface Goal { text: string; n: number; val: (s: SaveData) => number }
export interface UniqueDef { name: string; icon: string; lv: number; text: string; goals: Goal[] }
export interface UniqueState { got: UniqueId[]; /** 進行中的試煉與接下時的計數 */ on?: { id: UniqueId; from: number[] }; /** 不死鳥上次發動的遊戲日 */ rose?: number }

export const U = { rise: 0.4, frenzy: 0.25, frenzySec: 8, mirageR: 4, mirageSec: 1.5, giant: 0.2, below: 0.3, guard: 0.35, gale: 0.2, galeSec: 4, eye: 0.15, eyeN: 3, salvage: 0.1 };
const pct = (n: number) => `${Math.round(n * 100)}%`;
const kills = (...t: EnemyType[]) => (s: SaveData) => t.reduce((a, k) => a + (s.codex.kills[k] ?? 0), 0);
const trips = (s: SaveData) => Object.entries(s.stats.visited).reduce((a, [z, n]) => a + (z !== 'home' && z !== 'village' && Object.hasOwn(ZONES, z) ? n : 0), 0);
export const UNIQUES: Record<UniqueId, UniqueDef> = {
  gale: { name: '疾風步', icon: '🌪️', lv: 5, text: `擊倒敵人後 ${U.galeSec} 秒內移動速度 +${pct(U.gale)}`, goals: [{ text: '擊倒奔跑者', n: 15, val: kills('runner') }, { text: '前往野外地區', n: 6, val: trips }] },
  greedeye: { name: '貪婪之眼', icon: '👁️', lv: 5, text: `開新箱子時 ${pct(U.eye)} 機率找到 ${U.eyeN} 枚金幣`, goals: [{ text: '閱讀技能書', n: 2, val: (s) => s.books }, { text: '前往野外地區', n: 10, val: trips }] },
  salvager: { name: '點石成金', icon: '⚙️', lv: 6, text: `採完樹木或礦石時 ${pct(U.salvage)} 機率得到 1 個機械零件`, goals: [{ text: '釣到魚', n: 12, val: (s) => s.stats.crafted.raw_fish ?? 0 }, { text: '完成公會委託', n: 3, val: (s) => s.quests.total }] },
  frenzy: { name: '嗜血狂戰', icon: '🩸', lv: 8, text: `擊倒敵人後 ${U.frenzySec} 秒內傷害 +${pct(U.frenzy)}`, goals: [{ text: '擊倒感染者', n: 80, val: (s) => s.stats.kills }] },
  mirage: { name: '殘影', icon: '👥', lv: 8, text: `翻滾時機剛好躲過攻擊，會讓 ${U.mirageR} 公尺內的敵人暈眩 ${U.mirageSec} 秒`, goals: [{ text: '潛行背刺', n: 15, val: (s) => s.codex.tally.backstab ?? 0 }] },
  laststand: { name: '背水一戰', icon: '🛡️', lv: 10, text: `生命低於 ${pct(U.below)} 時，受到的傷害 -${pct(U.guard)}`, goals: [{ text: '完成公會委託', n: 5, val: (s) => s.quests.total }, { text: '擊倒感染者', n: 60, val: (s) => s.stats.kills }] },
  giant: { name: '獵巨者', icon: '🏔️', lv: 10, text: `對大型敵人與首領的傷害 +${pct(U.giant)}`, goals: [{ text: '擊倒巨屍或破牆者', n: 8, val: kills('brute', 'breaker') }] },
  phoenix: { name: '不死鳥之心', icon: '🔥', lv: 12, text: `每個遊戲日一次，受到致命傷時以 ${pct(U.rise)} 生命重新站起`, goals: [{ text: '擊倒洞穴巨怪、隧道屠夫或零號實驗體', n: 3, val: kills('boss', 'butcher', 'titan') }, { text: '擊倒感染者', n: 100, val: (s) => s.stats.kills }] },
};
export const UNIQUE_IDS = Object.keys(UNIQUES) as UniqueId[];
export const has = (s: SaveData, id: UniqueId) => !!s.uniq?.got.includes(id);
/** 接下試煉後才開始計算 */
export const progress = (s: SaveData, id: UniqueId) => UNIQUES[id].goals.map((g, i) => (s.uniq?.on?.id === id ? Math.max(0, Math.min(g.n, g.val(s) - s.uniq.on.from[i])) : 0));
export const ready = (s: SaveData, id = s.uniq?.on?.id) => !!id && s.uniq?.on?.id === id && progress(s, id).every((n, i) => n >= UNIQUES[id].goals[i].n);
export function accept(s: SaveData, id: UniqueId): string | null {
  if (has(s, id)) return '已經領悟';
  if (s.player.level < UNIQUES[id].lv) return `需要等級 ${UNIQUES[id].lv}`;
  if (s.uniq?.on) return '一次只能進行一個試煉';
  s.uniq = { ...s.uniq, got: s.uniq?.got ?? [], on: { id, from: UNIQUES[id].goals.map((g) => g.val(s)) } };
  return null;
}
export function abandon(s: SaveData) { if (s.uniq) delete s.uniq.on; }
export function awaken(s: SaveData): UniqueId | null {
  if (!ready(s)) return null;
  const id = s.uniq!.on!.id; s.uniq!.got.push(id); delete s.uniq!.on; return id;
}
/** 不死鳥：今天還沒發動過就記錄並回傳 true */
export function rise(s: SaveData): boolean {
  const day = Math.floor(s.time / 1440);
  if (!has(s, 'phoenix') || s.uniq!.rose === day) return false;
  s.uniq!.rose = day; return true;
}
const known = (x: unknown): x is UniqueId => typeof x === 'string' && Object.hasOwn(UNIQUES, x);
const count = (x: unknown) => typeof x === 'number' && Number.isInteger(x) && x >= 0;
export function validUnique(x: unknown): x is UniqueState {
  if (typeof x !== 'object' || !x) return false;
  const u = x as UniqueState;
  return Array.isArray(u.got) && u.got.every(known) && new Set(u.got).size === u.got.length && (u.rose === undefined || count(u.rose))
    && (u.on === undefined || (!!u.on && typeof u.on === 'object' && known(u.on.id) && !u.got.includes(u.on.id) && Array.isArray(u.on.from) && u.on.from.length === UNIQUES[u.on.id].goals.length && u.on.from.every(count)));
}

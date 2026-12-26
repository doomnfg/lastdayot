import { GATE, PAY } from './adventure.ts';
import { rollGem } from './gem.ts';
import type { ItemId } from './items.ts';
import { questDay } from './quests.ts';
import { hourOf } from './rules.ts';
import type { SaveData } from './save.ts';
import { ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 緊急委託：偶爾出現、有時限的大事件。趕到現場就算參加，守住三波就完成；沒去或沒守住都不扣信用 */
export type UrgentKind = 'tide' | 'lab' | 'band';
export interface Urgent { day: number; k: UrgentKind; z: ZoneId; r: number; until: number; /** 正在打第幾波（0 起） */ wave: number; done: boolean; won?: true }
export const URGENTS: Record<UrgentKind, { name: string; icon: string; call: string; here: string; win: string; boss: EnemyType; foes: EnemyType[]; rank: number }> = {
  tide: { name: '魔潮逼近', icon: '🌊', call: '瞭望塔看見成群的喪屍正往村子移動，請在外圍攔下牠們！', here: '魔潮前鋒就在這裡，守住三波', win: '魔潮在抵達村子之前就潰散了', boss: 'breaker', foes: ['walker', 'runner', 'walker', 'bloater'], rank: 0 },
  lab: { name: '失控的實驗體', icon: '🧪', call: '運輸車在路上翻覆，車上關著的東西全跑了出來！', here: '實驗體還在附近，別讓牠們散開', win: '實驗體全數清除，公會封鎖了現場', boss: 'brute', foes: ['mutant', 'crawler', 'runner', 'nurse'], rank: 3 },
  band: { name: '掠奪者大軍', icon: '🏴‍☠️', call: '掠奪者集結完畢，目標是村裡的糧倉！', here: '掠奪者的先遣隊就在這裡，打散他們', win: '掠奪者丟下旗幟撤退了', boss: 'raidlord', foes: ['raider', 'gunner', 'raider', 'raider'], rank: 2 },
};
export const URGENT = { lv: 5, every: 3, chance: 0.5, hours: [9, 18] as const, min: 12 * 60, waves: 3, pay: 2 };
const PLACES: ZoneId[] = ['forest', 'quarry', 'savanna', 'gas', 'harbor'];
const seat = (s: SaveData) => { let r = s.adv.rank; while (r > 0 && GATE[r].lv > s.player.level) r--; return r; };
export const urgentNow = (s: SaveData) => (s.adv?.urgent && !s.adv.urgent.done ? s.adv.urgent : undefined);
/** 每分鐘檢查一次。start：剛發布；end：時限到了 */
export function tickUrgent(s: SaveData, roll = Math.random): 'start' | 'end' | null {
  const u = s.adv.urgent, day = questDay(s.time), h = hourOf(s.time);
  if (u && !u.done) { if (s.time < u.until || s.player.zone === u.z) return null; u.done = true; return 'end'; }
  if (s.player.level < URGENT.lv || h < URGENT.hours[0] || h >= URGENT.hours[1] || (u && day - u.day < (u.until ? URGENT.every : 1))) return null;
  const at = PLACES.filter((z) => z !== s.player.zone && z !== s.event?.z && s.player.level >= (ZONES[z].lv ?? 1)), r = seat(s), kinds = (Object.keys(URGENTS) as UrgentKind[]).filter((k) => URGENTS[k].rank <= r);
  if (!at.length) return null;
  const hit = roll() < URGENT.chance, k = kinds[Math.floor(roll() * kinds.length)], z = at[Math.floor(roll() * at.length)];
  // 沒抽中的日子 until 記為 0，隔天再抽；抽中後至少隔幾天
  s.adv.urgent = { day, k, z, r, until: hit ? Math.round(s.time) + URGENT.min : 0, wave: 0, done: !hit };
  return hit ? 'start' : null;
}
/** 某一波的敵人；最後一波有首領帶隊 */
export function urgentFoes(u: Urgent, wave = u.wave): EnemyType[] {
  const d = URGENTS[u.k], n = 5 + wave * 2 + Math.min(4, u.r), l = Array.from({ length: n }, (_, i) => d.foes[(i + wave) % d.foes.length]);
  return wave === URGENT.waves - 1 ? [d.boss, ...l.slice(2)] : l;
}
export function urgentPrize(u: Urgent, roll: () => number = Math.random): { token: number; merit: number; xp: number; items: [ItemId, number][] } {
  const r = u.r; return { token: PAY[r].token * URGENT.pay, merit: 12 + r * 4, xp: PAY[r].xp * URGENT.pay, items: [['medkit', 1 + Math.floor(r / 2)], ...(r ? [['blueprint', Math.ceil(r / 2)] as [ItemId, number]] : []), ...(r > 1 ? [['curio', Math.ceil(r / 2)] as [ItemId, number], [rollGem(6 + r * 5, roll), 1] as [ItemId, number]] : [])] };
}
export function winUrgent(s: SaveData) { const u = urgentNow(s); if (!u) return null; u.done = true; u.won = true; const p = urgentPrize(u); s.adv.merit = (s.adv.merit ?? 0) + p.merit; if (s.adv.week) s.adv.week.pts += (u.r + 1) * 15; return p; }
export const validUrgent = (x: unknown) => { const u = x as Urgent, int = (v: unknown, hi: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= hi; return x === undefined || (typeof u === 'object' && u !== null && int(u.day, 1e7) && int(u.until, 1e10) && int(u.r, 6) && int(u.wave, URGENT.waves) && Object.hasOwn(URGENTS, String(u.k)) && PLACES.includes(u.z) && typeof u.done === 'boolean' && (u.won === undefined || u.won === true)); };

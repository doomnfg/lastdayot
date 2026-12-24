import type { ItemId } from './items.ts';
import { arenaWorld } from './raid.ts';
import type { SaveData } from './save.ts';
import { pay, stock } from './stock.ts';
import type { World } from './worldgen.ts';
import type { EnemyType } from './zones.ts';

/** 召喚祭壇：用各地首領的印記召喚終極首領，可以一再挑戰 */
export type TrophyId = 'mark_might' | 'mark_mask' | 'mark_iron' | 'mark_tide' | 'mark_gene';
const FROM: Record<TrophyId, EnemyType[]> = {
  mark_might: ['boss', 'butcher', 'titan', 'snowbeast'], mark_mask: ['clown', 'ringmaster'], mark_iron: ['warden', 'foreman'], mark_tide: ['kraken', 'captain'], mark_gene: ['chimera', 'wendigo'],
};
export const TROPHIES = Object.keys(FROM) as TrophyId[];
export const trophyOf = (t: EnemyType): TrophyId | undefined => TROPHIES.find((id) => FROM[id].includes(t));
export const trophyFrom = (id: TrophyId) => FROM[id];
export interface Rite3 { name: string; /** 需要幾種不同的印記，各一枚 */ kinds: number; hp: number; dmg: number; items: [ItemId, number][]; affix: number }
export const SUMMON: Rite3[] = [
  { name: '初醒', kinds: 3, hp: 1, dmg: 1, affix: 2, items: [['token', 60], ['skill_book', 1], ['titan_bar', 4], ['ruby2', 1]] },
  { name: '震怒', kinds: 4, hp: 1.5, dmg: 1.25, affix: 2, items: [['token', 110], ['skill_book', 2], ['meteor_bar', 4], ['amethyst2', 1]] },
  { name: '終焉', kinds: 5, hp: 2.2, dmg: 1.5, affix: 3, items: [['token', 200], ['skill_book', 3], ['meteor_bar', 8], ['emerald3', 1]] },
];
export interface SummonLog { /** 打倒過的最高階段 */ best: number; /** 累計打倒次數 */ n: number; /** 正在進行的階段 */ now?: number }
export const summonOf = (s: SaveData): SummonLog => (s.summon ??= { best: 0, n: 0 });
export const ownedMarks = (s: SaveData) => TROPHIES.map((id) => [id, stock(s, id)] as [TrophyId, number]);
/** 自動選數量最多的幾種印記 */
export function offering(s: SaveData, lv: number): TrophyId[] | null {
  const have = ownedMarks(s).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  return have.length < SUMMON[lv].kinds ? null : have.slice(0, SUMMON[lv].kinds);
}
export function summonLock(s: SaveData, lv: number): string | null {
  if (!SUMMON[lv]) return '沒有這個階段';
  if (lv > (s.summon?.best ?? 0)) return `先打倒「${SUMMON[lv - 1].name}」階段`;
  if (s.horde.wave) return '屍潮進行中，不能離開';
  return offering(s, lv) ? null : `需要 ${SUMMON[lv].kinds} 種不同的首領印記`;
}
/** 獻上印記並進入祭場 */
export function beginSummon(s: SaveData, lv: number): string | null {
  const err = summonLock(s, lv);
  if (err) return err;
  const cost = Object.fromEntries(offering(s, lv)!.map((id) => [id, 1]));
  if (!pay(s, cost)) return '印記不足';
  summonOf(s).now = lv; delete s.zones.abyss;
  return null;
}
/** 打倒首領；回傳獎勵 */
export function winSummon(s: SaveData): Rite3 | null {
  const l = s.summon;
  if (l?.now === undefined) return null;
  const r = SUMMON[l.now];
  l.best = Math.max(l.best, l.now + 1); l.n++; delete l.now;
  return r;
}
/** 離開祭場：留在地上的東西搬回避難所 */
export function leaveSummon(s: SaveData) {
  if (s.summon) delete s.summon.now;
  delete s.zones.abyss;
  s.bags.filter((b) => b.zone === 'abyss').forEach((b, i) => Object.assign(b, { zone: 'home', x: -3 + (i % 6) * 1.2, z: 24.5 }));
}
export const abyssWorld = (seed: number): World => ({ ...arenaWorld(seed % 1000), theme: 4, start: { x: 0, z: 11 }, stairs: [{ k: 'portal', x: 0, z: 14.2 }], enemies: [{ id: 'overlord0', t: 'overlord', x: 0, z: -6 }] });
export const validSummon = (x: unknown) => { const l = x as SummonLog; return typeof x === 'object' && x !== null && Number.isInteger(l.best) && l.best >= 0 && l.best <= SUMMON.length && Number.isInteger(l.n) && l.n >= 0 && (l.now === undefined || (Number.isInteger(l.now) && l.now >= 0 && l.now < SUMMON.length)); };

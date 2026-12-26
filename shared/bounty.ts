import { giveItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import { questDay } from './quests.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, stock } from './stock.ts';
import { foeName } from './world.ts';
import { hash, openSpot, rng } from './worldgen.ts';
import type { World } from './worldgen.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 賞金獵人：冒險者公會每天公布三隻有名號的強化怪物。內容由 day、lv、i 決定，存檔只記進度 */
export interface BountyState { day: number; lv: number; i: number; on: boolean; done: boolean }
export interface Bounties { day: number; total: number; list: BountyState[] }
export type TraitId = 'rage' | 'iron' | 'swift' | 'might' | 'pack' | 'leech';
export const TRAITS: Record<TraitId, { icon: string; name: string; text: string; hp?: number; dmg?: number; fast?: number; cd?: number }> = {
  rage: { icon: '😡', name: '狂暴', text: '出手很快', cd: 0.65 }, iron: { icon: '🪨', name: '鐵皮', text: '生命特別高', hp: 1.6 }, swift: { icon: '💨', name: '疾風', text: '跑得很快', fast: 1.35 },
  might: { icon: '💪', name: '巨力', text: '每一下都很痛', dmg: 1.4 }, pack: { icon: '👥', name: '首領', text: '帶著四個手下' }, leech: { icon: '🩸', name: '嗜血', text: '打中你會回復生命' },
};
export interface Bounty { name: string; t: EnemyType; z: ZoneId; dir: number; stars: 1 | 2 | 3; traits: TraitId[]; hp: number; dmg: number; reward: { badge: number; token: number } }
export const BOUNTIES = 3;
/** 各星級的生命與傷害倍率 */
const RANK = [{ hp: 6, dmg: 1.25, badge: 2, token: 12 }, { hp: 9, dmg: 1.45, badge: 4, token: 24 }, { hp: 13, dmg: 1.7, badge: 7, token: 45 }];
/** 各區域的目標與最低等級 */
const HUNTS: [ZoneId, number, EnemyType[]][] = [
  ['forest', 1, ['walker', 'runner']], ['quarry', 3, ['runner', 'walker', 'bloater']], ['savanna', 5, ['wolf', 'leopard']], ['gas', 6, ['breaker', 'bloater', 'screamer']],
  ['hospital', 8, ['nurse', 'stalker']], ['mall', 12, ['mannequin', 'runner']], ['prison', 14, ['inmate', 'breaker']], ['harbor', 16, ['raider', 'breaker']], ['base', 18, ['soldier', 'breaker']],
];
const TITLES = ['血牙', '啃骨者', '三指', '夜哭', '鐵顎', '跛腳', '紅眼', '裂喉', '無聲', '灰斗篷', '斷鏈', '拾荒人', '黑潮', '碎顱', '老獵物'];
const NICK = ['阿土', '雷蒙', '老周', '蘇西', '巴克', '阿茲', '瑪莎', '獨狼', '小七', '葛雷', '阿鬼', '羅伊'];
export const DIRS = ['北方', '東北方', '東方', '東南方', '南方', '西南方', '西方', '西北方'];
/** 以地圖中心為準的方位；上方為北 */
export const dirOf = (x: number, z: number) => (Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8;

export function bountiesOf(day: number, lv: number): Bounty[] {
  const R = rng(day * 6211 + lv * 137 + 41), take = <T>(a: T[]) => a.splice(Math.floor(R() * a.length), 1)[0];
  // 每天三隻的星級依序提高，地點不重複
  const pool = HUNTS.filter((h) => h[1] <= Math.max(5, lv)), names = [...TITLES], nick = [...NICK];
  return ([1, 2, 3] as const).map((stars, i) => {
    const near = pool.length - (BOUNTIES - 1 - i), k = Math.min(near - 1, Math.floor(R() * near)), [z, , kinds] = pool.splice(i === 2 ? pool.length - 1 : k, 1)[0];
    const bag = Object.keys(TRAITS) as TraitId[], traits = Array.from({ length: stars === 3 ? 2 : 1 }, () => take(bag)), q = RANK[stars - 1], mul = (f: 'hp' | 'dmg') => traits.reduce((a, t) => a * (TRAITS[t][f] ?? 1), 1);
    return { name: `${take(names)}・${take(nick)}`, t: kinds[Math.floor(R() * kinds.length)], z, dir: Math.floor(R() * 8), stars, traits, hp: q.hp * mul('hp'), dmg: q.dmg * mul('dmg'), reward: { badge: q.badge, token: q.token } };
  });
}
export const bountyOf = (b: BountyState): Bounty => bountiesOf(b.day, b.lv)[b.i];
export const bountyBase = (b: Bounty) => foeName(b.t);

/** 換上今天的名單；有更換時回傳 true。已接下還沒打倒的會保留 */
export function refreshBounty(s: SaveData): boolean {
  const day = questDay(s.time);
  if (s.bounty?.day === day) return false;
  s.bounty = { day, total: s.bounty?.total ?? 0, list: Array.from({ length: BOUNTIES }, (_, i) => { const q = s.bounty?.list[i]; return q?.on && !q.done ? q : { day, lv: s.player.level, i, on: false, done: false }; }) };
  return true;
}
export function takeBounty(s: SaveData, i: number): string | null {
  const b = s.bounty?.list[i];
  if (!b || b.on) return '無法接下這張懸賞';
  b.on = true;
  return null;
}
/** 這張地圖上已接下、還沒打倒的目標 */
export const bountyIn = (s: SaveData, z: ZoneId): number[] => (s.bounty?.list ?? []).flatMap((b, i) => (b.on && !b.done && bountyOf(b).z === z ? [i] : []));
/** 目標的位置：盡量落在公告的方位 */
export function bountySpot(s: SaveData, i: number, w: World): { x: number; z: number } {
  const st = s.bounty!.list[i], b = bountyOf(st);
  let any: { x: number; z: number } | null = null;
  for (let k = 0; k < 60; k++) {
    const p = openSpot(b.z, w, hash(`bounty${st.day}:${i}:${k}`), 1.6);
    if (!p) break;
    if (dirOf(p.x, p.z) === b.dir && Math.hypot(p.x, p.z) > 6) return p;
    any ??= p;
  }
  return any ?? { x: 0, z: 0 };
}
export const bountyIndex = (id: string) => { const m = /^bounty(\d)$/.exec(id); return m ? Number(m[1]) : -1; };
/** 打倒目標；回傳獎勵 */
export function beatBounty(s: SaveData, i: number): Bounty | null {
  const st = s.bounty?.list[i];
  if (!st || !st.on || st.done) return null;
  st.done = true; s.bounty!.total++;
  return bountyOf(st);
}

/** 用獵人徽章兌換 */
export const BADGE_SHOP: { id: ItemId; n: number; cost: number }[] = [
  { id: 'blueprint', n: 1, cost: 3 }, { id: 'skill_book', n: 1, cost: 6 }, { id: 'rift_shard', n: 1, cost: 6 }, { id: 'gene1', n: 1, cost: 8 }, { id: 'hunter_blade', n: 1, cost: 40 },
];
export function buyBadge(s: SaveData, k: number): string | null {
  const o = BADGE_SHOP[k];
  if (!o) return '沒有這項獎品';
  if (stock(s, 'hunter_badge') < o.cost) return '獵人徽章不足';
  const undo = snapshot(s); pay(s, { hunter_badge: o.cost });
  if (giveItem(s, o.id, o.n)) { undo(); return '背包已滿'; }
  return null;
}
const int = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
export const validBounty = (x: unknown) => {
  const b = x as Bounties;
  return typeof b === 'object' && b !== null && int(b.day, 0, 1e7) && int(b.total, 0, 1e7) && Array.isArray(b.list) && b.list.length === BOUNTIES
    && b.list.every((q, i) => typeof q === 'object' && q !== null && int(q.day, 0, 1e7) && int(q.lv, 1, 999) && q.i === i && typeof q.on === 'boolean' && typeof q.done === 'boolean' && (q.on || !q.done));
};

import { giveItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import { questDay } from './quests.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot, stock } from './stock.ts';
import { formMove } from './phase.ts';
import type { MoveLook } from './movelook.ts';
import type { Move } from './moves.ts';
import { foeName } from './world.ts';
import { hash, openSpot, rng } from './worldgen.ts';
import type { World } from './worldgen.ts';
import { ENEMIES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 賞金獵人：冒險者公會每天公布五隻有名號的強化怪物；四、五星要到一定等級才能接。內容由 day、lv、i 決定，存檔只記進度 */
export interface BountyState { day: number; lv: number; i: number; on: boolean; done: boolean }
export interface Bounties { day: number; total: number; /** 四星以上與五星各打倒幾隻 */ hi?: number; top?: number; list: BountyState[] }
export type TraitId = 'rage' | 'iron' | 'swift' | 'might' | 'pack' | 'leech';
export const TRAITS: Record<TraitId, { icon: string; name: string; text: string; hp?: number; dmg?: number; fast?: number; cd?: number }> = {
  rage: { icon: '😡', name: '狂暴', text: '出手很快', cd: 0.65 }, iron: { icon: '🪨', name: '鐵皮', text: '生命特別高', hp: 1.6 }, swift: { icon: '💨', name: '疾風', text: '跑得很快', fast: 1.35 },
  might: { icon: '💪', name: '巨力', text: '每一下都很痛', dmg: 1.4 }, pack: { icon: '👥', name: '首領', text: '帶著四個手下' }, leech: { icon: '🩸', name: '嗜血', text: '打中你會回復生命' },
};
export interface Bounty { name: string; t: EnemyType; z: ZoneId; dir: number; stars: 1 | 2 | 3 | 4 | 5; traits: TraitId[]; /** 五星的稱號與半血後的新特性 */ epithet?: string; wake?: WakeId; hp: number; dmg: number; reward: { badge: number; token: number } }
export const BOUNTIES = 5;
/** 各星級的稱呼、開放等級與代表色 */
export const STARS = [{ name: '小賊', lv: 1, color: '#c9b48a' }, { name: '惡徒', lv: 1, color: '#e0a04a' }, { name: '兇犯', lv: 1, color: '#ff8a5a' }, { name: '通緝要犯', lv: 25, color: '#ff4a6a' }, { name: '傳說獵物', lv: 40, color: '#b98aff' }];
/** 五星半血後多出來的特性：每隔幾秒施放一次大招 */
export type WakeId = 'quake' | 'chase' | 'cage';
export const WAKES: Record<WakeId, { icon: string; name: string; text: string; color: string; look: MoveLook; move: Move }> = {
  quake: { icon: '🌋', name: '裂地', text: '往八個方向裂開地面，站到兩道紅線中間', color: '#ff8a3a', look: 'rock', move: formMove('star', '裂地重踏') },
  chase: { icon: '⚡', name: '追獵', text: '落雷一路追著你，往旁邊橫移', color: '#8ad0ff', look: 'shock', move: formMove('march', '追獵落雷') },
  cage: { icon: '⛓️', name: '圍獵', text: '先圍住四周再砸中間，外圈落下後馬上離開', color: '#e05a8a', look: 'blood', move: formMove('cage', '血色圍獵') },
};
/** 四、五星每一下打掉同等級玩家（沒有防具）幾成生命：上限避免一擊倒地，下限讓後期仍有威脅 */
export const HIT_CAP = 0.65, HIT_LOW = { 4: 0.32, 5: 0.42 };
export const capHit = (level: number, base: number, pow: number, stars: 4 | 5) => { const hp = 100 + (level - 1) * 3; return Math.max(HIT_LOW[stars] * hp, Math.min(HIT_CAP * hp, pow * base)) / base; };
/** 體型小的敵人補足基礎生命，太高的壓低，讓同星級的難度接近 */
const even = (t: EnemyType, stars: 4 | 5) => { const n = ENEMIES[t].hp, [lo, hi] = stars === 4 ? [75, 95] : [90, 110]; return Math.max(lo, Math.min(hi, n)) / n; };
/** 四、五星的鐵皮只加 30% 生命，戰鬥才不會拖太久 */
const IRON_HI = 1.3;
/** 各星級的生命與傷害倍率 */
const RANK = [{ hp: 6, dmg: 1.25, badge: 2, token: 12 }, { hp: 9, dmg: 1.45, badge: 4, token: 24 }, { hp: 13, dmg: 1.7, badge: 7, token: 45 }, { hp: 20, dmg: 2, badge: 12, token: 80 }, { hp: 32, dmg: 2.4, badge: 20, token: 150 }];
/** 四、五星寶箱裡的其他獎勵 */
export const SPOILS_HI: Record<4 | 5, [ItemId, number][]> = { 4: [['skill_book', 1]], 5: [['blueprint', 3], ['rift_shard', 2]] };
/** 五星多開出一件稀有裝備的機率 */
export const RARE_HI = 0.08;
/** 各區域的目標與最低等級 */
const HUNTS: [ZoneId, number, EnemyType[]][] = [
  ['forest', 1, ['walker', 'runner']], ['quarry', 3, ['runner', 'walker', 'bloater']], ['savanna', 5, ['wolf', 'leopard']], ['gas', 6, ['breaker', 'bloater', 'screamer']],
  ['hospital', 8, ['nurse', 'stalker']], ['mall', 12, ['mannequin', 'runner']], ['prison', 14, ['inmate', 'breaker']], ['harbor', 16, ['raider', 'breaker']], ['base', 18, ['soldier', 'breaker']],
];
/** 四星與五星出沒的地方，都是隨時能再去的地圖 */
const HUNTS4: [ZoneId, EnemyType[]][] = [['base', ['soldier']], ['prison', ['inmate', 'soldier']], ['harbor', ['raider', 'finner']], ['mall', ['runner', 'nurse']], ['funpark', ['jester', 'mirror']], ['snowcamp', ['icefang', 'frostbit']]];
const HUNTS5: [ZoneId, EnemyType[], string[]][] = [
  ['institute', ['mutant', 'soldier'], ['沒有編號的實驗體', '第零號逃脫者']], ['subway', ['listener', 'runner'], ['終點站的主人', '吞下整列車的人']],
  ['snowcamp', ['icefang', 'frostbit'], ['不化的冬天', '雪線以上的王']], ['funpark', ['jester', 'mirror'], ['閉園後的觀眾', '最後一張門票']],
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
  const low: Bounty[] = ([1, 2, 3] as const).map((stars, i) => {
    const near = pool.length - (2 - i), k = Math.min(near - 1, Math.floor(R() * near)), [z, , kinds] = pool.splice(i === 2 ? pool.length - 1 : k, 1)[0];
    const bag = Object.keys(TRAITS) as TraitId[], traits = Array.from({ length: stars === 3 ? 2 : 1 }, () => take(bag)), q = RANK[stars - 1], mul = (f: 'hp' | 'dmg') => traits.reduce((a, t) => a * (TRAITS[t][f] ?? 1), 1);
    return { name: `${take(names)}・${take(nick)}`, t: kinds[Math.floor(R() * kinds.length)], z, dir: Math.floor(R() * 8), stars, traits, hp: q.hp * mul('hp'), dmg: q.dmg * mul('dmg'), reward: { badge: q.badge, token: q.token } };
  });
  // 四、五星接在後面抽，前三張的結果不受影響
  const used = new Set<ZoneId>(low.map((b) => b.z)), pick = <T>(a: T[]) => a[Math.floor(R() * a.length)];
  const high = (stars: 4 | 5, z: ZoneId, kinds: EnemyType[]): Bounty => {
    used.add(z); const traits = hardTraits(stars, R), q = RANK[stars - 1];
    const name = `${take(names)}・${take(nick)}`, t = pick(kinds);
    return { name, t, z, dir: Math.floor(R() * 8), stars, traits, hp: q.hp * even(t, stars) * (traits.includes('iron') ? IRON_HI : 1), dmg: q.dmg * (traits.includes('might') ? TRAITS.might.dmg! : 1), reward: { badge: q.badge, token: q.token } };
  };
  const a = pick(HUNTS4.filter((h) => !used.has(h[0]))), four = high(4, a[0], a[1]), b = pick(HUNTS5.filter((h) => !used.has(h[0]))), five = high(5, b[0], b[1]);
  return [...low, four, { ...five, epithet: pick(b[2]), wake: pick(Object.keys(WAKES) as WakeId[]) }];
}
/** 四、五星一定帶手下；鐵皮與嗜血擇一，疾風、狂暴、巨力最多兩個 */
export function hardTraits(stars: 4 | 5, R: () => number): TraitId[] {
  const pull = <T>(a: T[]) => a.splice(Math.floor(R() * a.length), 1)[0], body: TraitId[] = ['iron', 'leech'], hit: TraitId[] = ['swift', 'rage', 'might'];
  const two = stars === 5 || R() < 0.35 ? [pull(hit), pull(hit)] : [pull(hit), pull(body)];
  return stars === 5 ? [...two, pull(body), 'pack'] : [...two, 'pack'];
}
export const bountyOf = (b: BountyState): Bounty => bountiesOf(b.day, b.lv)[b.i];
export const bountyBase = (b: Bounty) => foeName(b.t);

/** 還不能接的原因 */
export const starLock = (s: SaveData, b: Bounty) => (s.player.level < STARS[b.stars - 1].lv ? `等級 ${STARS[b.stars - 1].lv} 開放` : null);
/** 換上今天的名單；有更換時回傳 true。已接下還沒打倒的會保留 */
export function refreshBounty(s: SaveData): boolean {
  const day = questDay(s.time);
  if (s.bounty?.day === day) { // 改版前只有三張：當天就補上四、五星
    for (let i = s.bounty.list.length; i < BOUNTIES; i++) s.bounty.list.push({ day, lv: s.player.level, i, on: false, done: false });
    return false;
  }
  s.bounty = { ...s.bounty, day, total: s.bounty?.total ?? 0, list: Array.from({ length: BOUNTIES }, (_, i) => { const q = s.bounty?.list[i]; return q?.on && !q.done ? q : { day, lv: s.player.level, i, on: false, done: false }; }) };
  return true;
}
export function takeBounty(s: SaveData, i: number): string | null {
  const b = s.bounty?.list[i];
  if (!b || b.on) return '無法接下這張懸賞';
  const why = starLock(s, bountyOf(b)); if (why) return why;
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
    if (b.stars > 3 && (w.locks ?? []).some((l) => p.x > l.room[0] - 1 && p.x < l.room[2] + 1 && p.z > l.room[1] - 1 && p.z < l.room[3] + 1)) continue; // 不放在上鎖的房間裡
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
  st.done = true; s.bounty!.total++; const b = bountyOf(st);
  if (b.stars > 3) s.bounty!.hi = (s.bounty!.hi ?? 0) + 1; if (b.stars > 4) s.bounty!.top = (s.bounty!.top ?? 0) + 1;
  return b;
}

/** 用獵人徽章兌換 */
export const BADGE_SHOP: { id: ItemId; n: number; cost: number }[] = [
  { id: 'blueprint', n: 1, cost: 3 }, { id: 'skill_book', n: 1, cost: 6 }, { id: 'rift_shard', n: 1, cost: 6 }, { id: 'gene1', n: 1, cost: 8 }, { id: 'hunter_blade', n: 1, cost: 40 },
  { id: 'gene2', n: 1, cost: 20 }, { id: 'meteor_bar', n: 5, cost: 18 },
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
  return typeof b === 'object' && b !== null && int(b.day, 0, 1e7) && int(b.total, 0, 1e7) && Array.isArray(b.list) && (b.list.length === 3 || b.list.length === BOUNTIES)
    && [b.hi, b.top].every((n) => n === undefined || int(n, 0, b.total))
    && b.list.every((q, i) => typeof q === 'object' && q !== null && int(q.day, 0, 1e7) && int(q.lv, 1, 999) && q.i === i && typeof q.on === 'boolean' && typeof q.done === 'boolean' && (q.on || !q.done));
};

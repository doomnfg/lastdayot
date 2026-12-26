import { GEM_KINDS } from './gem.ts';
import type { ItemId } from './items.ts';
import type { PowerId } from './job.ts';
import { powersOf } from './jobtree.ts';
import { gainMastery, masteryOf, STEPS } from './mastery.ts';
import type { Gain } from './mastery.ts';
import { DEPTHS, modeBest, modeGot } from './modes.ts';
import type { ModeId } from './modes.ts';
import type { SaveData } from './save.ts';

/** 長局模式的每週獎勵：依玩家自己的等級分四檔，金幣為基準的 1～4 倍，物品換成該等級用得到的 */
export type Loot = [ItemId, number][];
export const BANDS: { lv: number; name: string }[] = [{ lv: 1, name: '20 級以下' }, { lv: 20, name: '20～39 級' }, { lv: 40, name: '40～59 級' }, { lv: 60, name: '60 級以上' }];
export const bandOf = (lv: number) => BANDS.filter((b) => lv >= b.lv).length - 1;
/** 一階獎勵；寶石種類領取時才決定 */
export interface Prize { items: Loot; /** 品級與數量 */ gem?: [2 | 3, number]; /** 自選一個技能增加的熟練度 */ study?: number }
type Cell = [items: Loot, gem?: [2 | 3, number], study?: number];
/** 每列：金幣基準，以及四檔各自的物品、寶石與熟練度；順序對應 modes.ts 的 DEPTHS */
const TABLE: Record<ModeId, [number, Cell, Cell, Cell, Cell][]> = {
  flame: [
    [15, [[['medkit', 1]]], [[['medkit', 2]]], [[['medkit', 3], ['titan_bar', 1]]], [[], [2, 1]]],
    [30, [[['parts', 4]]], [[['parts', 8]]], [[['titan_bar', 3]]], [[['rift_shard', 3]]]],
    [50, [[['skill_book', 1]]], [[['skill_book', 1]], [2, 1]], [[['skill_book', 2]], undefined, 10], [[['skill_book', 2]], undefined, 15]],
    [70, [[['blueprint', 3]]], [[['blueprint', 4], ['iron_bar', 10]]], [[['blueprint', 6], ['titan_bar', 3]]], [[['blueprint', 8], ['titan_bar', 4]]]],
    [110, [[['gene1', 1]], [2, 1]], [[['gene1', 1]], [2, 1], 10], [[['gene2', 1]], [2, 2], 20], [[['gene2', 1]], [3, 1], 30]],
    [200, [[['skill_book', 2], ['gene2', 1]]], [[['skill_book', 3], ['gene2', 1]], [2, 1], 15], [[['skill_book', 3], ['gene2', 2]], [3, 1], 35], [[['gene3', 1], ['skill_book', 4]], [3, 2], 50]],
    [260, [[['skill_book', 3]], [2, 2]], [[['skill_book', 3]], [3, 1], 20], [[['rift_shard', 8]], [3, 1], 40], [[['rift_shard', 10]], [3, 2], 50]],
    [320, [[['gene2', 1], ['blueprint', 6]]], [[['gene2', 1], ['rift_shard', 6]]], [[['gene3', 1], ['blueprint', 8]]], [[['gene3', 1], ['meteor_bar', 8], ['skill_book', 4]]]],
    [400, [[['skill_book', 4]], [3, 1]], [[['gene3', 1]], [3, 1], 30], [[['gene3', 1]], [3, 2], 50], [[['gene3', 2], ['rift_shard', 15]], [3, 3], 60]],
  ],
  express: [
    [15, [[['canned', 5]]], [[['canned', 6], ['medkit', 1]]], [[['medkit', 3], ['titan_bar', 1]]], [[], [2, 1]]],
    [25, [[['ammo_9mm', 40]]], [[['ammo_rifle', 40]]], [[['ammo_rifle', 80]]], [[['ammo_rifle', 90], ['rift_shard', 2]]]],
    [40, [[['skill_book', 1]]], [[['skill_book', 1]], [2, 1]], [[['skill_book', 2]]], [[['skill_book', 2]], undefined, 10]],
    [60, [[['parts', 6]]], [[['parts', 10]]], [[['parts', 10], ['titan_bar', 3]]], [[['titan_bar', 4], ['rift_shard', 3]]]],
    [90, [[['blueprint', 4]]], [[['blueprint', 5]]], [[['blueprint', 6]], undefined, 15], [[['blueprint', 8]], undefined, 20]],
    [160, [[['skill_book', 2], ['gene1', 1]], [2, 1]], [[['skill_book', 2], ['gene1', 1]], [2, 2], 10], [[['skill_book', 3], ['gene2', 1]], [3, 1], 25], [[['skill_book', 4], ['gene2', 2]], [3, 1], 40]],
    [230, [[['skill_book', 3]], [2, 2]], [[['rift_shard', 4]], [3, 1], 15], [[['rift_shard', 6]], [3, 1], 30], [[['rift_shard', 10]], [3, 2], 40]],
    [320, [[['gene2', 1]], [3, 1]], [[['gene2', 2]], [3, 1], 20], [[['gene3', 1], ['skill_book', 4]], [3, 1], 40], [[['gene3', 1], ['skill_book', 4]], [3, 2], 50]],
  ],
  cart: [
    [15, [[['iron_bar', 6]]], [[['iron_bar', 12]]], [[['titan_bar', 3]]], [[], [2, 1]]],
    [25, [[['copper_bar', 8]]], [[['silver_bar', 6]]], [[['silver_bar', 10]]], [[['meteor_bar', 2], ['rift_shard', 2]]]],
    [45, [[['silver_bar', 6]]], [[['titan_bar', 4]]], [[['titan_bar', 6], ['skill_book', 1]]], [[['titan_bar', 8], ['skill_book', 2]]]],
    [70, [[['titan_bar', 5]]], [[['titan_bar', 6]], [2, 1]], [[['meteor_bar', 4]], [2, 1]], [[['meteor_bar', 5], ['rift_shard', 4]]]],
    [110, [[['skill_book', 1], ['blueprint', 2]]], [[['skill_book', 2], ['blueprint', 3]]], [[['skill_book', 2], ['blueprint', 5]], undefined, 15], [[['skill_book', 3], ['blueprint', 6]], undefined, 20]],
    [180, [[['meteor_bar', 4], ['gene1', 1]]], [[['meteor_bar', 5], ['gene1', 1]], [2, 1]], [[['meteor_bar', 6], ['gene2', 1]], [3, 1], 25], [[['gene2', 2]], [3, 1], 40]],
    [240, [[['skill_book', 2]], [2, 2]], [[['meteor_bar', 6]], [3, 1]], [[['rift_shard', 6]], [3, 1], 30], [[['rift_shard', 10]], [3, 2], 40]],
    [330, [[['gene2', 1]], [3, 1]], [[['gene2', 2]], [3, 1]], [[['gene3', 1], ['skill_book', 3]], [3, 1], 40], [[['gene3', 1], ['skill_book', 4]], [3, 2], 50]],
  ],
};
export const prizesOf = (id: ModeId, band: number): (Prize & { d: number })[] => TABLE[id].map(([coin, ...cells], i) => { const [items, gem, study] = cells[band]; return { d: DEPTHS[id][i], items: [['token', coin * (band + 1)], ...items], ...(gem ? { gem } : {}), ...(study ? { study } : {}) }; });

/** 熟練度全滿或還沒有職業時，每 5 點換 1 個異界結晶 */
const shards = (n: number) => Math.max(1, Math.round(n / 5));
export const studyList = (s: SaveData): PowerId[] => powersOf(s).filter((id) => masteryOf(s, id).n < STEPS.at(-1)!);
export const studyOwed = (s: SaveData): number[] => s.modes?.owe ?? [];
/** 記錄成績並領取還沒領過的獎勵；熟練度先記著，等玩家選技能 */
export function claimMode(s: SaveData, week: number, id: ModeId, n: number, r: () => number = Math.random): Loot {
  const from = modeGot(s, week, id), to = Math.max(from, DEPTHS[id].filter((d) => n >= d).length), sum = new Map<ItemId, number>(), add = (k: ItemId, c: number) => sum.set(k, (sum.get(k) ?? 0) + c);
  const owe = [...studyOwed(s)], any = studyList(s).length > 0;
  for (const t of prizesOf(id, bandOf(s.player.level)).slice(from, to)) {
    for (const [k, c] of t.items) add(k, c);
    if (t.gem) for (let i = 0; i < t.gem[1]; i++) add(`${GEM_KINDS[Math.floor(r() * GEM_KINDS.length)]}${t.gem[0]}` as ItemId, 1);
    if (t.study) { if (any) owe.push(t.study); else add('rift_shard', shards(t.study)); }
  }
  s.modes = { week, got: { ...(s.modes?.week === week ? s.modes.got : {}), [id]: to }, best: { ...s.modes?.best, [id]: Math.max(modeBest(s, id), n) }, ...(owe.length ? { owe } : {}) };
  return [...sum];
}
/** 選好技能；等待期間都練滿了就換成異界結晶。選了才移除，關掉畫面不會遺失 */
export function takeStudy(s: SaveData, id: PowerId | null): { err?: string; gain?: Gain; items?: Loot } {
  const n = s.modes?.owe?.[0]; if (!n) return { err: '沒有等待選擇的熟練度' };
  const l = studyList(s); if (l.length && !(id && l.includes(id))) return { err: '不能選這個技能' };
  s.modes!.owe!.shift(); if (!s.modes!.owe!.length) delete s.modes!.owe;
  return l.length ? { gain: gainMastery(s, id!, n) } : { items: [['rift_shard', shards(n)]] };
}

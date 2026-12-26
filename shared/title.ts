import type { SaveData } from './save.ts';

/** 稱號效果：只有配戴中的稱號生效；成就等級的加成則一直有效 */
const p = (v: number) => `${Math.round(v * 100)}%`;
const TEXT = {
  slayer: (v: number) => `對喪屍傷害 +${p(v)}`, elite: (v: number) => `對首領與大型敵人傷害 +${p(v)}`, maze: (v: number) => `地下迷宮內傷害 +${p(v)}`, stab: (v: number) => `背刺傷害 +${p(v)}`,
  melee: (v: number) => `近戰傷害 +${p(v)}`, ranged: (v: number) => `弓與槍械傷害 +${p(v)}`, guard: (v: number) => `受到的傷害 −${p(v)}`, cool: (v: number) => `職業技能冷卻 −${p(v)}`,
  vitality: (v: number) => `生命上限 +${v}`, regen: (v: number) => `自然回復 +${p(v)}`, stomach: (v: number) => `食物與水分消耗 −${p(v)}`, swift: (v: number) => `移動速度 +${p(v)}`, stealth: (v: number) => `潛行時被發現的距離 −${p(v)}`,
  xp: (v: number) => `獲得的經驗 +${p(v)}`, scavenge: (v: number) => `開新箱子時 +${p(v)} 機率多一份物資`, token: (v: number) => `擊倒敵人時 ${p(v)} 機率多得 1 金幣`, fish: (v: number) => `釣到魚時 ${p(v)} 機率多 1 條`,
  build: (v: number) => `建材消耗 −${p(v)}`, thrift: (v: number) => `製作時 +${p(v)} 機率不耗材料`, care: (v: number) => `+${p(v)} 機率不損耗工具與武器`, price: (v: number) => `村莊商店價格 −${p(v)}`,
};
export type TitleStat = keyof typeof TEXT;
/** 以成就代號對應；難度愈高的成就，稱號愈強 */
export const TITLES: Record<string, Partial<Record<TitleStat, number>>> = {
  // 戰鬥
  kill2: { slayer: 0.08 }, kill3: { slayer: 0.14 }, kill4: { slayer: 0.18, vitality: 10 }, kill5: { slayer: 0.25, melee: 0.05, ranged: 0.05 },
  stab: { stab: 0.25 }, stab2: { stab: 0.45, stealth: 0.15 }, evade: { swift: 0.05 }, evade2: { swift: 0.07, guard: 0.05 }, limb2: { elite: 0.1, melee: 0.06 },
  power: { cool: 0.1 }, power2: { cool: 0.16 }, study: { slayer: 0.05, xp: 0.06 }, study2: { slayer: 0.1, xp: 0.1 },
  elite1: { elite: 0.06, slayer: 0.06 }, elite2: { slayer: 0.14, elite: 0.1 }, road: { swift: 0.05, stomach: 0.1 },
  // 首領
  boss: { elite: 0.1 }, titan: { elite: 0.14, vitality: 10 }, butcher: { swift: 0.05, stealth: 0.05 }, clown: { care: 0.2 }, warden: { stealth: 0.2, swift: 0.02 }, foreman: { care: 0.15, vitality: 15 }, snowbeast: { guard: 0.05, swift: 0.02 },
  kraken: { vitality: 15, regen: 0.12 }, captain: { melee: 0.08, swift: 0.04 }, ringmaster: { swift: 0.06, stealth: 0.15 }, chimera: { elite: 0.12, vitality: 15 }, hunter2: { elite: 0.15, guard: 0.03 }, hunter3: { elite: 0.22, vitality: 20 },
  bloodlord: { melee: 0.08, regen: 0.15 }, trail2: { scavenge: 0.1, swift: 0.03 },
  fate: { melee: 0.1, ranged: 0.1 }, summon: { melee: 0.08, ranged: 0.08, elite: 0.05 }, summon3: { melee: 0.12, ranged: 0.12, guard: 0.06 },
  // 探索
  travel: { swift: 0.05, stomach: 0.12 }, secret: { scavenge: 0.08, token: 0.05 }, event2: { scavenge: 0.12 }, event3: { scavenge: 0.16, xp: 0.06 }, maze1: { maze: 0.08 }, maze2: { maze: 0.15, vitality: 10 }, maze3: { maze: 0.22, guard: 0.05 },
  den2: { maze: 0.1, token: 0.12 }, realm3: { elite: 0.08, scavenge: 0.1 }, realm2: { elite: 0.15, vitality: 20, cool: 0.05 }, dig: { token: 0.1, scavenge: 0.08 },
  // 基地
  build: { build: 0.15 }, build2: { build: 0.25, thrift: 0.05 }, line: { thrift: 0.08 }, horde2: { guard: 0.06 }, horde3: { guard: 0.08, vitality: 15 }, trip: { stomach: 0.1, regen: 0.1 }, trip2: { scavenge: 0.12, stomach: 0.12 },
  ranch: { stomach: 0.12 }, cook: { stomach: 0.1, regen: 0.15 }, fish: { fish: 0.35 }, snowcamp: { regen: 0.25, stomach: 0.12 },
  // 成長
  echo1: { xp: 0.1, vitality: 15 }, echo5: { melee: 0.1, ranged: 0.1, vitality: 25 },
  lv20: { xp: 0.07, vitality: 10 }, lv30: { xp: 0.12, vitality: 20 }, winter: { stomach: 0.12 }, days2: { stomach: 0.18, regen: 0.2 }, uniq: { xp: 0.08, cool: 0.06 }, uniq2: { melee: 0.1, ranged: 0.1, cool: 0.1 }, talent: { vitality: 18 },
  realmjob: { cool: 0.12, xp: 0.05 }, mentor_xian: { cool: 0.12, swift: 0.05 }, mentor_war: { cool: 0.1, melee: 0.1 }, mentor_dead: { cool: 0.12, regen: 0.2 }, mentor_ember: { cool: 0.1, guard: 0.06 }, gene: { vitality: 10, regen: 0.12 }, pet2: { regen: 0.2, stealth: 0.15 }, evo: { melee: 0.08, vitality: 12 }, ride: { swift: 0.06 }, loop: { xp: 0.12, vitality: 10 }, loop2: { xp: 0.15, melee: 0.08, ranged: 0.08 },
  // 收藏
  item2: { scavenge: 0.12 }, item3: { scavenge: 0.16, thrift: 0.05 }, item4: { scavenge: 0.22, token: 0.12 }, legend: { thrift: 0.12, care: 0.12 }, meteor: { guard: 0.07, care: 0.08 }, sea: { fish: 0.6, token: 0.05 }, realmfish: { fish: 0.8, scavenge: 0.08 },
  charm2: { elite: 0.15, cool: 0.08, vitality: 20 }, tome2: { xp: 0.1, cool: 0.08, vitality: 10 },
  worlds: { melee: 0.08, ranged: 0.08, stomach: 0.1, regen: 0.25 }, fest2: { scavenge: 0.18, token: 0.15 },
  // 村莊
  bounty3: { elite: 0.06, token: 0.05 }, bounty4: { elite: 0.1, melee: 0.05, ranged: 0.05 }, family: { price: 0.08, regen: 0.15, xp: 0.05 }, wan: { price: 0.05, token: 0.08 }, aucvip: { token: 0.1 }, alms1: { stomach: 0.06 }, alms2: { stomach: 0.1 }, alms3: { stomach: 0.15 }, quest2: { xp: 0.06, price: 0.05 }, gt1: { price: 0.04, scavenge: 0.05 }, gt2: { swift: 0.05, scavenge: 0.1 }, gt3: { melee: 0.08, ranged: 0.08, xp: 0.08 }, saga: { elite: 0.1, price: 0.08 }, stall: { price: 0.08, token: 0.06 }, story: { price: 0.08 }, raid: { guard: 0.05, regen: 0.15 }, raid2: { guard: 0.07, regen: 0.25 }, siege: { guard: 0.06, vitality: 10 }, invest: { price: 0.12 }, heart: { price: 0.1, regen: 0.15 }, bounty2: { elite: 0.12, token: 0.12 }, cross: { price: 0.06, scavenge: 0.06 },
  // 挑戰
  flame3: { stomach: 0.18 }, express3: { price: 0.06 }, cart2: { token: 0.08 }, // 紀念稱號：只給生活類加成
  pit2: { melee: 0.12, vitality: 15 }, weekly: { maze: 0.12, vitality: 12 }, td: { ranged: 0.07 }, rogue2: { ranged: 0.08, swift: 0.04 }, jackpot: { token: 0.1 }, fall: { regen: 0.15 }, alive: { guard: 0.07, swift: 0.03 },
};
/** 成就等級的永久加成，一級一級累加 */
export const RANK_PERKS: Partial<Record<TitleStat, number>>[] = [
  { vitality: 5 }, { scavenge: 0.03 }, { xp: 0.03 }, { slayer: 0.03 }, { stomach: 0.05 }, { melee: 0.03, ranged: 0.03 }, { guard: 0.02 }, { elite: 0.05 }, { vitality: 10 }, { melee: 0.04, ranged: 0.04, cool: 0.04 },
];
/** 冒險者之證的永久加成，升一級累加一項（E 到 S） */
export const CARD_PERKS: Partial<Record<TitleStat, number>>[] = [{}, { vitality: 5 }, { scavenge: 0.03 }, { price: 0.03 }, { elite: 0.04 }, { melee: 0.04, ranged: 0.04 }, { vitality: 10, cool: 0.05, elite: 0.04 }];
export const cardText = (i: number) => words(CARD_PERKS[i] ?? {});
const words = (o: Partial<Record<TitleStat, number>>) => Object.entries(o).map(([k, v]) => TEXT[k as TitleStat](v)).join('、');
export const rankText = (i: number) => words(RANK_PERKS[i] ?? {});
/** 目前累積的等級加成 */
export const rankSum = (lv: number) => { const o: Partial<Record<TitleStat, number>> = {}; for (const p of RANK_PERKS.slice(0, lv)) for (const [k, v] of Object.entries(p) as [TitleStat, number][]) o[k] = (o[k] ?? 0) + v; return words(o); };
export const titleText = (id: string) => words(TITLES[id] ?? {});
/** 配戴中的稱號加上成就等級 */
export const titleBonus = (s: SaveData, stat: string): number => {
  let v = s.codex.title ? TITLES[s.codex.title]?.[stat as TitleStat] ?? 0 : 0;
  for (let i = (s.codex.lv ?? 0) - 1; i >= 0; i--) v += RANK_PERKS[i]?.[stat as TitleStat] ?? 0;
  for (let i = s.adv?.rank ?? 0; i > 0; i--) v += CARD_PERKS[i][stat as TitleStat] ?? 0;
  return v;
};

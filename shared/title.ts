import type { SaveData } from './save.ts';

/** 稱號效果：只有配戴中的稱號生效；數值刻意低於天賦與套裝 */
const p = (v: number) => `${Math.round(v * 100)}%`;
const TEXT = {
  slayer: (v: number) => `對喪屍傷害 +${p(v)}`, elite: (v: number) => `對首領與大型敵人傷害 +${p(v)}`, maze: (v: number) => `地下迷宮內傷害 +${p(v)}`, stab: (v: number) => `背刺傷害 +${p(v)}`,
  melee: (v: number) => `近戰傷害 +${p(v)}`, ranged: (v: number) => `弓與槍械傷害 +${p(v)}`, guard: (v: number) => `受到的傷害 −${p(v)}`, cool: (v: number) => `職業技能冷卻 −${p(v)}`,
  vitality: (v: number) => `生命上限 +${v}`, regen: (v: number) => `自然回復 +${p(v)}`, stomach: (v: number) => `食物與水分消耗 −${p(v)}`, swift: (v: number) => `移動速度 +${p(v)}`, stealth: (v: number) => `潛行時被發現的距離 −${p(v)}`,
  xp: (v: number) => `獲得的經驗 +${p(v)}`, scavenge: (v: number) => `開新箱子時 +${p(v)} 機率多一份物資`, token: (v: number) => `擊倒敵人時 ${p(v)} 機率多得 1 代幣`, fish: (v: number) => `釣到魚時 ${p(v)} 機率多 1 條`,
  build: (v: number) => `建材消耗 −${p(v)}`, thrift: (v: number) => `製作時 +${p(v)} 機率不耗材料`, care: (v: number) => `+${p(v)} 機率不損耗工具與武器`, price: (v: number) => `村莊商店價格 −${p(v)}`,
};
export type TitleStat = keyof typeof TEXT;
/** 以成就代號對應 */
export const TITLES: Record<string, Partial<Record<TitleStat, number>>> = {
  kill2: { slayer: 0.05 }, kill3: { slayer: 0.1 }, stab: { stab: 0.2 }, boss: { elite: 0.08 }, titan: { elite: 0.12 },
  butcher: { swift: 0.04 }, realmfish: { fish: 0.2, scavenge: 0.05 }, snowbeast: { guard: 0.04, swift: 0.02 }, snowcamp: { regen: 0.15, stomach: 0.08 }, clown: { care: 0.15 }, foreman: { care: 0.1, vitality: 10 }, summon: { melee: 0.05, ranged: 0.05 }, summon3: { melee: 0.08, ranged: 0.08, guard: 0.05 }, ranch: { stomach: 0.08 }, meteor: { guard: 0.05 }, warden: { stealth: 0.15 }, kraken: { vitality: 12, regen: 0.1 }, sea: { fish: 0.6, token: 0.05 }, captain: { melee: 0.06, swift: 0.03 }, ringmaster: { swift: 0.05, stealth: 0.1 }, chimera: { elite: 0.08, vitality: 12 }, trip: { stomach: 0.08, regen: 0.1 }, dig: { token: 0.08, scavenge: 0.08 }, pit2: { melee: 0.1, vitality: 10 }, fate: { melee: 0.08, ranged: 0.08 }, study: { slayer: 0.04, xp: 0.04 }, power: { cool: 0.08 },
  event2: { scavenge: 0.1 }, lv20: { xp: 0.05, vitality: 10 }, horde2: { guard: 0.06 }, build: { build: 0.1 }, fish: { fish: 0.35 },
  maze1: { maze: 0.05 }, maze2: { maze: 0.1 }, winter: { stomach: 0.1 }, talent: { vitality: 15 }, loop: { xp: 0.08 }, weekly: { maze: 0.06, vitality: 10 },
  realm2: { elite: 0.1, vitality: 10 }, realmjob: { cool: 0.06, xp: 0.04 },
  worlds: { stomach: 0.06, regen: 0.2 }, fest2: { scavenge: 0.12, token: 0.08 }, item2: { scavenge: 0.12 }, legend: { thrift: 0.08, care: 0.08 }, jackpot: { token: 0.08 },
  story: { price: 0.05 }, raid: { guard: 0.04, regen: 0.15 }, siege: { guard: 0.05, vitality: 10 }, invest: { price: 0.08 },
};
export const titleText = (id: string) => Object.entries(TITLES[id] ?? {}).map(([k, v]) => TEXT[k as TitleStat](v)).join('、');
export const titleBonus = (s: SaveData, stat: string): number => (s.codex.title ? TITLES[s.codex.title]?.[stat as TitleStat] ?? 0 : 0);

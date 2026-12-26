import type { SaveData } from './save.ts';
import type { TalentStat } from './talent.ts';

/** 迷宮祝福：抵達傳送門時三選一，同一種可以疊加，離開迷宮就消失 */
export interface BoonDef { name: string; icon: string; max: number; /** 直接加到對應能力的數值 */ stat?: TalentStat; unit: number; text: (v: string) => string }
export const BOONS = {
  fury: { name: '狂怒', icon: '⚔️', max: 3, stat: 'melee', unit: 0.2, text: (v) => `近戰傷害 +${v}` },
  sharp: { name: '銳眼', icon: '🎯', max: 3, stat: 'ranged', unit: 0.2, text: (v) => `弓與槍械傷害 +${v}` },
  stone: { name: '石膚', icon: '🪨', max: 3, stat: 'guard', unit: 0.1, text: (v) => `受到的傷害 −${v}` },
  vigor: { name: '活力', icon: '❤️', max: 3, stat: 'vitality', unit: 25, text: (v) => `生命上限 +${v}` },
  gale: { name: '疾風', icon: '🌪️', max: 3, stat: 'swift', unit: 0.08, text: (v) => `移動速度 +${v}` },
  treasure: { name: '尋寶', icon: '🗝️', max: 2, stat: 'scavenge', unit: 0.35, text: (v) => `開新箱子時 ${v} 機率多一份物資` },
  drain: { name: '嗜血', icon: '🩸', max: 3, unit: 6, text: (v) => `每擊倒一隻敵人恢復 ${v} 生命` },
  deadly: { name: '致命', icon: '💥', max: 3, unit: 0.12, text: (v) => `${v} 機率造成雙倍傷害` },
  flame: { name: '烈焰', icon: '🔥', max: 3, unit: 0.2, text: (v) => `攻擊 ${v} 機率點燃敵人` },
  frost: { name: '寒霜', icon: '❄️', max: 3, unit: 0.25, text: (v) => `攻擊 ${v} 機率讓敵人變慢` },
  thorns: { name: '荊棘', icon: '🌵', max: 3, unit: 0.6, text: (v) => `被近身擊中時，反彈 ${v} 傷害` },
  greed: { name: '貪婪', icon: '🪙', max: 2, unit: 0.15, text: (v) => `擊倒敵人 ${v} 機率多得 1 金幣` },
  phoenix: { name: '不屈', icon: '🕊️', max: 1, unit: 0.5, text: (v) => `倒下時以 ${v} 生命復活一次` },
} satisfies Record<string, BoonDef>;
export type BoonId = keyof typeof BOONS;
export const BOON_IDS = Object.keys(BOONS) as BoonId[];
/** 這趟迷宮的祝福。deep：這趟到過最深的傳送門；offer：等待選擇的三個祝福；used：不屈已用掉 */
export interface Run { boons: Partial<Record<BoonId, number>>; deep: number; offer?: BoonId[]; used?: boolean; /** 在小村祈願過幾次 */ pray?: number; /** 在小村旅店好好休息過 */ rest?: 1 }
/** 無盡迷宮的安全區在第幾層；旅店增益的數值與有效到第幾層 */
export const HAMLET = 15;
export const RESTED = { to: 21, dmg: 0.12, guard: 0.06 };
export const rested = (s: SaveData) => !!s.maze?.run?.rest && s.maze.d > HAMLET && s.maze.d <= RESTED.to;

export const boonRank = (s: SaveData, id: BoonId) => s.maze?.run?.boons[id] ?? 0;
/** 祝福目前的數值；沒有則為 0 */
export const boon = (s: SaveData, id: BoonId) => BOONS[id].unit * boonRank(s, id);
/** 祝福對某項基本能力的加成 */
export function boonBonus(s: SaveData, stat: string): number {
  let sum = 0;
  for (const id of Object.keys(s.maze?.run?.boons ?? {}) as BoonId[]) if ((BOONS[id] as BoonDef).stat === stat) sum += boon(s, id);
  if (rested(s)) sum += stat === 'melee' || stat === 'ranged' ? RESTED.dmg : stat === 'guard' ? RESTED.guard : 0;
  return sum;
}
export function boonText(id: BoonId, rank: number): string {
  const v = BOONS[id].unit * rank;
  return BOONS[id].text(BOONS[id].unit >= 1 ? `${v}` : `${Math.round(v * 100)}%`);
}
/** 進入迷宮時重新開始，離開或倒下時清除 */
export const startRun = (s: SaveData) => { s.maze.run = { boons: {}, deep: 0 }; };
export const endRun = (s: SaveData) => { delete s.maze.run; };

/** 抵達傳送門樓層：走樓梯來的，每座更深的傳送門給一次選擇；由傳送門直達的只記錄深度 */
export function reachGate(s: SaveData, d: number, walked: boolean, r: () => number = Math.random): boolean {
  const run = s.maze.run ??= { boons: {}, deep: 0 };
  if (d <= run.deep) return false;
  run.deep = d;
  return walked && offerBoons(s, r);
}
/** 出現三選一；not 為剛換掉、不會立刻再抽到的祝福 */
export function offerBoons(s: SaveData, r: () => number = Math.random, not?: BoonId): boolean {
  const run = s.maze.run!, pool = BOON_IDS.filter((id) => boonRank(s, id) < BOONS[id].max && id !== not);
  if (!pool.length) return false;
  run.offer = [];
  while (run.offer.length < 3 && pool.length) run.offer.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return true;
}
export function takeBoon(s: SaveData, id: BoonId): boolean {
  const run = s.maze.run;
  if (!run?.offer?.includes(id)) return false;
  run.boons[id] = boonRank(s, id) + 1;
  if (id === 'vigor') s.player.hp += BOONS.vigor.unit;
  delete run.offer;
  return true;
}
/** 倒下時使用「不屈」；回傳是否復活 */
export function useRevive(s: SaveData, maxHp: number): boolean {
  const run = s.maze.run;
  if (!run?.boons.phoenix || run.used) return false;
  run.used = true; s.player.hp = Math.round(maxHp * BOONS.phoenix.unit);
  s.player.food = Math.max(s.player.food, 20); s.player.water = Math.max(s.player.water, 20);
  return true;
}
export function validRun(x: unknown): boolean {
  const r = x as Run, own = (id: string): id is BoonId => Object.hasOwn(BOONS, id);
  return typeof r === 'object' && r !== null && typeof r.boons === 'object' && r.boons !== null
    && Object.entries(r.boons).every(([id, n]) => own(id) && Number.isInteger(n) && n >= 1 && n <= BOONS[id].max)
    && Number.isInteger(r.deep) && r.deep >= 0 && r.deep <= 9999 && (r.used === undefined || typeof r.used === 'boolean') && (r.pray === undefined || r.pray === 1 || r.pray === 2) && (r.rest === undefined || r.rest === 1)
    && (r.offer === undefined || (Array.isArray(r.offer) && r.offer.length > 0 && r.offer.length <= 3 && r.offer.every((id) => typeof id === 'string' && own(id))));
}

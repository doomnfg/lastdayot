import { hash } from './worldgen.ts';

/** 野外的菁英怪：普通敵人偶爾帶著特殊能力出現，更強、掉落也更好 */
export type EliteId = 'split' | 'thorns' | 'summon' | 'ward' | 'blast' | 'blink';
export const ELITES: Record<EliteId, { icon: string; name: string; text: string; color: string }> = {
  split: { icon: '🧫', name: '分裂', text: '倒下時分成兩隻小的', color: '#9be06a' },
  thorns: { icon: '🌵', name: '反傷', text: '近戰打中時會刺傷你，改用遠程或陷阱', color: '#e0a05a' },
  summon: { icon: '📯', name: '召喚', text: '戰鬥中不斷叫來同伴，盡快打倒', color: '#c08aff' },
  ward: { icon: '🛡️', name: '護盾', text: '每隔一段時間張開護盾，等光圈消失再打', color: '#7ad0ff' },
  blast: { icon: '💣', name: '爆裂', text: '倒下後一秒爆炸，打倒後快退開', color: '#ff7a4a' },
  blink: { icon: '🌀', name: '閃現', text: '會瞬間移動到你身邊', color: '#ff8ad8' },
};
export const ELITE_IDS = Object.keys(ELITES) as EliteId[];
export const ELITE = {
  lv: 4, chance: 0.07, max: 2, hp: 3, dmg: 1.2, size: 1.18, /** 掉落抽幾次 */ drop: 3,
  thorns: 0.08, thornsMax: 0.05, summon: { every: 11, n: 2, max: 4 }, ward: { every: 10, sec: 3.2, take: 0.2 }, blast: { sec: 1.1, r: 3.2, dmg: 1.8 }, blink: { every: 7, tell: 0.5, min: 3, max: 12 }, split: 0.35,
};
/** 這隻敵人的能力；不是菁英時回傳空陣列。只看區域種子與編號，重新載入結果相同 */
export function eliteOf(seed: number, id: string, lv: number, tier: number): EliteId[] {
  if (lv < ELITE.lv) return [];
  const h = (k: string) => (hash(`elite${seed}:${id}:${k}`) >>> 0) / 2 ** 32;
  if (h('on') >= ELITE.chance * (1 + tier * 0.25)) return [];
  const a = ELITE_IDS[Math.floor(h('a') * ELITE_IDS.length)], rest = ELITE_IDS.filter((x) => x !== a);
  return tier >= 2 && h('two') < 0.6 ? [a, rest[Math.floor(h('b') * rest.length)]] : [a];
}
/** 額外掉落：依等級的代幣，與各種稀有物的機率 */
export const eliteToken = (lv: number, n: number) => Math.round((3 + lv * 0.15) * (1 + (n - 1) * 0.5));
export const ELITE_LOOT = { gem: 0.2, blueprint: 0.25, rare: 0.1, curio: 0.12 };

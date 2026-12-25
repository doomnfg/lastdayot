import { below } from './cellar.ts';
import { wear } from './inventory.ts';
import type { SaveData } from './save.ts';
import { EXTREMES, nextExtreme, outdoor, quakeIn, weatherIn } from './weather.ts';
import type { Extreme } from './weather.ts';
import type { ZoneId } from './zones.ts';
import { buildHp } from './rules.ts';

/** 各地圖有屋頂的範圍 [左, 上, 右, 下]；避難所以自己鋪的地板為準 */
export const SHELTER: Partial<Record<ZoneId, [number, number, number, number][]>> = {
  snowcamp: [[-29, -10, -19, 0], [19, -10, 29, 0], [-29, 12, -19, 22], [19, 12, 29, 22], [-13, -38, 13, -21]],
  gas: [[-10, -18, 10, -6]], hospital: [[-20, -28, 20, 0]], base: [[-24, -29.2, 24, -2]], mall: [[-28, -32, 28, 8]], prison: [[-31, -33, 31, 4]],
  harbor: [[12, -35, 36, -13], [12, -7, 36, 13]], village: [[-99, -99, 99, 99]], funpark: [[-30, -31, -8, -12], [8, -31, 30, -9]],
};
export const sheltered = (z: ZoneId, x: number, y: number) => !outdoor(z) || !!SHELTER[z]?.some(([a, b, c, d]) => x > a && x < c && y > b && y < d);
/** 戴著防毒面具 */
export const masked = (s: SaveData) => s.equip[0]?.id === 'gas_mask' || s.equip[1]?.id === 'hazmat';
/** 目前影響玩家的極端天氣；在室內或戴著面具（寒流除外）就不受影響 */
export function exposed(s: SaveData, roof: boolean): 'acid' | 'sand' | 'freeze' | null {
  const w = weatherIn(s.player.zone, s.time);
  return (w === 'acid' || w === 'sand' || w === 'freeze') && !roof && !(w !== 'freeze' && masked(s)) ? w : null;
}
/** 酸雨每分鐘扣的生命（最低剩 ACID_MIN）與沙塵暴額外流失的水分、體力恢復以外的影響 */
export const ACID_HP = 0.22, ACID_MIN = 10, SAND_WATER = 0.06;
/** 推進極端天氣的影響；acc 累積到一定程度時磨損防具 */
export function tickExtreme(s: SaveData, min: number, roof: boolean, roll = Math.random) {
  const e = exposed(s, roof), p = s.player;
  if (e === 'acid') {
    if (p.hp > ACID_MIN) p.hp = Math.max(ACID_MIN, p.hp - ACID_HP * min);
    if (roll() < min / 25) for (const i of [0, 1, 2]) wear(s.equip, i);
  } else if (e === 'sand') p.water = Math.max(0, p.water - SAND_WATER * min);
  if (masked(s) && ['acid', 'sand'].includes(weatherIn(p.zone, s.time)) && !roof && roll() < min / 12) wear(s.equip, s.equip[0]?.id === 'gas_mask' ? 0 : 1);
}
export interface Quake { at: number; hurt: number; ore: number }
/** 補上從上次檢查到現在發生的地震：避難所的建築受損、裂縫露出礦石。睡覺或外出時也會發生 */
export function runQuake(s: SaveData, roll = Math.random): Quake | null {
  const from = s.quake ?? s.time, at = quakeIn(from, s.time);
  s.quake = s.time;
  if (at === null) return null;
  let hurt = 0;
  for (const b of s.builds) {
    if (b.t === 'floor' || b.t === 'cellar' || below(b.x)) continue;
    // 越高級越耐震，木造的損失最多；地震不會直接震垮建築
    const max = buildHp(b), lose = max * [0.3, 0.12, 0.06][b.tier] * (0.7 + roll() * 0.6);
    const hp = Math.max(1, Math.round(b.hp - lose)); if (hp < b.hp) { b.hp = hp; hurt++; }
  }
  const ore = 8 + Math.floor(roll() * 9);
  s.bags.push({ id: s.nextId++, zone: 'home', x: -20 + roll() * 40, z: 25.5, items: [{ id: 'iron_ore', n: ore }, { id: 'stone', n: 12 }, ...(roll() < 0.3 ? [{ id: 'topaz1' as const, n: 1 }] : [])], corpse: false });
  return { at, hurt, ore };
}
/** 一天內的極端天氣預警 */
export function warning(s: SaveData): { k: Extreme; at: number; on: boolean; text: string } | null {
  const n = nextExtreme(s.time);
  if (!n || n.at - s.time > 1440) return null;
  return { ...n, on: s.time >= n.at, text: EXTREMES[n.k].ready };
}

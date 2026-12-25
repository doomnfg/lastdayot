import { rng, hash } from './worldgen.ts';
import type { EnemyType } from './zones.ts';

/** 怪物屋：迷宮裡擺著寶箱的房間，走進去出入口就會封死，清光兩波怪物才能開箱 */
export interface Den { x: number; z: number; /** 房間邊長的一半 */ r: number; /** 會被封住的通道，尺寸為一整格 */ gates: { x: number; z: number }[] }
export const DEN = { odds: 0.16, waves: 2, from: 2, token: 6 };
/** 清空後記在樓層的 gone 裡 */
export const DEN_KEY = 'den';
export const denBox = (id: string) => id.startsWith('den');
/** 這一層有沒有怪物屋；傳送門、怪物廣場與商人樓層由呼叫端排除 */
export const denAt = (seed: number, d: number) => d >= DEN.from && rng((seed ^ hash(`den${d}`)) >>> 0)() < DEN.odds;
const POOL: [EnemyType, number, number][] = [['walker', 1, 7], ['crawler', 1, 5], ['runner', 2, 6], ['bloater', 3, 2], ['stalker', 5, 3], ['soldier', 6, 4], ['breaker', 7, 2]];
/** 一波的敵人；愈深愈多，第二波最後加一隻大型怪物 */
export function denWave(d: number, wave: number, r: () => number = Math.random): EnemyType[] {
  const pool = POOL.filter((p) => p[1] <= d), sum = pool.reduce((a, p) => a + p[2], 0), n = Math.min(12, 5 + Math.floor(d / 3)) + wave;
  const out = Array.from({ length: n }, () => { let k = r() * sum; return (pool.find((p) => (k -= p[2]) < 0) ?? pool[0])[0]; });
  if (wave === DEN.waves - 1 && d >= 4) out[0] = d >= 10 ? 'brute' : 'breaker';
  return out;
}
export const denToken = (d: number) => DEN.token + d;

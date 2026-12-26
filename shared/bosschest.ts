// 首領寶箱：首領的掉落物裝進寶箱，從空中落在倒下的位置，不直接進背包。
import { blessBonus } from './bless.ts';
import { bondBonus } from './bond.ts';
import { addStack } from './inventory.ts';
import { bagHere } from './maze.ts';
import type { ItemId } from './items.ts';
import type { Slot, Stack } from './inventory.ts';
import type { Bag, SaveData } from './save.ts';
import { isBoss, type EnemyType, type ZoneId } from './zones.ts';

/** 這隻敵人的掉落要不要裝進寶箱；臨時角色的挑戰模式與首領連戰、世界首領維持原樣 */
export const chestFrom = (s: SaveData, t: EnemyType) => isBoss(t) && !s.mode && !s.rush && !s.arena && !s.visit && s.week === undefined;
/** 放進寶箱；放不下就加格子，獎勵不會消失 */
export function stow(box: Slot[], st: Stack) {
  let left = st.n;
  while ((left = addStack(box, { ...st, n: left }, Infinity)) > 0) box.push(null);
}
/** 寶箱品質：依擊倒時間、受傷次數與打壞的部位計分 */
export type Quality = 0 | 1 | 2 | 3;
export const QUALITY: { name: string; icon: string; color: string }[] = [{ name: '銅', icon: '🥉', color: '#d08a55' }, { name: '銀', icon: '🥈', color: '#dfe9f2' }, { name: '金', icon: '🥇', color: '#ffd24a' }, { name: '彩', icon: '🌈', color: '#ff9af0' }];
export const GRADE = { sec: [60, 120, 240], hurts: [0, 3, 8], parts: 2, need: [3, 5, 7] };
export interface Score { sec: number; hurts: number; /** 打壞的部位 */ parts: number; /** 從滿血打起 */ full: boolean }
const step = (n: number, at: number[]) => { const i = at.findIndex((x) => n <= x); return i < 0 ? 0 : 3 - i; };
/** 各項得分：時間、受傷、部位 */
export const scoreOf = (x: Score) => [step(x.sec, GRADE.sec), step(x.hurts, GRADE.hurts), Math.min(GRADE.parts, x.parts)] as const;
/** more：點金聖甲蟲額外加的分數 */
export function gradeOf(x: Score, more = 0): Quality {
  const n = scoreOf(x).reduce((a, b) => a + b, more), q = GRADE.need.filter((need) => n >= need).length;
  return (x.full ? q : Math.min(1, q)) as Quality;
}
const GEMS = ['ruby', 'sapphire', 'emerald', 'topaz', 'amethyst'] as const;
/** 品質多給的獎勵 */
export function chestBonus(q: Quality, level: number, r: () => number = Math.random): [ItemId, number][] {
  if (!q) return [];
  const gem = (tier: 1 | 2) => [`${GEMS[Math.floor(r() * GEMS.length)]}${tier}` as ItemId, 1] as [ItemId, number];
  if (q === 1) return [['token', 8 + Math.round(level / 2)], gem(1)];
  if (q === 2) return [['token', 20 + level], gem(level >= 12 ? 2 : 1), ['blueprint', 1]];
  return [['token', 45 + level * 2], gem(2), gem(1), ['skill_book', 1], ['blueprint', 2], ...(level >= 12 ? [['titan_bar', 3] as [ItemId, number]] : [])];
}
/** 荷官的信物與幸運祝福：多一份物資 */
export const extraChest = (s: SaveData, r: () => number = Math.random): [ItemId, number][] => (r() < bondBonus(s, 'chest') + blessBonus(s, 'fortune') ? chestBonus(1, s.player.level, r) : []);
/** 把首領的掉落變成地圖上的寶箱；沒有東西就不放 */
export function putChest(s: SaveData, from: EnemyType, items: Slot[], x: number, z: number, q?: Quality): Bag | null {
  const got = items.filter(Boolean);
  if (!got.length) return null;
  const b: Bag = { id: s.nextId++, zone: s.player.zone, x, z, items: got, corpse: false, prize: 1, from, ...(q === undefined ? {} : { q }), ...(s.player.zone === 'maze' ? { d: s.maze.d } : s.player.zone === 'realm' ? { d: s.realm!.now!.d } : {}) };
  s.bags.push(b);
  return b;
}
/** 離開後就回不去的地方 */
const ONE_WAY: ZoneId[] = ['realm', 'abyss', 'maze', 'festhall'];
/** 沒撿的首領寶箱送回避難所；all 表示連目前所在的房間也算。回傳送回幾個 */
export function sendChests(s: SaveData, all = false): number {
  const left = s.bags.filter((b) => b.from && ONE_WAY.includes(b.zone) && (all || !bagHere(s, b)) && b.items.some(Boolean));
  left.forEach((b, i) => { delete b.d; Object.assign(b, { zone: 'home', x: -3 + (i % 6) * 1.2, z: 23 }); });
  return left.length;
}

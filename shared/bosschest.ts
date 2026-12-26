// 首領寶箱：首領的掉落物裝進寶箱，從空中落在倒下的位置，不直接進背包。
import { addStack } from './inventory.ts';
import { bagHere } from './maze.ts';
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
/** 把首領的掉落變成地圖上的寶箱；沒有東西就不放 */
export function putChest(s: SaveData, from: EnemyType, items: Slot[], x: number, z: number): Bag | null {
  const got = items.filter(Boolean);
  if (!got.length) return null;
  const b: Bag = { id: s.nextId++, zone: s.player.zone, x, z, items: got, corpse: false, prize: 1, from, ...(s.player.zone === 'maze' ? { d: s.maze.d } : s.player.zone === 'realm' ? { d: s.realm!.now!.d } : {}) };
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

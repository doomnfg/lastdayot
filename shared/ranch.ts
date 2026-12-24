import type { Slot } from './inventory.ts';
import { addItem, count, removeItem } from './inventory.ts';
import type { Building, SaveData, ZoneState } from './save.ts';
import { pay, putStores, stock } from './stock.ts';
import type { ZoneId } from './zones.ts';

/** 牧場：引誘野生動物住進畜欄，吃飼料、定期產出並繁殖 */
export type HerdId = 'hen' | 'goat' | 'sheep' | 'pig';
export interface Beast { k: HerdId; /** 年齡，小時 */ age: number; /** 距離下次產出累積的小時 */ prog: number }
export interface HerdDef { name: string; icon: string; /** 引誘需要餵幾次 */ need: number; /** 產物；豬沒有產物，但肉最多 */ out?: string; every: number; n: number; meat: [string, number][]; /** 模型大小與走動速度 */ speed: number }
export const HERD: Record<HerdId, HerdDef> = {
  hen: { name: '雞', icon: '🐔', need: 2, out: 'egg', every: 8, n: 1, meat: [['raw_meat', 1]], speed: 1.1 },
  goat: { name: '山羊', icon: '🐐', need: 3, out: 'milk', every: 12, n: 1, meat: [['raw_meat', 3], ['hide', 1]], speed: 0.9 },
  sheep: { name: '綿羊', icon: '🐑', need: 3, out: 'wool', every: 16, n: 2, meat: [['raw_meat', 3], ['wool', 1]], speed: 0.8 },
  pig: { name: '豬', icon: '🐖', need: 3, every: 0, n: 0, meat: [['raw_meat', 7], ['hide', 2]], speed: 0.8 },
};
export const HERD_IDS = Object.keys(HERD) as HerdId[];
/** 一座畜欄的隻數、飼料上限、長大所需小時與繁殖條件 */
export const PEN = { cap: 6, feed: 80, adult: 48, breedFeed: 12, breedGap: 24 * 60, /** 每隻每小時吃的飼料 */ eat: 0.125 };
/** 飼料與份量；也是引誘時可以用的食物（纖維除外） */
export const FEED: Record<string, number> = { fiber: 1, seeds: 1, wheat: 3, carrot: 3, cabbage: 3, potato: 3, corn: 4, pumpkin: 6 };
export const BAITS = Object.keys(FEED).filter((id) => id !== 'fiber');

export const pens = (s: SaveData) => s.builds.filter((b) => b.t === 'pen');
export const openPen = (s: SaveData) => pens(s).find((b) => (b.herd?.length ?? 0) < PEN.cap);
/** 野生動物出沒的地方 */
const WILD: Partial<Record<ZoneId, HerdId[]>> = { forest: ['hen', 'pig', 'goat'], quarry: ['goat', 'sheep'], gas: ['hen', 'sheep'], island: ['goat', 'hen'], harbor: ['hen'] };
export const wildIn = (z: ZoneId) => WILD[z] ?? [];
/** 這次重生出現的動物；帶走的不再出現 */
export const wildHere = (z: ZoneId, st: Pick<ZoneState, 'gone'>) => wildIn(z).map((k, i) => ({ id: `wild${i}`, k })).filter((w) => !st.gone.includes(w.id));

/** 餵野生動物一次；成功時扣一份食物 */
export function lure(s: SaveData): string | null {
  if (!openPen(s)) return pens(s).length ? '畜欄滿了，沒有地方養' : '先在避難所蓋一座畜欄';
  const id = BAITS.find((x) => count(s.inv, x));
  if (!id) return '需要作物或種子才能引誘';
  removeItem(s.inv, id, 1);
  return null;
}
/** 把動物送進有空位的畜欄 */
export function settle(s: SaveData, k: HerdId): boolean {
  const b = openPen(s);
  if (!b) return false;
  runPen(s, b);
  (b.herd ??= []).push({ k, age: PEN.adult, prog: 0 });
  s.stats.built[`herd_${k}`] = (s.stats.built[`herd_${k}`] ?? 0) + 1;
  return true;
}
/** 補算到目前時間；離家與睡覺期間照常進食與產出，回傳是否有變動 */
export function runPen(s: SaveData, b: Building): boolean {
  const from = b.last ?? s.time, hours = Math.floor((s.time - from) / 60);
  if (!b.herd?.length) { b.last = s.time; return false; }
  if (hours < 1) { b.last ??= s.time; return false; }
  b.last = from + hours * 60;
  for (let h = 0; h < Math.min(hours, 24 * 30); h++) for (const a of b.herd) {
    if ((b.feed ?? 0) < PEN.eat) break;
    b.feed = Math.max(0, b.feed! - PEN.eat); a.age++;
    const d = HERD[a.k];
    if (!d.out || a.age <= PEN.adult || ++a.prog < d.every) continue;
    // 先放畜欄的格子，滿了改放儲物箱；都放不下就留著，下一小時再試
    const left = putStores(s, d.out, addItem(b.box!, d.out, d.n));
    if (left < d.n) { a.prog = 0; s.stats.crafted[d.out] = (s.stats.crafted[d.out] ?? 0) + d.n - left; } else a.prog = d.every - 1;
  }
  return true;
}
export const runRanch = (s: SaveData) => pens(s).filter((b) => runPen(s, b));
/** 加飼料，最多加到滿；回傳加了多少份 */
export function addFeed(s: SaveData, b: Building, id: string): number | string {
  const v = FEED[id], room = PEN.feed - (b.feed ?? 0), n = v ? Math.min(stock(s, id), Math.floor(room / v), 20) : 0;
  if (!v) return '這個不能當飼料';
  if (room < v) return '飼料已經滿了';
  if (n < 1 || !pay(s, { [id]: n })) return '沒有這種飼料';
  runPen(s, b); b.feed = Math.min(PEN.feed, (b.feed ?? 0) + n * v);
  return n * v;
}
export const adults = (b: Building, k: HerdId) => (b.herd ?? []).filter((a) => a.k === k && a.age >= PEN.adult).length;
/** 不能繁殖的原因；可以時為 null */
export function breedLock(s: SaveData, b: Building, k: HerdId): string | null {
  if (adults(b, k) < 2) return `需要兩隻成年的${HERD[k].name}`;
  if ((b.herd?.length ?? 0) >= PEN.cap) return '畜欄滿了';
  if (b.bred && s.time < b.bred + PEN.breedGap) return `還要等 ${Math.ceil((b.bred + PEN.breedGap - s.time) / 60)} 小時`;
  if ((b.feed ?? 0) < PEN.breedFeed) return `飼料需要 ${PEN.breedFeed} 份`;
  return null;
}
export function breed(s: SaveData, b: Building, k: HerdId): string | null {
  const err = breedLock(s, b, k);
  if (err) return err;
  b.feed! -= PEN.breedFeed; b.bred = Math.round(s.time); b.herd!.push({ k, age: 0, prog: 0 });
  return null;
}
/** 宰殺一隻；幼崽不能宰 */
export function butcher(b: Building, i: number): [string, number][] | string {
  const a = b.herd?.[i];
  if (!a) return '沒有這隻動物';
  if (a.age < PEN.adult) return '還沒長大';
  b.herd!.splice(i, 1);
  return HERD[a.k].meat;
}
const num = (x: unknown, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= hi;
export const validPen = (b: { t: unknown; herd?: unknown; feed?: unknown; bred?: unknown }) =>
  (b.herd === undefined && b.feed === undefined && b.bred === undefined) || (b.t === 'pen' && (b.feed === undefined || num(b.feed, PEN.feed)) && (b.bred === undefined || num(b.bred, 1e9))
    && (b.herd === undefined || (Array.isArray(b.herd) && b.herd.length <= PEN.cap && b.herd.every((a: Beast) => typeof a === 'object' && a !== null && Object.hasOwn(HERD, a.k) && num(a.age, 1e7) && num(a.prog, 1000)))));
export const penBox = (): Slot[] => Array(8).fill(null);

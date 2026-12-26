import { FX } from './affix.ts';
import type { Worker } from './crew.ts';
import { CLV, crewLv, crewMul, hasPerk } from './crewlv.ts';
import { armorVal } from './forge.ts';
import { bornArm, bornHp, bornGuard, KIN, kinOf } from './beast.ts';
import type { Slot, Stack } from './inventory.ts';
import { count, removeItem } from './inventory.ts';
import { EQUIP_LENS, EQUIP_ORDER, HANDS, item, RIGHT } from './items.ts';
import { weaponOf } from './mods.ts';
import { guardOf } from './rules.ts';
import type { SaveData } from './save.ts';
import { payStores, stores } from './stock.ts';

/** 守衛可以更換的部位：武器、頭、身、手、腳；格子編號與玩家的裝備欄相同 */
export const CREW_SLOTS = [RIGHT, 0, 1, HANDS, 2];
/** 守衛的耐打程度：血量、倒下後恢復的秒數、脫離戰鬥多久開始回血與每秒回復量 */
export const TOUGH = { hp: 100, lv: 5, down: 20, calm: 6, regen: 3 };
/** 出手間隔：比玩家慢一些；近戰與遠程各有下限，才不會幾秒就打光箱子裡的子彈 */
const PACE = { mul: 1.35, near: 0.45, far: 0.4 }, REACH = 14;

export const gearOf = (w: Worker): Slot[] => EQUIP_ORDER.map((_, i) => w.gear?.[i] ?? null);
export function canWear(id: string, i: number): boolean {
  const d = item(id);
  return i === RIGHT ? !!d.weapon && (d.equip ?? 'right') === 'right' : CREW_SLOTS.includes(i) && d.equip === EQUIP_ORDER[i];
}
export const crewHp = (s: SaveData, w?: Worker) => Math.round((TOUGH.hp + s.player.level * TOUGH.lv + (w ? (crewLv(w) - 1) * CLV.hp : 0)) * (w && hasPerk(w, 'iron') ? 1.4 : 1) * (w ? bornHp(w) : 1));
/** 防具減傷比例，算法與玩家相同 */
export const crewGuard = (w: Worker) => Math.min(0.85, guardOf(gearOf(w)) + (hasPerk(w, 'iron') ? 0.12 : 0) + bornGuard(w));
/** 專長「神射手」 */
export const SHARP = { range: 3, cd: 0.85 };
export interface Arm { id: string; dmg: number; range: number; cd: number; ammo?: string; pellets: number; spread: number; /** 詞綴與附魔 */ marks: string[] }
/** 手上武器的戰鬥數值；沒有配發武器時回傳 null，使用自備的弓 */
export function crewArm(w: Worker): Arm | null {
  const st = w.gear?.[RIGHT], x = st && weaponOf(st);
  if (!st || !x) { const k = kinOf(w), own = k && KIN[k].arm; if (!own) return null; return { id: own.id, dmg: own.dmg * (w.sp === 'guard' ? 1.5 : 1) * crewMul(w), range: 1.6, cd: own.cd, pellets: 1, spread: 0, marks: [] }; }
  const sharp = hasPerk(w, 'sharp'), born = bornArm(w, !!x.ammo);
  return { id: st.id, dmg: x.dmg * born.dmg * (w.sp === 'guard' ? 1.5 : 1) * crewMul(w), range: Math.min(REACH, x.range) + (sharp && x.ammo ? SHARP.range : 0) + born.range, cd: born.cd * (sharp ? SHARP.cd : 1) * Math.max(x.ammo ? PACE.far : PACE.near, x.cd * PACE.mul), ammo: x.ammo, pellets: x.pellets ?? 1, spread: x.spread ?? 0, marks: [...(st.a ?? []), ...(st.e ? [`e:${st.e}`] : [])] };
}

/** 開一槍：從儲物箱扣一發（同行時 bag 為 true，改用你背包裡的），「省彈」有機率不扣。箱子裡沒有子彈時回傳 false */
export function spendAmmo(s: SaveData, a: Arm, roll = Math.random(), bag = false): boolean {
  if (!a.ammo) return true;
  if (bag) return count(s.inv, a.ammo) > 0 && ((a.marks.includes('thrift') && roll < FX.thrift) || removeItem(s.inv, a.ammo, 1));
  if (a.marks.includes('thrift') && roll < FX.thrift) return stores(s).some((x) => count(x.slots, a.ammo!) > 0);
  return payStores(s, { [a.ammo]: 1 });
}
/** 可以交給守衛的裝備：背包與儲物箱裡沒有鎖定的，好的排前面 */
export interface Pick { /** 0 為背包，其後依序為儲物箱 */ from: number; i: number; st: Stack }
const places = (s: SaveData): Slot[][] => [s.inv, ...stores(s).map((x) => x.slots)];
const worth = (st: Stack, i: number) => { if (i !== RIGHT) return armorVal(st); const w = weaponOf(st)!; return w.dmg * (w.pellets ?? 1) / w.cd; };
export const picks = (s: SaveData, i: number): Pick[] => places(s).flatMap((l, from) => l.flatMap((st, k) => (st && st.n === 1 && !st.k && canWear(st.id, i) ? [{ from, i: k, st }] : [])))
  .sort((a, b) => worth(b.st, i) - worth(a.st, i));
/** 換上裝備；換下來的放回同一格 */
export function giveGear(s: SaveData, w: Worker, i: number, from: number, k: number): string | null {
  const l = places(s)[from], st = l?.[k];
  if (w.trip) return '出門中，回來才能換裝';
  if (!st || st.n !== 1 || st.k || !canWear(st.id, i)) return '這件裝備不能使用';
  const g = gearOf(w); l[k] = g[i]; g[i] = st; w.gear = g;
  return null;
}
/** 收回裝備：先放背包，再放儲物箱 */
export function takeGear(s: SaveData, w: Worker, i: number): string | null {
  const g = gearOf(w), st = g[i];
  if (!st) return null;
  const l = places(s).find((x) => x.includes(null));
  if (!l) return '背包與儲物箱都滿了';
  l[l.indexOf(null)] = st; g[i] = null;
  if (g.some(Boolean)) w.gear = g; else delete w.gear;
  return null;
}
/** 請離前收回全部裝備 */
export function stripGear(s: SaveData, w: Worker): string | null {
  for (const i of CREW_SLOTS) { const err = takeGear(s, w, i); if (err) return err; }
  return null;
}
export const validGear = (g: unknown, slot: (x: unknown) => boolean) => g === undefined
  || Array.isArray(g) && g.length > 4 && EQUIP_LENS.includes(g.length) && g.every((x, i) => x === null || slot(x) && x.n === 1 && canWear(x.id, i));

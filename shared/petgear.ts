import type { Pet, PetKind } from './events.ts';
import { addItem, count, giveItem, maxStack } from './inventory.ts';
import type { Slot } from './inventory.ts';
import { isItem, item, ITEMS } from './items.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { snapshot, sources } from './stock.ts';
import type { EnemyType } from './zones.ts';

/** 寵物裝備：數值與外觀寫在 items.ts 的 pet 欄位，規則、面板與模型都讀同一份 */
export type PetSlot = 'armor' | 'collar';
export interface PetWear {
  slot: PetSlot;
  /** 減傷、生命、傷害、移動速度的比例 */
  cut?: number; hp?: number; dmg?: number; speed?: number;
  /** 自然恢復的倍率 */
  regen?: number;
  /** 主人生命偏低時替主人分擔的傷害比例 */
  ward?: number;
  /** 把近身受到的傷害反彈回去的比例 */
  thorn?: number;
  /** 受到火焰敵人傷害時再減少的比例 */
  fire?: number;
  /** 被冰系敵人打中不會變慢 */
  warm?: true;
  /** 只有這些種類能穿；沒寫就都可以 */
  only?: PetKind[];
  /** 外觀：主色、飾邊與樣式 */
  look: { c: string; d: string; style: 'plain' | 'plate' | 'fur' | 'ember' | 'scale' };
}
/** 主人生命低於這個比例時，守護項圈開始分擔；冰系敵人讓寵物變慢的幅度與秒數 */
export const WARD_BELOW = 0.3, PET_CHILL = { slow: 0.3, sec: 2 };
export const PET_SLOTS: PetSlot[] = ['armor', 'collar'];
export const PET_SLOT_NAME: Record<PetSlot, string> = { armor: '防具', collar: '項圈' };
const FIELD = { armor: 'gear', collar: 'collar' } as const;
export const wearOf = (id: unknown): PetWear | undefined => (isItem(id) ? item(id).pet : undefined);
export const PET_WEARS = (Object.keys(ITEMS) as ItemId[]).filter((id) => wearOf(id));
export const wornBy = (p: Pick<Pet, 'gear' | 'collar'> | undefined, slot: PetSlot): ItemId | undefined => p?.[FIELD[slot]];
export const validWorn = (p: Pet) => PET_SLOTS.every((k) => { const id: unknown = p[FIELD[k]]; return id === undefined || wearOf(id)?.slot === k; });
type Sum = 'cut' | 'hp' | 'dmg' | 'speed' | 'ward' | 'thorn' | 'fire';
/** 兩格裝備的數值相加 */
export const petSum = (p: Pick<Pet, 'gear' | 'collar'> | undefined, k: Sum) => PET_SLOTS.reduce((a, s) => a + (wearOf(wornBy(p, s))?.[k] ?? 0), 0);
export const petRegen = (p: Pet) => PET_SLOTS.reduce((a, s) => a * (wearOf(wornBy(p, s))?.regen ?? 1), 1);
export const petWarm = (p: Pet) => PET_SLOTS.some((s) => wearOf(wornBy(p, s))?.warm);
export const canWear = (p: Pick<Pet, 'kind'>, id: string) => { const w = wearOf(id); return !!w && (!w.only || w.only.includes(p.kind ?? 'dog')); };
const pct = (n: number) => `${Math.round(n * 100)}%`;
export function wearText(id: string): string {
  const w = wearOf(id); if (!w) return '';
  return [w.cut && `受到的傷害 −${pct(w.cut)}`, w.hp && `生命 +${pct(w.hp)}`, w.dmg && `攻擊 +${pct(w.dmg)}`, w.speed && `移動速度 +${pct(w.speed)}`, w.regen && `自然恢復 ×${w.regen}`, w.ward && `主人生命低於 ${pct(WARD_BELOW)} 時分擔 ${pct(w.ward)} 傷害，自己不會因此倒下`, w.thorn && `反彈 ${pct(w.thorn)} 近身傷害`, w.fire && `受火焰敵人的傷害再 −${pct(w.fire)}`, w.warm && '被冰系敵人打中不會變慢'].filter(Boolean).join('・');
}
/** 背包與手邊箱櫃裡，這隻寵物這一格能穿的裝備 */
export const wearChoices = (s: SaveData, p: Pet, slot: PetSlot): { id: ItemId; n: number }[] => PET_WEARS.filter((id) => wearOf(id)!.slot === slot && canWear(p, id)).map((id) => ({ id, n: sources(s).reduce((a, l) => a + count(l, id), 0) })).filter((x) => x.n > 0);
/** 穿上一件；from 為指定的格子，沒指定時從背包與箱櫃找。換下的回背包，放不下就全部不變 */
export function wearPet(s: SaveData, id: string, from?: { list: Slot[]; i: number }): string | null {
  const p = s.pet, w = wearOf(id); if (!p) return '沒有寵物'; if (!w || !isItem(id)) return '這不是寵物的裝備'; if (!canWear(p, id)) return '這隻寵物不能穿';
  const f = FIELD[w.slot], old = p[f]; if (old === id) return '已經穿著了';
  const list = from?.list ?? sources(s).find((l) => count(l, id)), i = from?.i ?? list?.findIndex((x) => x?.id === id) ?? -1, st = list?.[i]; if (!list || st?.id !== id) return `找不到${item(id).name}`;
  const undo = snapshot(s), was = structuredClone(list); if (st.n > 1) list[i] = { ...st, n: st.n - 1 }; else list[i] = null;
  if (old && giveItem(s, old)) { undo(); list.splice(0, list.length, ...was); return '背包已滿，換下的裝備沒地方放'; }
  p[f] = id; return null;
}
/** 卸下；to 為放進馱袋或箱子，沒指定時回背包 */
export function bareNow(s: SaveData, slot: PetSlot, to?: { list: Slot[]; i: number }): string | null {
  const p = s.pet, id = wornBy(p, slot); if (!p || !id) return '沒有裝備';
  if (to && to.list !== s.inv) { const at = to.list[to.i]; if (at === null) to.list[to.i] = { id, n: 1 }; else if (at?.id === id && at.n < maxStack(id, 1)) at.n++; else if (addItem(to.list, id, 1)) return '空間不足'; }
  else if (to && s.inv[to.i] === null) s.inv[to.i] = { id, n: 1 };
  else if (giveItem(s, id)) return '背包已滿';
  delete p[FIELD[slot]]; return null;
}
/** 火焰系的敵人 */
export const FIERY = new Set<EnemyType>(['cinder', 'pyro']);

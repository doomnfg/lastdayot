import { count, removeItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { outdoor } from './weather.ts';
import type { ZoneId } from './zones.ts';

/** 坐騎：在野外餵食馴服，之後在戶外隨時騎乘 */
export type MountKind = 'horse' | 'dire';
export interface MountDef { name: string; wild: string; icon: string; zone: ZoneId; at: { x: number; z: number }; need: number; lv: number; foods: ItemId[]; eats: string; /** 相對步行的速度 */ speed: number; /** 騎乘時的攻擊加成 */ dmg: number; /** 鞍的高度 */ seat: number; trait: string }
export const MOUNTS: Record<MountKind, MountDef> = {
  horse: { name: '追風', wild: '野馬', icon: '🐎', zone: 'savanna', at: { x: 14, z: 20 }, need: 4, lv: 6, foods: ['carrot', 'corn', 'wheat', 'apple', 'berries'], eats: '胡蘿蔔、玉米、小麥、蘋果或莓果', speed: 2.2, dmg: 0, seat: 0.62, trait: '跑得最快' },
  dire: { name: '霜牙', wild: '落單的巨狼', icon: '🐺', zone: 'snowcamp', at: { x: -14, z: 16 }, need: 6, lv: 14, foods: ['raw_meat', 'cooked_meat', 'jerky'], eats: '肉', speed: 1.95, dmg: 0.2, seat: 0.5, trait: '騎著攻擊時傷害 +20%' },
};
export const MOUNT_IDS = Object.keys(MOUNTS) as MountKind[];
export const isMount = (x: unknown): x is MountKind => typeof x === 'string' && Object.hasOwn(MOUNTS, x);
export interface Stable { have: MountKind[]; /** 目前選用 */ sel?: MountKind; /** 騎乘中 */ on?: true; fed?: Partial<Record<MountKind, number>> }
/** 騎乘時，原本的跑速加成只算一半；單次受到這個比例的傷害會被打落 */
export const RIDE = { bonus: 0.5, fall: 0.25 };
const INSIDE: ZoneId[] = ['realm', 'pit', 'abyss', 'maze', 'festhall'];
export const rideable = (s: SaveData) => outdoor(s.player.zone) && !INSIDE.includes(s.player.zone) && s.week === undefined && !s.visit && !s.arena && !s.rush;
export const riding = (s: SaveData): MountDef | null => (s.stable?.on && s.stable.sel ? MOUNTS[s.stable.sel] : null);
export const wildMount = (s: SaveData, z: ZoneId) => (s.week === undefined && !s.visit ? MOUNT_IDS.find((k) => MOUNTS[k].zone === z && !s.stable?.have.includes(k)) ?? null : null);
export const fedOf = (s: SaveData, k: MountKind) => s.stable?.fed?.[k] ?? 0;
/** 餵一次；餵夠次數就馴服並設為目前坐騎 */
export function feedMount(s: SaveData, k: MountKind): string | null {
  const d = MOUNTS[k];
  if (s.stable?.have.includes(k)) return `你已經有${d.name}了`;
  if (s.player.level < d.lv) return `${d.wild}還不信任你（需要等級 ${d.lv}）`;
  const id = d.foods.find((x) => count(s.inv, x) > 0);
  if (!id) return `需要${d.eats}`;
  removeItem(s.inv, id, 1);
  const st = s.stable ??= { have: [] }, n = fedOf(s, k) + 1;
  if (n < d.need) { st.fed = { ...st.fed, [k]: n }; return null; }
  st.have.push(k); st.sel = k; delete st.fed?.[k];
  return null;
}
/** 上馬或下馬 */
export function toggleRide(s: SaveData): string | null {
  const st = s.stable;
  if (!st?.sel) return `還沒有坐騎。${MOUNT_IDS.map((k) => `${MOUNTS[k].wild}在${k === 'horse' ? '猛獸草原' : '雪嶺營地'}`).join('，')}`;
  if (st.on) { delete st.on; return null; }
  if (!rideable(s)) return '這裡不能騎乘';
  st.on = true;
  return null;
}
export function validStable(x: unknown): boolean {
  const s = x as Stable;
  return typeof s === 'object' && s !== null && Array.isArray(s.have) && s.have.every(isMount) && new Set(s.have).size === s.have.length && (s.sel === undefined || s.have.includes(s.sel)) && (s.on === undefined || (s.on === true && !!s.sel))
    && (s.fed === undefined || (typeof s.fed === 'object' && s.fed !== null && Object.entries(s.fed).every(([k, n]) => isMount(k) && Number.isInteger(n) && n > 0 && n < MOUNTS[k].need)));
}

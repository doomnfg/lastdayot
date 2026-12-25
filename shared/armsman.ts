import type { ItemDef } from './items.ts';
import type { SaveData } from './save.ts';
import { stanceOf } from './stance.ts';
import type { Stance } from './stance.ts';

/** 武器大師：同一類武器愈用愈熟，傷害提高，並解鎖專屬招式 */
export type ArmKind = Stance | 'bow' | 'gun';
/** 升到第 1～5 級所需的累積命中數 */
export const ARM_STEPS = [40, 150, 400, 900, 2000];
/** 每級傷害、解鎖招式與招式強化的等級、招式的威力 */
export const ARM = { dmg: 0.03, move: 3, top: 5, power: [0.6, 1] as const, bow: 4, gun: 6 };
export const ARM_KINDS: Record<ArmKind, { name: string; icon: string; move: string; text: string }> = {
  thrust: { name: '長矛', icon: '🔱', move: '回馬槍', text: '重擊之後再補一槍，命中的敵人會緩速' },
  cleave: { name: '斧與大刀', icon: '🪓', move: '旋風斬', text: '重擊之後再旋轉一圈，把周圍的敵人擊退' },
  crush: { name: '鎚與鎬', icon: '🔨', move: '餘震', text: '重擊之後地面再震一次，範圍更大並造成暈眩' },
  slash: { name: '刀劍', icon: '⚔️', move: '燕返', text: '重擊衝刺之後回身再斬一次路上的敵人' },
  fist: { name: '徒手', icon: '✊', move: '連環拳', text: '重擊之後再連打兩拳' },
  bow: { name: '弓', icon: '🏹', move: '三連箭', text: `每第 ${ARM.bow} 次射擊多射出兩支箭，不多耗箭` },
  gun: { name: '槍械', icon: '🔫', move: '穿甲彈', text: `每第 ${ARM.gun} 次射擊貫穿敵人，傷害提高` },
};
export const ARM_IDS = Object.keys(ARM_KINDS) as ArmKind[];
export const armKind = (id: string | undefined, w?: ItemDef['weapon']): ArmKind => (w?.ammo ? (w.ammo === 'arrow' ? 'bow' : 'gun') : stanceOf(id, w));
export const armHits = (s: SaveData, k: ArmKind) => s.arms?.[k] ?? 0;
export const armLv = (s: SaveData, k: ArmKind) => ARM_STEPS.filter((n) => armHits(s, k) >= n).length;
export const armDmg = (s: SaveData, k: ArmKind) => armLv(s, k) * ARM.dmg;
/** 專屬招式的威力；還沒解鎖為 0 */
export const armMove = (s: SaveData, k: ArmKind) => { const lv = armLv(s, k); return lv >= ARM.top ? ARM.power[1] : lv >= ARM.move ? ARM.power[0] : 0; };
/** 命中一次；升級時回傳新等級，否則為 0 */
export function armHit(s: SaveData, k: ArmKind): number {
  const was = armLv(s, k); (s.arms ??= {})[k] = Math.min(ARM_STEPS.at(-1)!, armHits(s, k) + 1);
  return armLv(s, k) > was ? armLv(s, k) : 0;
}
export const validArms = (x: unknown) => x === undefined || (typeof x === 'object' && x !== null && Object.entries(x).every(([k, n]) => Object.hasOwn(ARM_KINDS, k) && Number.isInteger(n) && n >= 0 && n <= ARM_STEPS.at(-1)!));

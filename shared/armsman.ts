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
export const ARM_KINDS: Record<ArmKind, { name: string; icon: string; move: string; text: string; /** 滿級後可以改用的第二招 */ alt: string; altText: string }> = {
  thrust: { name: '長矛', icon: '🔱', move: '回馬槍', text: '重擊之後再補一槍，命中的敵人會緩速', alt: '貫日', altText: '重擊之後往前刺穿一整條直線，距離很長' },
  cleave: { name: '斧與大刀', icon: '🪓', move: '旋風斬', text: '重擊之後再旋轉一圈，把周圍的敵人擊退', alt: '斷頭斬', altText: '重擊之後追砍生命最低的一個敵人，對方生命愈低愈痛' },
  crush: { name: '鎚與鎬', icon: '🔨', move: '餘震', text: '重擊之後地面再震一次，範圍更大並造成暈眩', alt: '牽引鎚', altText: '重擊之後把周圍的敵人拉到面前，再補一擊' },
  slash: { name: '刀劍', icon: '⚔️', move: '燕返', text: '重擊衝刺之後回身再斬一次路上的敵人', alt: '居合', altText: '重擊之後 3 秒內，下一次普通攻擊的傷害大幅提高' },
  fist: { name: '徒手', icon: '✊', move: '連環拳', text: '重擊之後再連打兩拳', alt: '寸勁', altText: '重擊之後貼身打出一記重拳並造成暈眩' },
  bow: { name: '弓', icon: '🏹', move: '三連箭', text: `每第 ${ARM.bow} 次射擊多射出兩支箭，不多耗箭`, alt: '落星', altText: `每第 ${ARM.bow} 次射擊命中時，箭雨落在目標四周` },
  gun: { name: '槍械', icon: '🔫', move: '穿甲彈', text: `每第 ${ARM.gun} 次射擊貫穿敵人，傷害提高`, alt: '爆裂彈', altText: `每第 ${ARM.gun} 次射擊命中時爆炸，波及周圍的敵人` },
};
export const ARM_IDS = Object.keys(ARM_KINDS) as ArmKind[];
export const armKind = (id: string | undefined, w?: ItemDef['weapon']): ArmKind => (w?.ammo ? (w.ammo === 'arrow' ? 'bow' : 'gun') : stanceOf(id, w));
export const armHits = (s: SaveData, k: ArmKind) => s.arms?.[k] ?? 0;
export const armLv = (s: SaveData, k: ArmKind) => ARM_STEPS.filter((n) => armHits(s, k) >= n).length;
export const armDmg = (s: SaveData, k: ArmKind) => armLv(s, k) * ARM.dmg;
/** 專屬招式的威力；還沒解鎖為 0 */
export const armMove = (s: SaveData, k: ArmKind) => { const lv = armLv(s, k); return lv >= ARM.top ? ARM.power[1] : lv >= ARM.move ? ARM.power[0] : 0; };
/** 滿級後改用第二招；代號存在 s.alts */
export const armAlt = (s: SaveData, k: ArmKind) => armLv(s, k) >= ARM.top && !!s.alts?.includes(k);
export const armName = (s: SaveData, k: ArmKind) => (armAlt(s, k) ? ARM_KINDS[k].alt : ARM_KINDS[k].move);
export function swapArm(s: SaveData, k: ArmKind): string | null {
  if (armLv(s, k) < ARM.top) return `${ARM_KINDS[k].name}要 ${ARM.top} 級才能更換招式`;
  s.alts = s.alts?.includes(k) ? s.alts.filter((x) => x !== k) : [...(s.alts ?? []), k]; return null;
}
export const validAlts = (x: unknown) => x === undefined || (Array.isArray(x) && new Set(x).size === x.length && x.every((k) => typeof k === 'string' && Object.hasOwn(ARM_KINDS, k)));
/** 命中 n 次；升級時回傳新等級，否則為 0。打中弱點時算兩次 */
export function armHit(s: SaveData, k: ArmKind, n = 1): number {
  const was = armLv(s, k); (s.arms ??= {})[k] = Math.min(ARM_STEPS.at(-1)!, armHits(s, k) + n);
  return armLv(s, k) > was ? armLv(s, k) : 0;
}
export const validArms = (x: unknown) => x === undefined || (typeof x === 'object' && x !== null && Object.entries(x).every(([k, n]) => Object.hasOwn(ARM_KINDS, k) && Number.isInteger(n) && n >= 0 && n <= ARM_STEPS.at(-1)!));

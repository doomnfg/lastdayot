import type { SaveData } from './save.ts';

/** 信標：避難所內的永久加成；升到最高級後，離開避難所也保有一半 */
export interface Beam { stat: string; v: number; text: string; lv: number }
export const BEAMS: Beam[] = [
  { lv: 1, stat: 'regen', v: 0.6, text: '自然恢復 +60%' }, { lv: 1, stat: 'swift', v: 0.08, text: '移動速度 +8%' },
  { lv: 2, stat: 'guard', v: 0.1, text: '受到的傷害 −10%' }, { lv: 2, stat: 'melee', v: 0.12, text: '近戰傷害 +12%' }, { lv: 2, stat: 'ranged', v: 0.12, text: '遠程傷害 +12%' },
  { lv: 3, stat: 'harvest', v: 0.12, text: '雙倍採集機率 +12%' }, { lv: 3, stat: 'xp', v: 0.1, text: '經驗 +10%' },
];
export const BEACON_TOP = 3, BEACON_AWAY = 0.5;
/** 信標等級；沒有蓋為 0 */
export const beaconLv = (s: SaveData) => { const b = s.builds.find((x) => x.t === 'beacon'); return b ? (b.lv ?? 0) + 1 : 0; };
/** 目前位置的效力 */
export const beaconPower = (s: SaveData) => { const lv = beaconLv(s); return !lv ? 0 : s.player.zone === 'home' ? 1 : lv >= BEACON_TOP ? BEACON_AWAY : 0; };
export function beaconBonus(s: SaveData, stat: string): number {
  const b = BEAMS.find((x) => x.stat === stat);
  if (!b) return 0;
  const k = beaconPower(s);
  return k && beaconLv(s) >= b.lv ? b.v * k : 0;
}

import type { Slot } from './inventory.ts';
import { item, LEFT } from './items.ts';

/** 舉盾：按下的瞬間可以彈開攻擊，之後的短時間內減傷 */
export const PARRY = { perfect: 0.28, hold: 0.75, cd: 0.45, cost: 8, back: 18, cut: 0.5, stun: 1.8, big: 0.9, open: 3, dmg: 0.5, walk: 0.55 };
/** 血月盾：時機較寬，彈開時回復生命的比例 */
export const CRIMSON = { wide: 1.5, heal: 0.05, night: 0.3 };
export const shieldOf = (equip: Slot[]) => { const st = equip[LEFT]; return st && item(st.id).block ? st : null; };
export const parryWindow = (equip: Slot[]) => PARRY.perfect * (shieldOf(equip)?.id === 'crimson_shield' ? CRIMSON.wide : 1);

/** 對同行夥伴的指令；沒有下指令時自己判斷 */
export type Order = 'follow' | 'hold' | 'focus' | 'fetch';
export const ORDERS: Record<Order, { name: string; icon: string; text: string }> = {
  follow: { name: '跟緊', icon: '👣', text: '寸步不離，只打靠近的敵人，不去撿東西' },
  hold: { name: '守在這裡', icon: '🚩', text: '站在原地，只打射程內的敵人' },
  focus: { name: '集火', icon: '🎯', text: '集中攻擊你鎖定或正在瞄準的敵人' },
  fetch: { name: '撿東西', icon: '🧺', text: '只撿附近的素材，不主動攻擊' },
};
export const ORDER_IDS = Object.keys(ORDERS) as Order[];

/** 合擊：你、寵物與夥伴打同一個目標時累積能量，滿了可以放出合體技 */
export const COMBO = { full: 100, link: 3, gain: 4, all: 1.6, r: 5.5, reach: 12, dmg: 70, lv: 9, main: 1.5, stun: 1.2 };
export type Side = 'me' | 'pet' | 'mate';
/** 每一次命中增加的能量；同時只有一方在打時為 0 */
export const comboGain = (sides: number) => (sides < 2 ? 0 : COMBO.gain * (sides > 2 ? COMBO.all : 1));
export const comboDmg = (lv: number, sides: number) => (COMBO.dmg + lv * COMBO.lv) * (sides > 2 ? COMBO.all : 1);

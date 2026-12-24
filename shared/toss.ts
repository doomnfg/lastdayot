/** 投擲武器：手榴彈、燃燒瓶與誘餌鬧鐘 */
export type TossId = 'grenade' | 'molotov' | 'decoy' | 'dynamite';
export interface TossDef { /** 最遠投擲距離 */ range: number; /** 影響半徑 */ r: number; /** 落地後多久引爆，或持續的秒數 */ sec: number; color: string; text: string }
export const TOSS: Record<TossId, TossDef> = {
  grenade: { range: 11, r: 3.4, sec: 0.7, color: '#ff9a48', text: '落地後爆炸，傷害隨等級提高；太靠近也會炸傷自己' },
  dynamite: { range: 8, r: 4.4, sec: 2.2, color: '#ff4a2a', text: '點燃後約 2 秒爆炸，炸開整片礦脈與封死的岩壁，不需要對應的鎬子；巨響會引來怪物' },
  molotov: { range: 10, r: 2.7, sec: 7, color: '#ff6a2a', text: '落地後燒出一片火海，持續 7 秒，走進去自己也會被燒' },
  decoy: { range: 13, r: 16, sec: 9, color: '#ffe07a', text: '響 9 秒，把 16 公尺內的喪屍引過去；人類、動物與首領不會上當' },
};
export const TOSS_IDS = Object.keys(TOSS) as TossId[];
export const isToss = (id?: string): id is TossId => id !== undefined && Object.hasOwn(TOSS, id);
/** 兩次投擲的間隔秒數 */
export const TOSS_CD = 0.8;
export const grenadeDmg = (lv: number) => 90 + lv * 6;
export const dynamiteDmg = (lv: number) => 130 + lv * 8;
/** 燃燒瓶每半秒的傷害 */
export const fireDmg = (lv: number) => 7 + Math.round(lv * 0.6);
/** 炸到或燒到自己的傷害 */
export const SELF = { grenade: 38, dynamite: 55, fire: 5 };

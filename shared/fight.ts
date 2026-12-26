/** 翻滾：消耗體力，翻滾期間不會受傷 */
export const STAMINA = 100, ROLL_COST = 30, STAMINA_REGEN = 24, ROLL_SEC = 0.4, ROLL_SPEED = 11;
/** 翻滾後多久開始恢復體力 */
export const REST = 0.5;
/** 奔跑：speed 為速度倍率，cost 為每秒消耗體力，min 為起跑所需體力，gap 為換方向時可放開按鍵的秒數 */
export const RUN = { speed: 1.45, cost: 14, min: 15, gap: 0.15 };
/** 驚險閃避：翻滾中躲過攻擊會退還體力，並在短時間內提高下一擊傷害 */
export const PERFECT = { back: 20, sec: 2, dmg: 0.6 };
/** 完美閃避：攻擊在翻滾開始後 early 秒內落空；敵人放慢到 slow 倍、持續 sec 秒，hold 秒內的下一擊傷害提高 */
export const KEEN = { early: 0.16, slow: 0.25, sec: 1.4, hold: 3, dmg: 1.5 };

/** 瞄準部位 */
export const PARTS = ['body', 'head', 'arm', 'leg'] as const;
export type Part = (typeof PARTS)[number];
export const PART_NAME: Record<Part, string> = { body: '身體', head: '頭部', arm: '手臂', leg: '腿部' };
export const PART_TIP: Record<Part, string> = {
  body: '傷害穩定，不會打壞部位', head: '有機會爆頭造成 2.4 倍傷害，沒中要害則傷害較低；可以打壞首領的角或頭飾，職業技能也算', arm: '累積傷害後折斷，攻擊力下降；首領會少一招並多掉材料，職業技能也算', leg: '累積傷害後打斷，移動變慢且無法衝撞；首領會多掉材料，職業技能也算',
};
export const HEAD = { p: { melee: 0.3, ranged: 0.42 }, hit: 2.4, miss: 0.75 };
/** 打手腳的傷害倍率；累積到生命上限的 at 比例就折斷 */
export const LIMB = { mul: 0.85, at: { small: 0.35, big: 0.18 }, /** 首領頭部 */ head: 0.2 };
export const BROKEN = { arm: 0.7, leg: 0.55 };
export interface Wounds { arm: number; leg: number; noArm: boolean; noLeg: boolean; /** 只有首領會累積頭部的傷勢 */ head?: number; noHead?: boolean }
export const newWounds = (): Wounds => ({ arm: 0, leg: 0, noArm: false, noLeg: false });

/** 計算打中部位的傷害倍率 */
export function aimPart(part: Part, w: Wounds, ranged: boolean, r: number): { mul: number; crit: boolean } {
  if (part === 'head') return r < HEAD.p[ranged ? 'ranged' : 'melee'] ? { mul: HEAD.hit, crit: true } : { mul: HEAD.miss, crit: false };
  if ((part === 'arm' && !w.noArm) || (part === 'leg' && !w.noLeg)) return { mul: LIMB.mul, crit: false };
  return { mul: 1, crit: false };
}
/** 累積手腳的傷勢；剛好折斷時回傳 true */
export function woundPart(part: Part, w: Wounds, dmg: number, max: number, big: boolean, boss = false): boolean {
  if (part === 'head' && boss && !w.noHead) { w.head = (w.head ?? 0) + dmg; return (w.noHead = w.head >= max * LIMB.head); }
  if (part !== 'arm' && part !== 'leg') return false;
  const no = part === 'arm' ? 'noArm' : 'noLeg';
  if (w[no]) return false;
  w[part] += dmg;
  return (w[no] = w[part] >= max * LIMB.at[big ? 'big' : 'small']);
}

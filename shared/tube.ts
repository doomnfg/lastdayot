import type { EnemyType } from './zones.ts';

/** 地鐵隧道：聲音會累積，太吵就引來一群怪物；列車定時通過軌道 */
export const TUBE = {
  /** 聲響上限與每秒消散 */ max: 100, fade: 4.5,
  /** 走路、奔跑每秒增加的聲響 */ walk: 2.6, run: 13,
  /** 每 1 公尺的噪音半徑換算成聲響 */ per: 1.7, /** 隧道的回音讓噪音傳得更遠 */ echo: 1.9,
  /** 兩班車的間隔、預警秒數與車速 */ every: 34, warn: 4.5, speed: 30,
  /** 列車長度與寬度的一半 */ half: 9, wide: 2.3, /** 撞到玩家扣掉的生命比例；敵人受到的傷害 */ hurt: 0.55, foe: 900,
};
/** 兩條軌道的位置 */
export const TRACKS = [18, -14];
/** 隧道口：[在哪張圖, 位置, 通往] */
export const MOUTHS = { subway: { x: -29.6, z: 0, to: 'tunnel' as const }, tunnel: { x: 0, z: 31.6, to: 'subway' as const } };
/** 聲響滿了湧出的怪物，等級愈高愈多 */
export function tubeSwarm(level: number, R: () => number = Math.random): EnemyType[] {
  const n = 4 + Math.min(4, Math.floor(level / 8));
  return Array.from({ length: n }, () => { const r = R(); return r < 0.45 ? 'rat' : r < 0.75 ? 'listener' : r < 0.92 ? 'runner' : 'crawler'; });
}
export const addNoise = (v: number, r: number) => Math.min(TUBE.max, v + r * TUBE.per);

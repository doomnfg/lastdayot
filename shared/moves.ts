import type { EnemyType } from './zones.ts';

/** 首領招式：出招前會在地上標示範圍，可以走開或翻滾躲過 */
export type Shape = 'slam' | 'line' | 'cone' | 'rain' | 'ring' | 'fan' | 'blink' | 'star' | 'march' | 'cage';
export interface Move {
  k: Shape; name: string; /** 出招距離 */ min?: number; max: number; /** 預警秒數 */ wind: number; cd: number; /** 傷害倍率 */ dmg: number;
  /** 範圍半徑、長度或數量 */ r: number; n?: number;
  /** 手臂或腿被打斷後就不能再用 */ lose?: 'arm' | 'leg'; /** 生命低於一半才會使用 */ rage?: true; /** 團長戴著這張面具時才會使用 */ mask?: number;
}
export const MOVES: Partial<Record<EnemyType, Move[]>> = {
  conductor: [
    { k: 'line', name: '列車衝撞', min: 2, max: 13, wind: 0.85, cd: 5, dmg: 1.4, r: 13, lose: 'leg' }, { k: 'cone', name: '提燈橫掃', max: 6, wind: 0.85, cd: 5, dmg: 1.2, r: 6, lose: 'arm' },
    { k: 'rain', name: '隧道落石', min: 2, max: 14, wind: 1, cd: 6, dmg: 0.9, r: 2.1, n: 6 }, { k: 'ring', name: '末班汽笛', max: 12, wind: 0.95, cd: 7, dmg: 1, r: 13, n: 2, rage: true },
  ],
  bloodlord: [
    { k: 'line', name: '血月斬', min: 2, max: 12, wind: 0.8, cd: 4.5, dmg: 1.3, r: 12, lose: 'leg' }, { k: 'cone', name: '緋紅利爪', max: 6, wind: 0.8, cd: 4.5, dmg: 1.2, r: 6, lose: 'arm' },
    { k: 'rain', name: '血雨', min: 2, max: 15, wind: 0.95, cd: 5.5, dmg: 0.9, r: 2.1, n: 6 }, { k: 'blink', name: '化為血霧', min: 3, max: 15, wind: 0.85, cd: 6, dmg: 1.2, r: 3, rage: true }, { k: 'ring', name: '緋紅領域', max: 13, wind: 0.95, cd: 7, dmg: 1, r: 13, n: 2, rage: true },
  ],
  roc: [{ k: 'line', name: '俯衝', min: 3, max: 12, wind: 0.8, cd: 5, dmg: 1.2, r: 12 }, { k: 'cone', name: '振翅狂風', max: 7, wind: 0.8, cd: 6, dmg: 0.8, r: 7 }],
  wyrm: [{ k: 'cone', name: '岩漿吐息', max: 8, wind: 0.95, cd: 5.5, dmg: 1.1, r: 8 }, { k: 'slam', name: '踏地', max: 5, wind: 0.85, cd: 6, dmg: 1.2, r: 4.6 }, { k: 'rain', name: '落石', min: 4, max: 14, wind: 1, cd: 7, dmg: 0.8, r: 2, n: 5 }],
  boss: [{ k: 'slam', name: '地裂拳', max: 5, wind: 1, cd: 6, dmg: 1.3, r: 4, lose: 'arm' }],
  butcher: [{ k: 'cone', name: '橫掃', max: 5, wind: 0.85, cd: 5.5, dmg: 1.2, r: 5, lose: 'arm' }],
  overlord: [
    { k: 'slam', name: '末日重擊', max: 5.5, wind: 0.9, cd: 4.5, dmg: 1.4, r: 4.8, lose: 'arm' }, { k: 'line', name: '裂空斬', min: 2, max: 13, wind: 0.8, cd: 4.5, dmg: 1.3, r: 13, lose: 'leg' },
    { k: 'rain', name: '黑焰', min: 2, max: 15, wind: 0.95, cd: 5, dmg: 0.9, r: 2.2, n: 7 }, { k: 'fan', name: '審判之刃', min: 1.5, max: 14, wind: 0.75, cd: 5, dmg: 0.7, r: 14, n: 9, lose: 'arm' },
    { k: 'blink', name: '虛空步', min: 3, max: 15, wind: 0.85, cd: 6, dmg: 1.2, r: 3.2, rage: true }, { k: 'ring', name: '深淵脈衝', max: 13, wind: 0.9, cd: 6, dmg: 1, r: 14, n: 3, rage: true },
  ],
  snowbeast: [
    { k: 'line', name: '雪崩衝撞', min: 2, max: 12, wind: 0.85, cd: 5, dmg: 1.3, r: 12, lose: 'leg' }, { k: 'rain', name: '冰錐', min: 2, max: 14, wind: 1, cd: 6, dmg: 0.9, r: 2.1, n: 6 },
    { k: 'slam', name: '震雪重擊', max: 5, wind: 0.9, cd: 5, dmg: 1.3, r: 4.4, lose: 'arm' }, { k: 'cone', name: '寒氣吐息', max: 8, wind: 0.95, cd: 6, dmg: 1.1, r: 8, rage: true },
  ],
  foreman: [
    { k: 'line', name: '鑽地突進', min: 2, max: 11, wind: 0.85, cd: 5, dmg: 1.3, r: 11, lose: 'leg' }, { k: 'rain', name: '坑頂落石', min: 2, max: 14, wind: 1, cd: 6, dmg: 0.9, r: 2.1, n: 6 },
    { k: 'cone', name: '鑽頭橫掃', max: 5.5, wind: 0.85, cd: 5, dmg: 1.2, r: 5.5, lose: 'arm' }, { k: 'ring', name: '引爆坑道', max: 12, wind: 0.95, cd: 7, dmg: 1, r: 13, n: 2, rage: true },
  ],
  warden: [{ k: 'ring', name: '震地警棍', max: 9, wind: 0.9, cd: 7, dmg: 1, r: 11, lose: 'arm' }],
  titan: [{ k: 'rain', name: '腐蝕噴發', min: 3, max: 13, wind: 1, cd: 7, dmg: 0.9, r: 2, n: 4 }, { k: 'slam', name: '重擊', max: 5, wind: 0.95, cd: 6, dmg: 1.3, r: 4, lose: 'arm' }],
  kraken: [
    { k: 'cone', name: '觸手橫掃', max: 6, wind: 0.9, cd: 5, dmg: 1.2, r: 6, lose: 'arm' }, { k: 'rain', name: '觸手突刺', min: 2, max: 13, wind: 1, cd: 6, dmg: 0.9, r: 2, n: 5 },
    { k: 'blink', name: '潛入船底', min: 3, max: 14, wind: 0.85, cd: 7, dmg: 1.2, r: 3 }, { k: 'ring', name: '巨浪', max: 12, wind: 0.95, cd: 7, dmg: 1, r: 13, n: 2, rage: true },
  ],
  captain: [
    { k: 'line', name: '拔刀衝刺', max: 11, wind: 0.85, cd: 5, dmg: 1.3, r: 11, lose: 'leg' }, { k: 'rain', name: '火砲齊射', min: 2, max: 14, wind: 1.05, cd: 6, dmg: 0.9, r: 2.1, n: 6 },
    { k: 'cone', name: '彎刀橫掃', max: 5.5, wind: 0.85, cd: 5, dmg: 1.2, r: 5.5, lose: 'arm' }, { k: 'ring', name: '怒濤', max: 12, wind: 0.95, cd: 7, dmg: 1, r: 13, n: 2, rage: true },
  ],
  ringmaster: [
    { k: 'fan', name: '飛牌', min: 1.5, max: 13, wind: 0.75, cd: 4.5, dmg: 0.7, r: 13, n: 7, lose: 'arm', mask: 0 }, { k: 'rain', name: '煙火秀', min: 2, max: 14, wind: 1, cd: 5, dmg: 0.9, r: 2.1, n: 6, mask: 0 },
    { k: 'line', name: '長鞭突進', max: 11, wind: 0.8, cd: 4, dmg: 1.4, r: 11, lose: 'leg', mask: 1 }, { k: 'slam', name: '砸場', max: 5, wind: 0.85, cd: 4, dmg: 1.4, r: 4.4, lose: 'arm', mask: 1 },
    { k: 'blink', name: '大變活人', max: 14, wind: 0.85, cd: 5, dmg: 1.2, r: 3, mask: 2 }, { k: 'ring', name: '悲鳴', max: 12, wind: 0.9, cd: 5.5, dmg: 1, r: 13, n: 2, mask: 2 },
  ],
  chimera: [
    { k: 'cone', name: '酸液噴吐', max: 8, wind: 0.95, cd: 5, dmg: 1.2, r: 8 }, { k: 'line', name: '撲擊', min: 3, max: 11, wind: 0.8, cd: 5, dmg: 1.4, r: 11, lose: 'leg' },
    { k: 'slam', name: '巨爪', max: 5, wind: 0.85, cd: 5, dmg: 1.4, r: 4.5, lose: 'arm' }, { k: 'rain', name: '孢子爆發', min: 2, max: 14, wind: 0.95, cd: 6, dmg: 0.9, r: 2.1, n: 7, rage: true }, { k: 'ring', name: '感染脈衝', max: 12, wind: 0.9, cd: 6, dmg: 1, r: 13, n: 2, rage: true },
  ],
  zero: [
    { k: 'slam', name: '零距離', max: 5.5, wind: 0.9, cd: 5, dmg: 1.4, r: 4.6, lose: 'arm' },
    { k: 'rain', name: '血清雨', min: 3, max: 14, wind: 0.9, cd: 6, dmg: 0.9, r: 2.1, n: 6 },
    { k: 'ring', name: '覺醒脈衝', max: 12, wind: 0.9, cd: 6, dmg: 1, r: 13, rage: true },
  ],
  siren: [
    { k: 'cone', name: '共鳴尖嘯', max: 8, wind: 1, cd: 5, dmg: 1.2, r: 8.5 },
    { k: 'ring', name: '回聲', max: 12, wind: 0.8, cd: 5.5, dmg: 1, r: 13, n: 2 },
    { k: 'slam', name: '撕抓', max: 4, wind: 0.7, cd: 5, dmg: 1.3, r: 3.4, lose: 'arm' },
    { k: 'rain', name: '音爆', min: 4, max: 14, wind: 0.85, cd: 6, dmg: 0.9, r: 2.2, n: 5, rage: true },
  ],
  eden: [
    { k: 'line', name: '貫穿雷射', max: 13, wind: 0.85, cd: 5, dmg: 1.3, r: 13, lose: 'arm' },
    { k: 'rain', name: '衛星打擊', min: 2, max: 14, wind: 1, cd: 6, dmg: 0.9, r: 2.1, n: 6 },
    { k: 'slam', name: '液壓重踏', max: 5, wind: 0.9, cd: 5, dmg: 1.4, r: 4.5 },
    { k: 'ring', name: '電磁脈衝', max: 12, wind: 0.85, cd: 6, dmg: 1, r: 13, n: 2, rage: true },
  ],
  mora: [
    { k: 'fan', name: '星屑', min: 1.5, max: 13, wind: 0.7, cd: 5, dmg: 0.7, r: 13, n: 7, lose: 'arm' },
    { k: 'blink', name: '影步', max: 14, wind: 0.8, cd: 6, dmg: 1.2, r: 3 },
    { k: 'ring', name: '月蝕', max: 12, wind: 0.9, cd: 6, dmg: 1, r: 13 },
    { k: 'rain', name: '群星墜落', min: 2, max: 14, wind: 0.95, cd: 6, dmg: 0.9, r: 2.2, n: 7, rage: true },
  ],
  fallen: [
    { k: 'fan', name: '萬劍歸宗', min: 1.5, max: 13, wind: 0.75, cd: 5, dmg: 0.7, r: 13, n: 7, lose: 'arm' }, { k: 'blink', name: '縮地', max: 14, wind: 0.85, cd: 6, dmg: 1.2, r: 3, lose: 'leg' },
    { k: 'rain', name: '劍雨', min: 2, max: 14, wind: 0.95, cd: 6, dmg: 0.9, r: 2, n: 6, rage: true },
  ],
  wargod: [
    { k: 'line', name: '衝陣', max: 11, wind: 0.9, cd: 5, dmg: 1.4, r: 11, lose: 'leg' }, { k: 'cone', name: '橫掃千軍', max: 6.5, wind: 0.9, cd: 5, dmg: 1.3, r: 6.5, lose: 'arm' },
    { k: 'ring', name: '戰鼓', max: 12, wind: 0.9, cd: 6, dmg: 1, r: 13, n: 2, rage: true },
  ],
  lich: [
    { k: 'rain', name: '冥火', min: 2, max: 14, wind: 0.95, cd: 5.5, dmg: 0.9, r: 2.1, n: 5 }, { k: 'fan', name: '骨矢', min: 1.5, max: 13, wind: 0.75, cd: 5, dmg: 0.7, r: 13, n: 5, lose: 'arm' },
    { k: 'ring', name: '死亡波紋', max: 12, wind: 0.9, cd: 6, dmg: 1, r: 13, rage: true },
  ],
  pyro: [{ k: 'cone', name: '烈焰吐息', max: 8, wind: 1, cd: 6, dmg: 1.2, r: 8 }, { k: 'rain', name: '隕火', min: 3, max: 14, wind: 1, cd: 7, dmg: 0.9, r: 2.1, n: 4, rage: true }],
  cryo: [{ k: 'line', name: '寒冰吐息', max: 12, wind: 1, cd: 6.5, dmg: 1.2, r: 9 }, { k: 'ring', name: '霜環', max: 11, wind: 0.95, cd: 8, dmg: 0.9, r: 12, rage: true }],
  wendigo: [
    { k: 'line', name: '鹿角衝撞', max: 11, wind: 0.85, cd: 5, dmg: 1.3, r: 11, lose: 'leg' }, { k: 'cone', name: '撕裂', max: 5.5, wind: 0.8, cd: 5, dmg: 1.3, r: 5.5, lose: 'arm' },
    { k: 'blink', name: '雪中潛行', min: 3, max: 14, wind: 0.85, cd: 7, dmg: 1.2, r: 3 }, { k: 'ring', name: '寒風', max: 12, wind: 0.95, cd: 7, dmg: 1, r: 13, n: 2, rage: true },
  ],
  krampus: [{ k: 'line', name: '雪橇衝撞', max: 10, wind: 0.85, cd: 5, dmg: 1.4, r: 10, lose: 'leg' }, { k: 'rain', name: '禮物轟炸', min: 3, max: 13, wind: 1, cd: 6, dmg: 0.9, r: 2, n: 5 }],
  chrono: [{ k: 'ring', name: '三、二、一', max: 11, wind: 0.9, cd: 7, dmg: 0.9, r: 12, n: 3 }, { k: 'cone', name: '煙火噴射', max: 7, wind: 0.85, cd: 5, dmg: 1.2, r: 7.5, lose: 'arm' }],
  nian: [{ k: 'line', name: '年獸衝撞', max: 11, wind: 0.8, cd: 4.5, dmg: 1.4, r: 11, lose: 'leg' }, { k: 'slam', name: '踏地', max: 5, wind: 0.9, cd: 5.5, dmg: 1.3, r: 4.4 }, { k: 'ring', name: '震天吼', max: 12, wind: 0.9, cd: 6, dmg: 1, r: 13, rage: true }],
  drowned: [{ k: 'blink', name: '潛水', max: 13, wind: 0.85, cd: 6, dmg: 1.2, r: 3 }, { k: 'rain', name: '漩渦', min: 2, max: 13, wind: 1, cd: 6, dmg: 0.9, r: 2.3, n: 4 }, { k: 'cone', name: '水柱', max: 8, wind: 0.9, cd: 6, dmg: 1.1, r: 8, rage: true }],
  moonhare: [{ k: 'blink', name: '月步', max: 13, wind: 0.75, cd: 5, dmg: 1.2, r: 2.8, lose: 'leg' }, { k: 'slam', name: '搗藥重擊', max: 5, wind: 0.85, cd: 5, dmg: 1.4, r: 4, lose: 'arm' }, { k: 'ring', name: '月暈', max: 12, wind: 0.8, cd: 6, dmg: 1, r: 12, n: 2, rage: true }],
  jack: [{ k: 'fan', name: '蝙蝠群', min: 1.5, max: 12, wind: 0.7, cd: 5, dmg: 0.7, r: 12, n: 7, lose: 'arm' }, { k: 'rain', name: '南瓜炸彈', min: 2, max: 13, wind: 1, cd: 6, dmg: 1, r: 2.1, n: 6 }, { k: 'slam', name: '鬼影重擊', max: 5, wind: 0.85, cd: 5, dmg: 1.4, r: 4.2, rage: true }],
  raven: [
    { k: 'line', name: '掠襲', max: 10, wind: 0.75, cd: 4.5, dmg: 1.4, r: 10, lose: 'leg' },
    { k: 'fan', name: '飛羽', min: 1.5, max: 12, wind: 0.6, cd: 5, dmg: 0.7, r: 12, n: 7, lose: 'arm' },
    { k: 'blink', name: '煙幕', max: 14, wind: 0.75, cd: 7, dmg: 1.3, r: 3, rage: true },
  ],
};
/** 頭部被打壞後不能再用的特色招式；招式太少的首領沒有 */
export const signature = (t: EnemyType) => { const all = MOVES[t] ?? []; return all.length < 3 ? undefined : all.find((m) => !m.lose && m.mask === undefined); };
/** 目前能用的招式 */
export const usable = (t: EnemyType, dist: number, hp: number, noArm: boolean, noLeg: boolean, mask = -1, more: Move[] = [], noHead = false) =>
  [...(MOVES[t] ?? []), ...more].filter((m) => !(noHead && m === signature(t)) && dist >= (m.min ?? 0) && dist <= m.max && (!m.rage || hp <= 0.5) && (m.mask === undefined || m.mask === mask) && !(m.lose === 'arm' && noArm) && !(m.lose === 'leg' && noLeg));

export interface Area { k: 'circle' | 'cone' | 'line'; x: number; z: number; a: number; r: number }
/** 扇形半角與直線半寬 */
export const CONE = 0.6, WIDTH = 1.1;
/** 點是否在招式範圍內 */
export function inside(h: Area, x: number, z: number): boolean {
  const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz);
  if (h.k === 'circle') return d < h.r;
  const f = dx * Math.sin(h.a) + dz * Math.cos(h.a), side = Math.abs(dx * Math.cos(h.a) - dz * Math.sin(h.a));
  return h.k === 'line' ? f > -0.6 && f < h.r + 0.4 && side < WIDTH : d < h.r && (d < 0.8 || f / d > Math.cos(CONE));
}

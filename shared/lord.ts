import type { Move } from './moves.ts';
import type { EnemyType } from './zones.ts';

/** S 級異世界首領：生命剩 60%、30% 時各狂暴一次；雙龍倒下一隻，另一隻也會狂暴 */
export const LORD_AT = [0.6, 0.3];
export const LORD_STAGES = [{ dmg: 1, fast: 1, cd: 1 }, { dmg: 1.15, fast: 1.12, cd: 0.85 }, { dmg: 1.3, fast: 1.25, cd: 0.7 }];
/** 暈眩消退的倍率，避免一直被打斷 */
export const LORD_WILL = 2.5;
export const lordStage = (hp: number, alone = false) => Math.max(LORD_AT.filter((k) => hp <= k).length, alone ? 1 : 0);
/** 狂暴後才會使用的絕招 */
export const LORD_MOVES: Partial<Record<EnemyType, Move[]>> = {
  fallen: [{ k: 'ring', name: '誅仙劍陣', max: 14, wind: 0.85, cd: 5, dmg: 1, r: 14, n: 3 }],
  wargod: [{ k: 'rain', name: '萬箭齊發', min: 2, max: 16, wind: 0.95, cd: 5, dmg: 0.9, r: 2, n: 10 }],
  lich: [{ k: 'fan', name: '萬骨穿心', min: 1.5, max: 14, wind: 0.75, cd: 5, dmg: 0.7, r: 14, n: 11 }],
  pyro: [{ k: 'line', name: '炎爆衝撞', min: 2, max: 12, wind: 0.85, cd: 5, dmg: 1.3, r: 12 }],
  cryo: [{ k: 'rain', name: '冰封千里', min: 2, max: 15, wind: 1, cd: 6, dmg: 0.9, r: 2.1, n: 8 }],
};
/** 狂暴時叫來的手下 */
export const LORD_KIN: Partial<Record<EnemyType, [EnemyType, number]>> = { fallen: ['swordling', 3], wargod: ['terracotta', 3], lich: ['skeleton', 4], pyro: ['cinder', 2], cryo: ['frostling', 2] };

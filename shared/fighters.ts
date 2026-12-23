import type { ItemId } from './items.ts';
import type { EnemyType } from './zones.ts';

/** 地下競技場的選手；獨立成檔，讓成就表能直接引用 */
export interface Fighter {
  name: string; title: string; icon: string; say: string; lv: number;
  /** 下場時的外型與打法、手上的武器 */ body: EnemyType; arm: string;
  /** 對玩家時的生命與傷害 */ hp: number; dmg: number;
  /** 觀戰時的力量、速度、防守與暴擊 */ pow: number; spd: number; def: number; luck: number;
  /** 首次擊敗的獎勵 */ token: number; prize: [ItemId, number];
}
export const FIGHTERS: Fighter[] = [
  { name: '小陳', title: '菜鳥', icon: '🐣', say: '「我、我只是欠了酒錢才上場的。」', lv: 2, body: 'raider', arm: 'club', hp: 85, dmg: 8, pow: 9, spd: 10, def: 6, luck: 6, token: 6, prize: ['bandage', 3] },
  { name: '阿虎', title: '碼頭工', icon: '⚓', say: '「扛貨十年，扛你很輕鬆。」', lv: 4, body: 'raider', arm: 'nail_bat', hp: 150, dmg: 11, pow: 12, spd: 7, def: 10, luck: 5, token: 10, prize: ['canned', 4] },
  { name: '莉亞', title: '剃刀', icon: '🔪', say: '「別眨眼，會錯過的。」', lv: 6, body: 'raider', arm: 'machete', hp: 165, dmg: 14, pow: 11, spd: 15, def: 6, luck: 14, token: 14, prize: ['whetstone', 1] },
  { name: '老莫', title: '神槍手', icon: '🎯', say: '「場地這麼小，你能躲去哪？」', lv: 8, body: 'gunner', arm: 'pistol', hp: 175, dmg: 15, pow: 14, spd: 12, def: 5, luck: 15, token: 18, prize: ['ammo_9mm', 40] },
  { name: '鐵鎚', title: '拆屋工', icon: '🔨', say: '「上一個對手，我們找了兩天才找齊。」', lv: 10, body: 'raidlord', arm: 'iron_hammer', hp: 360, dmg: 21, pow: 19, spd: 6, def: 13, luck: 6, token: 24, prize: ['parts', 5] },
  { name: '影子', title: '無聲', icon: '🌑', say: '（這個人什麼也沒說。）', lv: 12, body: 'raider', arm: 'blood_blade', hp: 320, dmg: 23, pow: 15, spd: 18, def: 8, luck: 16, token: 30, prize: ['adrenaline', 2] },
  { name: '艾達', title: '雙槍', icon: '🔫', say: '「賭我贏的人，今晚我請客。」', lv: 14, body: 'gunner', arm: 'smg', hp: 340, dmg: 24, pow: 18, spd: 15, def: 9, luck: 14, token: 36, prize: ['ammo_rifle', 20] },
  { name: '屠牛', title: '屠宰場', icon: '🐂', say: '「你看起來比牛還瘦。」', lv: 16, body: 'raidlord', arm: 'battle_axe', hp: 640, dmg: 30, pow: 23, spd: 8, def: 16, luck: 8, token: 44, prize: ['blueprint', 2] },
  { name: '赤隊長', title: '前特勤', icon: '🎖️', say: '「規則只有一條：站到最後。」', lv: 18, body: 'raider', arm: 'machete', hp: 680, dmg: 32, pow: 21, spd: 16, def: 15, luck: 13, token: 55, prize: ['skill_book', 1] },
  { name: '無名', title: '衛冕者', icon: '👑', say: '「很久沒有人撐過三十秒了。讓我期待一下。」', lv: 21, body: 'raven', arm: 'azure_sword', hp: 1150, dmg: 34, pow: 25, spd: 17, def: 17, luck: 16, token: 90, prize: ['skill_book', 2] },
];

import type { ItemId } from './items.ts';
import type { PlotId } from './plot.ts';
import type { Recipe } from './recipes.ts';
import type { SaveData } from './save.ts';
import { ENEMIES } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 世界觀：由目前的主線決定，影響場景、敵人、能力與專屬裝備 */
export type WorldId = 'doom' | 'tech' | 'magic';
export interface WorldDef {
  name: string; icon: string; color: string; desc: string; /** 規則摘要；第一項為好處 */ rules: string[];
  bonus: Record<string, number>; /** 敵人倍率 */ foe: { hp: number; dmg: number };
  /** 擊倒敵人時掉落的能量，也是專屬武器的彈藥 */ drop?: ItemId; weapon?: ItemId;
  names: Partial<Record<EnemyType, string>>;
}
export const WORLDS: Record<WorldId, WorldDef> = {
  doom: { name: '末日世界', icon: '☣️', color: '#ffb27a', desc: '病毒毀掉一切，剩下的人靠雙手活下去。', rules: ['維持原本的規則與平衡'], bonus: {}, foe: { hp: 1, dmg: 1 }, names: {} },
  tech: { name: '科技世界', icon: '🤖', color: '#7fe6ff', desc: '人工智慧接管了城市，屍體被裝上義體，繼續執行沒有人下達的命令。',
    rules: ['弓與槍械傷害 +15%', '敵人裝有護甲，生命 +10%', '擊倒敵人會掉落能源電池，並有機率過載爆炸、波及附近敵人', '可製作電漿步槍'],
    bonus: { ranged: 0.15 }, foe: { hp: 1.1, dmg: 1 }, drop: 'energy_cell', weapon: 'plasma_rifle',
    names: { listener: '聲納義體', conductor: '自動車長', frostbit: '冷凍義體', icefang: '霜刃機兵', snowbeast: '極地採掘機', walker: '失控義體', runner: '高速義體', bloater: '酸液機兵', brute: '重裝機兵', nurse: '醫療仿生人', crawler: '維修蛛', boss: '採掘巨像', screamer: '警報機', stalker: '光學迷彩機', breaker: '破城機', soldier: '巡邏機兵', titan: '原型機', rat: '機械鼠', butcher: '隧道清掃者', mannequin: '展示仿生人', clown: '娛樂仿生人', miner: '採礦義體', foreman: '鑽探主機', overlord: '終焉核心', inmate: '改造囚犯', warden: '典獄主機', finner: '水下維修機', crab: '甲殼機兵', jelly: '感測水母', kraken: '深潛主機', pirate: '沉船機兵', captain: '幽靈艦長', jester: '彈跳玩偶機', mirror: '全像複製體', ringmaster: '表演主機', mutant: '失控融合體', chimera: '原型融合體' } },
  magic: { name: '魔法世界', icon: '🔮', color: '#d5a8ff', desc: '天空裂開一道門，魔力湧入大地。死者因咒語起身，活著的人開始學會施法。',
    rules: ['醫療品效果 +25%，自然恢復速度 +50%', '敵人受魔力強化，傷害 +10%', '擊倒敵人會掉落魔晶，並有機率釋放靈魂、恢復你的生命', '可製作星辰法杖'],
    bonus: { heal: 0.25, regen: 0.5 }, foe: { hp: 1, dmg: 1.1 }, drop: 'mana_crystal', weapon: 'star_staff',
    names: { listener: '盲眼食屍鬼', conductor: '冥途引路人', frostbit: '冰封亡骸', icefang: '霜狼妖', snowbeast: '雪山巨魔', walker: '亡骸', runner: '血僕', bloater: '毒沼術士', brute: '石像鬼', nurse: '墮落治療師', crawler: '洞窟魔', boss: '岩石巨魔', screamer: '報喪女妖', stalker: '暗影', breaker: '攻城魔像', soldier: '骸骨騎士', titan: '遠古惡魔', rat: '詛咒鼠', butcher: '牛頭人', mannequin: '活化雕像', clown: '瘋狂弄臣', miner: '地底苦力', foreman: '礦脈魔像', overlord: '滅世魔神', inmate: '亡靈囚徒', warden: '死靈典獄長', finner: '墮落人魚', crab: '岩甲蟹', jelly: '幽光水母', kraken: '海妖克拉肯', pirate: '溺亡海盜', captain: '詛咒船長', jester: '小惡魔', mirror: '鏡魔', ringmaster: '千面魔術師', mutant: '血肉畸變體', chimera: '合成獸奇美拉' } },
};
export const WORLD_IDS = Object.keys(WORLDS) as WorldId[];
export const PLOT_WORLD: Record<PlotId, WorldId> = { cure: 'doom', signal: 'doom', raven: 'doom', eden: 'tech', rift: 'magic' };
export const worldOf = (s: SaveData): WorldId => (s.plot ? PLOT_WORLD[s.plot.id] : 'doom');
/** 世界轉變的程度 0–1：隨章節加深，達成結局後為 1；chapters 為總章數 */
export const depthOf = (s: SaveData, chapters: number) => (!s.plot ? 0 : s.plot.end ? 1 : 0.45 + 0.55 * s.plot.ch / Math.max(1, chapters - 1));
export const worldBonus = (s: SaveData, stat: string) => WORLDS[worldOf(s)].bonus[stat] ?? 0;
export const DROP = { p: 0.35, min: 2, max: 4 };
/** 過載：波及半徑與占最大生命的傷害；靈魂：恢復量 */
export const ECHO = { tech: { p: 0.12, r: 2.8, dmg: 0.4 }, magic: { p: 0.15, hp: 6 } };

/** 目前遊玩中的世界；只影響名稱與外觀，由 Game 設定 */
let now: WorldId = 'doom';
export const setWorld = (w: WorldId) => { now = w; };
export const nowWorld = () => now;
export const foeName = (t: EnemyType, w: WorldId = now) => WORLDS[w].names[t] ?? ENEMIES[t].name;
/** 專屬配方：身處該世界，或已經擁有它的專屬武器（可繼續製作彈藥） */
export function recipeOpen(s: SaveData, r: Recipe): boolean {
  if (!r.world || worldOf(s) === r.world) return true;
  const d = WORLDS[r.world];
  return r.out === d.drop && [...s.inv, ...s.equip].some((x) => x?.id === d.weapon);
}

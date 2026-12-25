import type { Pet, PetKind } from './events.ts';
import type { Cost } from './recipes.ts';
import type { SaveData } from './save.ts';
import { canPay, pay } from './stock.ts';

/** 寵物進化：滿級後用素材進化一次，外觀改變、能力提升，並學會自動施放的大招 */
export interface Evo { name: string; icon: string; form: string; color: string; cost: Cost; move: string; cd: number; text: string }
/** 進化後的生命與攻擊倍率、體型 */
export const EVO = { hp: 1.5, dmg: 1.5, size: 1.3, howl: 0.25, howlSec: 8, r: 7 };
export const EVOS: Record<PetKind, Evo> = {
  dog: { name: '狼王來福', icon: '🐺', form: '嘯月狼王', color: '#9fc4ff', cost: { rift_shard: 4, hide: 20, sapphire2: 1, token: 120 }, move: '月嚎', cd: 18, text: `附近敵人嚇呆 2 秒，你的攻擊 +${EVO.howl * 100}%，持續 ${EVO.howlSec} 秒` },
  cat: { name: '影豹阿咪', icon: '🐆', form: '暗影豹', color: '#b98aff', cost: { rift_shard: 4, cloth: 20, amethyst2: 1, token: 120 }, move: '影襲', cd: 14, text: '瞬間閃到最多 5 個敵人身邊，各造成 2.5 倍傷害' },
  hawk: { name: '雷鷹小灰', icon: '🦅', form: '雷光鷹', color: '#ffe26a', cost: { rift_shard: 4, silver_bar: 6, topaz2: 1, token: 120 }, move: '落雷', cd: 15, text: '召來三道落雷，各造成 3.5 倍傷害並麻痺 1 秒' },
  bear: { name: '岩甲大福', icon: '🐻', form: '岩甲巨熊', color: '#ffb06a', cost: { rift_shard: 4, iron_bar: 20, ruby2: 1, token: 120 }, move: '震地', cd: 18, text: '重踏地面，周圍敵人受 2.5 倍傷害並暈眩 1.5 秒' },
  griffin: { name: '蒼穹疾風', icon: '🦅', form: '蒼穹獅鷲', color: '#8fe8ff', cost: { rift_shard: 6, hide: 30, topaz2: 1, token: 180 }, move: '風暴俯衝', cd: 14, text: '捲起暴風，周圍敵人受 3 倍傷害並暈眩 1 秒' },
  drake: { name: '焚天小焰', icon: '🐉', form: '焚天飛龍', color: '#ff8a3a', cost: { rift_shard: 6, titan_bar: 6, ruby2: 1, token: 180 }, move: '烈焰吐息', cd: 16, text: '噴出火海，最多 6 個敵人受 3 倍傷害並燃燒' },
  drone: { name: '守望者阿嗶', icon: '🛰️', form: '守望者', color: '#5fe8ff', cost: { rift_shard: 4, parts: 20, sapphire2: 1, token: 120 }, move: '電磁脈衝', cd: 15, text: '放出電磁脈衝，周圍敵人受 2.5 倍傷害並麻痺 2 秒' },
};
export const EVO_LV = 10;
export const evoOf = (p: Pick<Pet, 'kind' | 'evo'> | undefined): Evo | null => (p?.evo ? EVOS[p.kind ?? 'dog'] : null);
export function evolve(s: SaveData, p: Pet): string | null {
  if (p.evo) return '已經進化過了';
  if (p.level < EVO_LV) return `寵物要先升到等級 ${EVO_LV}`;
  const c = EVOS[p.kind ?? 'dog'].cost;
  if (!canPay(s, c) || !pay(s, c)) return '材料不足';
  p.evo = true;
  return null;
}

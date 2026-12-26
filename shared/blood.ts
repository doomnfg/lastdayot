import type { SaveData } from './save.ts';
import { dayOf, isNight } from './rules.ts';
import { HORDE_EVERY, hordeTonight } from './events.ts';
import { outdoor } from './weather.ts';
import type { ZoneId } from './zones.ts';

/** 血月之夜：每 6 天一次，從第 5 天開始。敵人變強，掉落加倍 */
export const BLOOD = { from: 5, every: 6, hp: 1.4, dmg: 1.3, fast: 1.12, drop: 2, xp: 1.5, token: 0.35, cap: 1.6, pace: 0.5 };
/** 這個時間屬於哪一天的夜晚；凌晨算前一天 */
const evening = (t: number) => dayOf(Math.max(0, t - 360));
export const bloodDay = (d: number) => d >= BLOOD.from && (d - BLOOD.from) % BLOOD.every === 0;
export const isBlood = (t: number) => isNight(t) && bloodDay(evening(t));
/** 血月首領：當晚進入野外地圖幾秒後出現，每次血月只會出現一隻 */
export const LORD = { wait: 7, id: 'bloodlord', hp: 0.05, dmg: 0.015 };
export const lordReady = (s: SaveData) => bloodNow(s) && s.player.zone !== 'home' && s.lordDay !== evening(s.time);
export const lordDone = (s: SaveData) => { s.lordDay = evening(s.time); };
/** 依玩家等級調整強度 */
export const lordPower = (lv: number) => ({ hp: 0.8 + lv * LORD.hp, dmg: 0.8 + lv * LORD.dmg });
/** 還有幾天；0 為今晚 */
export function bloodIn(t: number): number { let d = evening(t); const from = d; while (!bloodDay(d)) d++; return d - from; }
/** 今晚是屍潮之夜（包含已經守完的）；避難所不再加上血月 */
export const hordeNight = (s: SaveData) => hordeTonight(s) || s.horde.next - evening(s.time) === HORDE_EVERY;
/** 只影響一般的戶外地圖，村莊、副本與挑戰模式不受影響 */
export const bloodZone = (s: SaveData, z: ZoneId) => outdoor(z) && !['village', 'realm', 'maze', 'abyss'].includes(z) && !s.mode && !s.rush && !s.arena && !s.visit && s.week === undefined;
export const bloodNow = (s: SaveData, z: ZoneId = s.player.zone) => bloodZone(s, z) && isBlood(s.time) && !(z === 'home' && hordeNight(s));

// 特殊護身符（這個檔案不可載入其他模組，items.ts 會先用到它）：效果、冷卻、來源與數值都集中在這裡；現場的觸發與特效在 client/src/charmrun.ts
import type { SaveData } from './save.ts';
import type { EnemyType } from './zones.ts';

export type CharmId = 'ice_charm' | 'gear_charm' | 'lock_charm' | 'moon_charm' | 'chaos_charm' | 'gill_charm' | 'phoenix_charm' | 'hourglass_charm' | 'scarab_charm' | 'twin_charm';
/** 各效果的數值；比例以 1 為 100%，時間為秒 */
export const CV = {
  ice: { p: 0.25, sec: 1.5, slow: 3 }, gear: { r: 3, dmg: 0.4 }, lock: { below: 0.3, sec: 4, haste: 0.3, guard: 0.3 }, moon: { heal: 0.04 }, chaos: { stun: 0.6 }, gill: { regen: 0.4, dmg: 0.25 },
  phoenix: { hp: 0.4, r: 5, stun: 2, burn: 6 }, glass: { p: 0.15 }, scarab: { token: 0.3, score: 1 }, twin: { dmg: 0.5, delay: 0.22 },
};
export interface CharmDef { name: string; /** 首領掉落 */ boss?: EnemyType; /** 拍賣會的參考價 */ price?: number; /** 冷卻秒數；0 為沒有冷卻 */ cd: number; text: string; note?: string; from: string; color: string; /** 分解可得的異界結晶 */ scrap: number }
const pct = (v: number) => `${Math.round(v * 100)}%`, SALE = '友克鑫拍賣會（河谷城），大約每 6 天出現一種';
export const CHARMS: Record<CharmId, CharmDef> = {
  ice_charm: { name: '冰心吊墜', boss: 'snowbeast', cd: 6, text: `受到近身攻擊時，${pct(CV.ice.p)} 機率凍住攻擊者 ${CV.ice.sec} 秒；首領改為減速 ${CV.ice.slow} 秒`, from: '雪嶺巨獸的首領寶箱', color: '#8fe0ff', scrap: 6 },
  gear_charm: { name: '震地齒輪', boss: 'foreman', cd: 5, text: `重擊命中時放出震波，對目標周圍 ${CV.gear.r} 公尺造成該擊 ${pct(CV.gear.dmg)} 傷害`, from: '鑽頭督工的首領寶箱', color: '#ffb04a', scrap: 6 },
  lock_charm: { name: '斷鎖徽章', boss: 'warden', cd: 60, text: `受傷後生命低於 ${pct(CV.lock.below)} 時，${CV.lock.sec} 秒內移動速度 +${pct(CV.lock.haste)}、受到的傷害 −${pct(CV.lock.guard)}，並且不受地形減速`, from: '典獄長的首領寶箱', color: '#cfd8e0', scrap: 6 },
  moon_charm: { name: '血月墜', boss: 'bloodlord', cd: 1, text: `親手擊倒敵人時恢復 ${pct(CV.moon.heal)} 生命上限`, from: '緋紅領主的首領寶箱', color: '#ff5a6a', scrap: 6 },
  chaos_charm: { name: '混沌之眼', boss: 'chimera', cd: 6, text: '武器命中時附帶一次隨機屬性：火焰燃燒、寒冰減速或雷電暈眩，剛好是敵人的弱點時傷害提高', from: '原型體・奇美拉的首領寶箱', color: '#b46aff', scrap: 6 },
  gill_charm: { name: '深淵之鰓', boss: 'kraken', cd: 0, text: `體力恢復 +${pct(CV.gill.regen)}；體力重新回滿後，下一次武器命中傷害 +${pct(CV.gill.dmg)}`, from: '深海巨妖的首領寶箱', color: '#3fd0c0', scrap: 6 },
  phoenix_charm: { name: '不死鳥之羽', price: 600, cd: 0, text: `倒下時以 ${pct(CV.phoenix.hp)} 生命重新站起，並燃燒周圍 ${CV.phoenix.r} 公尺的敵人`, note: '每個遊戲日一次；急救醫術的「起死回生」會先生效', from: SALE, color: '#ff8a3a', scrap: 10 },
  hourglass_charm: { name: '時之沙漏', price: 520, cd: 0, text: `施放職業技能時，${pct(CV.glass.p)} 機率不進入冷卻`, note: '終極技能與組合技不適用', from: SALE, color: '#ffe08a', scrap: 10 },
  scarab_charm: { name: '點金聖甲蟲', price: 420, cd: 0, text: `親手打倒敵人得到的金幣 +${pct(CV.scarab.token)}，首領寶箱的品質分數 +${CV.scarab.score}`, note: '不影響拉霸、賭場、交易與任務報酬', from: SALE, color: '#ffd24a', scrap: 10 },
  twin_charm: { name: '雙生靈鏡', price: 560, cd: 20, text: `武器命中後，鏡影再打一次，造成該擊 ${pct(CV.twin.dmg)} 傷害`, from: SALE, color: '#c8d8ff', scrap: 10 },
};
export const CHARM_IDS = Object.keys(CHARMS) as CharmId[];
export const isCharm = (id: unknown): id is CharmId => typeof id === 'string' && Object.hasOwn(CHARMS, id);
/** 物品說明：效果、冷卻與來源 */
export const charmDesc = (id: CharmId) => { const d = CHARMS[id]; return `${d.text}。${d.cd ? `冷卻 ${d.cd} 秒。` : ''}${d.note ? `${d.note}。` : ''}護符不會損壞。來源：${d.from}。`; };

// ---------- 首領掉落 ----------
/** 依寶箱品質（銅、銀、金、彩）的機率；連續沒掉到第 PITY 次必得 */
export const CHARM_ODDS = [0.04, 0.07, 0.11, 0.16], PITY = 10;
/** 存檔：各首領連續沒掉的次數、不死鳥之羽最近發動的日子 */
export interface CharmState { miss?: Partial<Record<EnemyType, number>>; rose?: number }
export const charmOf = (t: EnemyType) => CHARM_IDS.find((id) => CHARMS[id].boss === t);
/** 只在首領寶箱成立時呼叫 */
export function rollCharm(s: SaveData, t: EnemyType, q: number, R: () => number = Math.random): CharmId | null {
  const id = charmOf(t); if (!id) return null;
  const c = (s.charm ??= {}), miss = (c.miss ??= {}), n = miss[t] ?? 0;
  if (R() < CHARM_ODDS[q] || n + 1 >= PITY) { delete miss[t]; return id; }
  miss[t] = n + 1; return null;
}
/** 不死鳥之羽：戴著且今天還沒發動過就記錄並回傳 true */
export function featherRise(s: SaveData, worn: CharmId | null): boolean {
  const day = Math.floor(s.time / 1440); if (worn !== 'phoenix_charm' || s.charm?.rose === day) return false;
  (s.charm ??= {}).rose = day; return true;
}
/** 輪迴後只留下保底次數；日子重新計算 */
export const keepCharm = (c: CharmState | undefined): CharmState | undefined => (c?.miss && Object.keys(c.miss).length ? { miss: c.miss } : undefined);
export function validCharm(x: unknown): boolean {
  if (x === undefined) return true; if (typeof x !== 'object' || !x || Array.isArray(x)) return false;
  const c = x as CharmState, int = (n: unknown, hi: number) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= hi;
  return Object.keys(c).every((k) => k === 'miss' || k === 'rose') && (c.rose === undefined || int(c.rose, 1e7)) && (c.miss === undefined || (typeof c.miss === 'object' && !!c.miss && Object.entries(c.miss).every(([t, n]) => !!charmOf(t as EnemyType) && int(n, PITY - 1))));
}
/** 金幣加成；小數部分依機率進位，長期平均剛好 */
export const goldUp = (n: number, R: () => number = Math.random) => { const x = n * CV.scarab.token, k = Math.floor(x); return n + k + (R() < x - k ? 1 : 0); };

// ---------- 收藏 ----------
/** 拍賣會限定的種類 */
export const SOLD = CHARM_IDS.filter((id) => CHARMS[id].price);
/** 已收集的種類；登錄在圖鑑裡 */
export const charmsGot = (s: SaveData) => CHARM_IDS.filter((id) => s.codex.items.includes(id));

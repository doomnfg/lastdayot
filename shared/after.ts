import type { ItemId } from './items.ts';
import type { PlotId } from './plot.ts';
import { buildHp, dayOf, hourOf } from './rules.ts';
import type { SaveData } from './save.ts';

/** 結局的後續影響：每條主線以最近一次達成的結局為準 */
export interface After { end: string; /** 上次送達物資或修補的遊戲時間 */ last: number }
export interface AfterDef { text: string; /** 直接加到對應能力 */ bonus?: Record<string, number>; /** 固定天數送到避難所的物資 */ gift?: { every: number; from: string; note: string; items: [ItemId, number][] } }
export const AFTER: Record<string, AfterDef> = {
  'cure:dawn': { text: '河谷村診所開始販售「七號血清」，一劑恢復 200 生命。' },
  'cure:blood': { text: '診所不再向你收治療費；但你失去免疫力，受到的傷害 +3%。', bonus: { guard: -0.03 } },
  'cure:ark': { text: '方舟計畫每 4 天派無人機送來醫療與彈藥補給。', gift: { every: 4, from: '方舟計畫', note: '箱子上印著你的名單編號。', items: [['medkit', 2], ['ammo_9mm', 25], ['canned', 3]] } },
  'cure:ash': { text: '沒有了菌株，感染逐漸衰退：屍潮的數量減少四分之一。' },
  'signal:together': { text: '同機的人每 4 天託韓子維空投一箱心意。', gift: { every: 4, from: '信天翁號', note: '裡面有一張孩子畫的圖：一間亮著燈的房子。', items: [['blueprint', 2], ['parts', 3], ['seeds', 6]] } },
  'signal:alone': { text: '你學會了只靠自己：開新箱子時多 15% 機率多一份物資。', bonus: { scavenge: 0.15 } },
  'signal:keeper': { text: '循著燈光來的人越來越多，每 2 天有人留下謝禮，村莊聲望也會增加。', gift: { every: 2, from: '循光而來的人', note: '「謝謝你把燈點著。」', items: [['token', 8], ['cloth', 4], ['canned', 1]] } },
  'signal:static': { text: '你習慣了安靜：潛行時被發現的距離再減少 20%。', bonus: { stealth: 0.2 } },
  'eden:symbiosis': { text: '伊甸學會了幫忙而不是代勞：弓與槍械傷害 +10%，經驗 +10%。', bonus: { ranged: 0.1, xp: 0.1 } },
  'eden:commons': { text: '大家共同維護的工廠，每 3 天送來一箱零件與能源電池。', gift: { every: 3, from: '河谷村工坊', note: '箱蓋上貼著十幾張便條，每一張都是使用說明。', items: [['parts', 4], ['energy_cell', 15], ['scrap', 6]] } },
  'eden:throne': { text: '巡邏機每天送來代幣；但時時刻刻都在監視的人很難入睡，自然恢復速度降低。', bonus: { regen: -0.25 }, gift: { every: 1, from: '巡邏機', note: '「管理員，今日街道秩序良好。」', items: [['token', 14]] } },
  'eden:silence': { text: '安靜下來的世界教會你傾聽：潛行時被發現的距離再減少 15%，採集雙倍機率 +10%。', bonus: { stealth: 0.15, harvest: 0.1 } },
  'rift:stars': { text: '門另一側的旅人每 3 天留下謝禮。', gift: { every: 3, from: '門後的旅人', note: '袋口用一縷星光繫著。', items: [['mana_crystal', 15], ['medkit', 2], ['blueprint', 1]] } },
  'rift:spring': { text: '村裡的孩子學會了治療術：醫療品效果 +20%。', bonus: { heal: 0.2 } },
  'rift:dusk': { text: '魔法消失了，手上的力氣卻留了下來：近戰傷害 +10%，受到的傷害 −3%。', bonus: { melee: 0.1, guard: 0.03 } },
  'rift:witch': { text: '死者向你低頭：近戰與遠程傷害 +15%；但影子也在吞噬你，受到的傷害 +5%。', bonus: { melee: 0.15, ranged: 0.15, guard: -0.05 } },
  'cure:names': { text: '周以安住進了河谷村診所，解藥從此不缺：醫療品效果 +25%，生命上限 +20。', bonus: { heal: 0.25, vitality: 20 } },
  'signal:chorus': { text: '信天翁號成了固定班機，每 3 天帶回外面的消息與物資。', gift: { every: 3, from: '信天翁號', note: '「副駕駛座還替你留著。韓子維。」', items: [['blueprint', 3], ['parts', 4], ['medkit', 2], ['token', 15]] } },
  'eden:morning': { text: '伊甸每天早上都會道早安，還幫忙注意周圍：弓與槍械傷害 +12%，經驗 +12%，開新箱子時多 10% 機率多一份物資。', bonus: { ranged: 0.12, xp: 0.12, scavenge: 0.1 } },
  'rift:lullaby': { text: '夜裡總有人輕輕唱著歌：自然恢復 +60%，醫療品效果 +15%，近戰傷害 +8%。', bonus: { regen: 0.6, heal: 0.15, melee: 0.08 } },
  'raven:unmasked': { text: '阿辰住進避難所，會慢慢修好受損的牆與家具；路上不再有人攔路，移動消耗的食物與水分減半。' },
  'raven:home': { text: '阿辰住進避難所，會慢慢修好受損的牆與家具。可以找他聊天。' },
  'raven:debt': { text: '路上不再有人攔路，移動消耗的食物與水分減半。' },
  'raven:crown': { text: '掠奪者每天上繳代幣；但村民對你有戒心，村莊物價 +10%。', gift: { every: 1, from: '渡鴉的手下', note: '紙條上只有一隻紅色的鳥。', items: [['token', 12]] } },
};
export const endOf = (s: SaveData, plot: PlotId) => s.after?.[plot]?.end;
/** 阿辰是否回家同住 */
export const chenHome = (s: SaveData) => ['home', 'unmasked'].includes(endOf(s, 'raven') ?? '');
export const hasEnd = (s: SaveData, key: string) => { const [p, e] = key.split(':'); return endOf(s, p as PlotId) === e; };
const active = (s: SaveData) => Object.entries(s.after ?? {}).map(([p, a]) => ({ a: a!, d: AFTER[`${p}:${a!.end}`] }));
export const afterBonus = (s: SaveData, stat: string) => active(s).reduce((n, { d }) => n + (d.bonus?.[stat] ?? 0), 0);
export const setAfter = (s: SaveData, plot: PlotId, end: string) => { s.after = { ...s.after, [plot]: { end, last: s.time } }; };
/** 舊存檔依達成過的結局補上 */
export function upgradeAfter(s: SaveData) {
  if (s.after || !s.ends?.length) return;
  for (const k of s.ends) { const [p, e] = k.split(':'); setAfter(s, p as PlotId, e); }
  if (s.plot?.end) setAfter(s, s.plot.id, s.plot.end);
}
export interface Gift { from: string; note: string; items: [ItemId, number][]; rep: number }
/** 早上 7 點後送達；離家多天只會收到一份 */
export function dueGifts(s: SaveData): Gift[] {
  if (hourOf(s.time) < 7) return [];
  return active(s).flatMap(({ a, d }) => {
    if (!d.gift || dayOf(s.time) - dayOf(a.last) < d.gift.every) return [];
    a.last = s.time;
    return [{ from: d.gift.from, note: d.gift.note, items: d.gift.items, rep: a.end === 'keeper' ? 4 : 0 }];
  });
}
/** 阿辰修補建築：每 10 分鐘恢復耐久上限的 2%；回傳是否有修到 */
export function chenFix(s: SaveData): boolean {
  const a = s.after?.raven;
  if (!a || !chenHome(s)) return false;
  const k = (s.time - a.last) / 10 * 0.02;
  if (k < 0.02) return false;
  a.last = s.time;
  if (s.horde.wave) return false; // 屍潮時躲在屋裡
  let hit = false;
  for (const b of s.builds) { const max = buildHp(b); if (b.hp < max) { b.hp = Math.min(max, b.hp + max * k); hit = true; } }
  return hit;
}
export const validAfter = (x: unknown) => typeof x === 'object' && x !== null && !Array.isArray(x)
  && Object.entries(x).every(([p, a]) => typeof a === 'object' && a !== null && Object.hasOwn(AFTER, `${p}:${a.end}`) && Number.isFinite(a.last) && a.last >= 0);

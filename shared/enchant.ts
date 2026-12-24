import { item } from './items.ts';

/** 附魔：每件裝備一種，記在物品的 e 欄位，格式為「種類＋等級」，例如 flame2 */
export type ArmsEnchant = 'flame' | 'frost' | 'thunder' | 'holy' | 'soul';
export type WearEnchant = 'ward' | 'vigor' | 'thorns' | 'phantom' | 'fleet';
export type EnchantId = ArmsEnchant | WearEnchant;
type Vals = [number, number, number];
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`;
/** 命中時的附帶效果；說明文字與戰鬥計算共用 */
export const EX = { flame: { r: 2.5, dmg: 0.4 }, frost: { sec: 1.2 }, thunder: { p: 0.35, r: 6, dmg: 0.5 } };
export interface EnchantDef { name: string; icon: string; color: string; arms: boolean; v: Vals; text: (n: number) => string }
export const ENCHANTS: Record<EnchantId, EnchantDef> = {
  flame: { name: '烈焰', icon: '🔥', color: '#ff7a2e', arms: true, v: [0.2, 0.3, 0.4], text: (n) => `命中時 ${pct(n)} 機率引爆火焰，周圍敵人受到 ${pct(EX.flame.dmg)} 傷害並燃燒` },
  frost: { name: '寒霜', icon: '❄️', color: '#7fd4ff', arms: true, v: [0.1, 0.16, 0.24], text: (n) => `命中時減速，${pct(n)} 機率凍結 ${EX.frost.sec} 秒（巨型與首領減半）` },
  thunder: { name: '雷鳴', icon: '⚡', color: '#c9b8ff', arms: true, v: [1, 2, 3], text: (n) => `命中時 ${pct(EX.thunder.p)} 機率放出閃電，連鎖 ${n} 個敵人，各受到 ${pct(EX.thunder.dmg)} 傷害` },
  holy: { name: '聖光', icon: '✨', color: '#ffe58a', arms: true, v: [0.1, 0.18, 0.28], text: (n) => `對喪屍與怪物傷害 +${pct(n)}（動物與人類除外）` },
  soul: { name: '噬魂', icon: '💜', color: '#c06bff', arms: true, v: [3, 5, 8], text: (n) => `親手擊倒敵人時恢復 ${n} 點生命` },
  ward: { name: '守護', icon: '🛡️', color: '#8fb8ff', arms: false, v: [0.015, 0.03, 0.05], text: (n) => `減傷 +${pct(n)}` },
  vigor: { name: '活力', icon: '❤️', color: '#ff8a8a', arms: false, v: [8, 16, 28], text: (n) => `生命上限 +${n}` },
  thorns: { name: '荊棘', icon: '🌵', color: '#8fd86a', arms: false, v: [0.08, 0.15, 0.25], text: (n) => `被敵人打傷時反彈 ${pct(n)} 傷害` },
  phantom: { name: '幻影', icon: '👻', color: '#c8c8e8', arms: false, v: [0.015, 0.03, 0.05], text: (n) => `${pct(n)} 機率閃開近身攻擊` },
  fleet: { name: '疾風', icon: '🍃', color: '#8affc8', arms: false, v: [0.01, 0.02, 0.035], text: (n) => `移動速度 +${pct(n)}` },
};
export const ENCHANT_IDS = Object.keys(ENCHANTS) as EnchantId[];
export const ENCHANT_MAX = 3;
const ROMAN = ['I', 'II', 'III'];
/** 武器、護甲與盾牌可附魔；工具與背包不行 */
export const canEnchant = (id: string) => { const d = item(id); return d.cat === '武器' || !!d.armor || !!d.block; };
export const enchantsFor = (id: string) => (canEnchant(id) ? ENCHANT_IDS.filter((e) => ENCHANTS[e].arms === (item(id).cat === '武器')) : []);
export function splitEnchant(e: string | undefined): { k: EnchantId; lv: number } | null {
  if (!e) return null;
  const k = e.slice(0, -1) as EnchantId, lv = Number(e.slice(-1));
  return Object.hasOwn(ENCHANTS, k) && lv >= 1 && lv <= ENCHANT_MAX ? { k, lv } : null;
}
export const enchantName = (e: string) => { const x = splitEnchant(e); return x ? `${ENCHANTS[x.k].name} ${ROMAN[x.lv - 1]}` : ''; };
export const enchantText = (e: string) => { const x = splitEnchant(e); return x ? ENCHANTS[x.k].text(ENCHANTS[x.k].v[x.lv - 1]) : ''; };
export const enchantColor = (e: string | undefined) => { const x = splitEnchant(e); return x ? ENCHANTS[x.k].color : ''; };
/** 一件裝備上某種附魔的數值；沒有就是 0 */
export const enchantOn = (e: string | undefined, k: EnchantId) => { const x = splitEnchant(e); return x?.k === k ? ENCHANTS[k].v[x.lv - 1] : 0; };
export const validEnchant = (id: string, e: unknown) => { if (e === undefined) return true; const x = typeof e === 'string' ? splitEnchant(e) : null; return !!x && enchantsFor(id).includes(x.k); };

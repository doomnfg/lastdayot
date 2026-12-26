import { closeTo } from './bond.ts';
import { bankAdd } from './townbank.ts';
import { giveItem } from './inventory.ts';
import type { ItemId } from './items.ts';
import { MEALS } from './meal.ts';
import { worth } from './market.ts';
import { payRest } from './put.ts';
import type { Cost } from './recipes.ts';
import { gainXp, xpNeed } from './rules.ts';
import type { SaveData } from './save.ts';
import { pay, snapshot } from './stock.ts';
import { TIERS, townTier, wealth } from './growth.ts';
import { feeOf } from './academy.ts';
import { tomeSum } from './tomes.ts';
import { gainRep, priceOf, usedToday, useToday, villageDay } from './village.ts';
import { rng } from './worldgen.ts';

export { bankNow, BANK, bankOut, dayGain, rateOf } from './townbank.ts';
export { almsLv, almsOf, ALMS, bless, BLESS, blessLock, blessMin, blessNow, blessPrice, blessSwap, blessText, donate, GIVES, LEVELS, ORACLE } from './bless.ts';

// ---------- 城鎮建設 ----------
/** 每份建設基金的材料，輪流要不同的東西；店鋪投資也會計入繁榮度 */
export const FUND: Cost[] = [{ token: 40, plank: 30 }, { token: 40, stone: 40 }, { token: 40, iron_bar: 10 }, { token: 40, brick: 20 }, { token: 40, cloth: 25 }];
export const FUND_REP = 4;
export const fundCost = (s: SaveData) => FUND[(s.village.fund ?? 0) % FUND.length];
export const fundLock = (s: SaveData) => (wealth(s) >= TIERS[2].need ? '河谷城已經建設完成' : null);
export function fund(s: SaveData): { err?: string; up?: string } {
  const err = fundLock(s); if (err) return { err };
  if (!payRest(s, 'shop:fund', fundCost(s))) return { err: '材料不足' };
  s.village.fund = (s.village.fund ?? 0) + 1;
  return { up: gainRep(s, FUND_REP) };
}
/** 剛升格時回傳新的等級，並記住已經慶祝過 */
export function tierUp(s: SaveData): 1 | 2 | null { const t = townTier(s); if (!t || t <= (s.village.tier ?? 0)) return null; s.village.tier = t; return t; }

// ---------- 烘焙坊（鎮） ----------
const MENU = Object.keys(MEALS).filter((id) => !id.startsWith('pill_') && !id.startsWith('wine') && !['star_feast', 'spirit_soup', 'iron_grill', 'bone_broth', 'twin_platter', 'dew_salad', 'frost_sorbet', 'bolt_curry'].includes(id)) as ItemId[];
export const BAKE = { pick: 4, stock: 3 };
/** 今天出爐的四種料理 */
export function bakeOf(day: number): ItemId[] { const R = rng(day * 4177 + 53), a = [...MENU], out: ItemId[] = []; while (out.length < BAKE.pick) out.push(a.splice(Math.floor(R() * a.length), 1)[0]); return out; }
export const bakePrice = (s: SaveData, id: ItemId) => priceOf(s, Math.max(6, Math.ceil(worth(id) * 1.4)), 'baker');
export function bakeBuy(s: SaveData, i: number): string | null {
  const id = bakeOf(villageDay(s))[i]; if (!id || townTier(s) < 1) return '還沒開張';
  if (usedToday(s, `bake:${i}`) >= BAKE.stock) return '今天賣完了';
  const undo = snapshot(s); if (!pay(s, { token: bakePrice(s, id) })) return '金幣不足';
  if (giveItem(s, id, 1)) { undo(); return '背包已滿'; }
  useToday(s, `bake:${i}`); return null;
}
/** 今天還能免費試吃幾份；和阿麥三顆心後多 1 份 */
export const freeLeft = (s: SaveData) => Math.max(0, (closeTo(s, 'baker') ? 2 : 1) - usedToday(s, 'bake:free'));
/** 和荷官三顆心：每天送幾枚金幣；不影響賭局的輸贏 */
export const TREAT = 6;
export const treatLock = (s: SaveData): string | null => (!closeTo(s, 'dealer') ? '三顆心後開放' : usedToday(s, 'treat') ? '今天領過了' : null);
export function treat(s: SaveData): string | null { const why = treatLock(s); if (why) return why; const undo = snapshot(s); if (giveItem(s, 'token', TREAT)) { undo(); return '背包已滿'; } useToday(s, 'treat'); return null; }
export function bakeFree(s: SaveData): string | null {
  if (townTier(s) < 1) return '還沒開張'; if (!freeLeft(s)) return '今天已經試吃過了';
  const undo = snapshot(s); if (giveItem(s, 'grilled_corn', 1)) { undo(); return '背包已滿'; } useToday(s, 'bake:free'); return null;
}

// ---------- 書院（鎮） ----------
export const STUDY = { price: 25, share: 0.06, shards: 2, shard: 14 };
export const lessonXp = (s: SaveData) => Math.max(30, Math.round(xpNeed(s.player.level) * STUDY.share * (1 + tomeSum(s, 'lesson') / 100)));
export const copyMax = (s: SaveData) => STUDY.shards + tomeSum(s, 'copy');
/** 每天一堂課，獲得升級所需 6% 的經驗；回傳升了幾級 */
export function lesson(s: SaveData): { err?: string; xp?: number; up?: number } {
  if (townTier(s) < 1) return { err: '還沒開張' }; if (usedToday(s, 'lesson')) return { err: '今天的課上完了，明天再來' };
  if (!pay(s, { token: feeOf(s, STUDY.price) })) return { err: '金幣不足' };
  useToday(s, 'lesson'); const xp = lessonXp(s); return { xp, up: gainXp(s, xp) };
}
export function copyShard(s: SaveData): string | null {
  if (townTier(s) < 1) return '還沒開張'; if (usedToday(s, 'copy') >= copyMax(s)) return '今天抄完了';
  const undo = snapshot(s); if (!pay(s, { token: feeOf(s, STUDY.shard) })) return '金幣不足';
  if (giveItem(s, 'blueprint', 1)) { undo(); return '背包已滿'; } useToday(s, 'copy'); return null;
}
// ---------- 銀行（城） ----------
export const deposit = (s: SaveData, n: number) => (townTier(s) < 2 ? '還沒開張' : bankAdd(s, n));

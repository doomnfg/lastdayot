import { rollAffix } from './affix.ts';
import { newStack } from './inventory.ts';
import type { Stack } from './inventory.ts';
import { isItem, item } from './items.ts';
import type { ItemId } from './items.ts';
import { worth } from './market.ts';
import type { SaveData } from './save.ts';
import { canGear, canSell, gearWorth } from './stall.ts';
import { giveItem } from './inventory.ts';
import { pay, snapshot, sources, stock } from './stock.ts';
import { townTier } from './growth.ts';
import { usedToday, useToday, villageDay } from './village.ts';
import { rng } from './worldgen.ts';

/** 友克鑫拍賣會：河谷城開放。每天五件拍品與玩家委託的東西，和 NPC 買家輪流喊價 */
export const AUCTION = { lots: 5, consign: 2, fee: 0.1, /** 一批物資的參考總價上限 */ batch: 150 };
export interface Rival { name: string; icon: string; say: string[]; out: string }
export const RIVALS: Rival[] = [
  { name: '收藏家瑪洛', icon: '🧐', say: ['這件我找很久了。', '再加一點，無妨。'], out: '……留給有緣人吧。' }, { name: '軍火商羅格', icon: '🧔', say: ['我出更高！', '這點錢算什麼！'], out: '哼，買貴了可別後悔。' },
  { name: '鐘錶匠倪老', icon: '👴', say: ['嗯，值這個價。', '老朽跟一手。'], out: '老了，跟不上囉。' }, { name: '蒙面買家', icon: '🎭', say: ['……加價。', '……我要。'], out: '……（默默放下號碼牌）' },
  { name: '古董商芙蘭', icon: '💃', say: ['人家也想要嘛！', '再加一口～'], out: '好吧，讓給你囉。' }, { name: '船長海克', icon: '🧑‍✈️', say: ['全速前進！', '再來一槓！'], out: '返航，返航。' },
  { name: '貴族少爺', icon: '🤵', say: ['記在我帳上。', '本少爺看上了。'], out: '無聊，不玩了。' }, { name: '鍊金師朵拉', icon: '👩‍🔬', say: ['研究需要它！', '經費還夠！'], out: '經費……用完了。' },
];
/** 沒有參考價的裝備在拍賣會的估價；攤位與市集都不能賣，只有這裡收 */
const RARE = new Set(['azure_sword', 'army_halberd', 'soul_scythe', 'dragon_lance', 'hunter_blade']), FEST = /^(santa_hat|party_hat|tiger_hat|bamboo_hat|rabbit_ears|pumpkin_head)$/;
const special = (id: string) => (RARE.has(id) ? 380 : FEST.test(id) ? 40 : id.startsWith('medic_') ? 60 : 200);
const OTHER: Partial<Record<ItemId, number>> = { gene2: 110, gene3: 320, rift_shard: 40, curio: 20, guild_seal: 25 };
/** 裝備在拍賣會的估價 */
export function valueOf(x: Stack): number {
  if (!item(x.id).dur) return (worth(x.id) || (OTHER[x.id as ItemId] ?? 0)) * x.n;
  if (worth(x.id)) return gearWorth(x);
  const full = item(x.id).dur!; return special(x.id) * (0.3 + 0.7 * Math.min(1, (x.d ?? full) / full)) * (1 + (x.u ?? 0) * 0.15 + (x.a?.length ?? 0) * 0.15 + (x.e ? 0.2 : 0)) + (x.g ?? []).reduce((a, k) => a + worth(k) * 0.6, 0);
}
// ---------- 當天的拍品 ----------
const PLAIN: [ItemId, number][] = [['skill_book', 2], ['gene1', 2], ['treasure_map', 2], ['ruby2', 1], ['emerald2', 1], ['sapphire2', 1], ['topaz2', 1], ['amethyst2', 1], ['blueprint', 5], ['rift_shard', 3], ['titan_ore', 12], ['meteor_ore', 8], ['curio', 3], ['gene2', 1], ['guild_seal', 3]];
const ARMS: ItemId[] = ['rifle', 'smg', 'shotgun', 'mallet', 'cutlass', 'titan_sword'].filter((x) => isItem(x)) as ItemId[];
const GRAND: ItemId[] = ['gene3', 'ruby3', 'emerald3', 'sapphire3', 'topaz3', 'amethyst3', 'egg_griffin', 'egg_drake', 'storm_bow', 'blood_blade', 'quake_hammer', 'frost_smg', 'dragon_shotgun', 'judge_rifle', 'azure_sword', 'army_halberd', 'soul_scythe', 'dragon_lance'];
/** 最後一件是壓軸；重新載入結果相同 */
export function lotsOf(day: number): Stack[] {
  const R = rng(day * 7919 + 331), pool = [...PLAIN], take = <T>(a: T[]) => a.splice(Math.floor(R() * a.length), 1)[0];
  const arm = (id: ItemId, n: number): Stack => { const a = item(id).cat === '武器' ? rollAffix(id, R, n) : []; return { ...newStack(id), ...(a.length ? { a } : {}) }; };
  const out: Stack[] = [0, 1, 2].map(() => { const [id, n] = take(pool); return { ...newStack(id), n }; });
  out.push({ ...arm(ARMS[Math.floor(R() * ARMS.length)], 2), u: 1 }, arm(GRAND[Math.floor(R() * GRAND.length)], 2)); return out;
}
// ---------- 喊價 ----------
export interface Show { value: number; /** 目前價格；還沒有人出價時為起標價 */ price: number; /** −1 沒有人、−2 玩家，其餘為 rivals 的索引 */ lead: number; rivals: { who: number; cap: number; out?: true }[] }
export const NONE = -1, YOU = -2;
export const stepOf = (x: Show) => Math.max(1, Math.round(x.price * 0.07));
/** 下一口最少要出多少 */
export const nextBid = (x: Show) => (x.lead === NONE ? x.price : x.price + stepOf(x));
export function newShow(value: number, start: number, R: () => number, hot = false): Show {
  const who = RIVALS.map((_, i) => i), n = 4 + (R() < 0.5 ? 1 : 0), rivals = Array.from({ length: n }, () => ({ who: who.splice(Math.floor(R() * who.length), 1)[0], cap: Math.round(value * ((hot ? 0.65 : 0.55) + R() * 0.9)) }));
  return { value, price: Math.max(1, Math.round(value * start)), lead: NONE, rivals };
}
/** 買家出一口價；沒有人願意再加時回傳 null */
export function rivalBid(x: Show, R: () => number): number | null {
  const need = nextBid(x), able = x.rivals.flatMap((r, i) => (i !== x.lead && r.cap >= need ? [i] : [])); if (!able.length) return null;
  const i = able[Math.floor(R() * able.length)]; x.price = Math.min(x.rivals[i].cap, need + (R() < 0.2 ? stepOf(x) * 2 : 0)); x.lead = i; return i;
}
/** 新放棄的買家 */
export const quitters = (x: Show): number[] => x.rivals.flatMap((r, i) => { if (r.out || i === x.lead || r.cap >= nextBid(x)) return []; r.out = true; return [i]; });
/** 玩家出價；big 為氣勢加價：多加三口，讓其他人的底線降低 6% */
export function youBid(x: Show, big = false): number { const p = nextBid(x) + (big ? stepOf(x) * 3 : 0); x.price = p; x.lead = YOU; if (big) for (const r of x.rivals) r.cap = Math.round(r.cap * 0.94); return p; }
// ---------- 競標 ----------
export const lotDone = (s: SaveData, i: number) => usedToday(s, `auc:${i}`) > 0;
export function openLot(s: SaveData, i: number): { err: string } | { st: Stack; show: Show; R: () => number } {
  const day = villageDay(s), st = lotsOf(day)[i]; if (townTier(s) < 2) return { err: '還沒開張' }; if (!st) return { err: '沒有這件拍品' }; if (lotDone(s, i)) return { err: '這件拍品已經結標了' };
  if (!s.inv.includes(null)) return { err: '背包要先空出一格' };
  useToday(s, `auc:${i}`); const R = rng(day * 131 + i * 17 + 5); return { st, show: newShow(valueOf(st), 0.5, R, i === AUCTION.lots - 1), R };
}
/** 落槌：付款並收下；失敗時不扣款 */
export function winLot(s: SaveData, st: Stack, price: number): string | null { const i = s.inv.indexOf(null); if (i < 0) return '背包已滿'; if (!pay(s, { token: price })) return '代幣不足'; const at = s.inv.indexOf(null); s.inv[at] = { ...st }; return null; }
// ---------- 委託 ----------
/** 起標價相對估價的倍率：越高越可能流標 */
export const STARTS: [number, string][] = [[0.5, '低價起標'], [0.9, '估價起標'], [1.25, '高價起標']];
export interface Offer { key: string; st: Stack }
/** 可以委託的裝備與整批物資；不含鎖定的 */
export function offersFor(s: SaveData): Offer[] {
  const gear = sources(s).flatMap((l, a) => l.flatMap((x, i) => (x && !x.k && item(x.id).stack === 1 && item(x.id).dur && item(x.id).equip !== 'bag' && (canGear(x.id) || valueOf(x) > 0) ? [{ key: `${a}:${i}`, st: x }] : [])));
  const ids = [...new Set(sources(s).flatMap((l) => l.flatMap((x) => (x && !x.k && canSell(x.id) ? [x.id] : []))))], goods = ids.map((id) => ({ key: id, st: { id, n: Math.min(item(id).stack, stock(s, id), Math.max(1, Math.floor(AUCTION.batch / worth(id)))) } })).filter((x) => valueOf(x.st) >= 10);
  return [...gear, ...goods].sort((a, b) => valueOf(b.st) - valueOf(a.st));
}
export const consignLeft = (s: SaveData) => AUCTION.consign - usedToday(s, 'aucsell');
export interface Sale { st: Stack; show: Show; bids: { i: number; price: number; quit: number[] }[]; /** 0 代表流標 */ price: number; fee: number }
/** 委託拍賣：結果立即結算並存檔，畫面再重播喊價過程；流標時東西留在原處，但仍用掉一次 */
export function consign(s: SaveData, key: string, start: number, R: () => number = Math.random): { err: string } | Sale {
  const o = offersFor(s).find((x) => x.key === key); if (townTier(s) < 2) return { err: '還沒開張' }; if (!o || !STARTS.some(([k]) => k === start)) return { err: '這件東西不能委託' }; if (consignLeft(s) < 1) return { err: '今天的委託名額用完了' };
  const st = structuredClone(o.st), show = newShow(valueOf(st), start, R), play = structuredClone(show), bids: Sale['bids'] = []; let k: number | null;
  while ((k = rivalBid(play, R)) !== null) bids.push({ i: k, price: play.price, quit: quitters(play) });
  const price = bids.length ? play.price : 0, fee = Math.round(price * AUCTION.fee), back = snapshot(s);
  if (price) {
    if (key.includes(':')) { const [a, i] = key.split(':').map(Number); sources(s)[a][i] = null; } else pay(s, { [st.id]: st.n });
    if (giveItem(s, 'token', price - fee)) { back(); return { err: '背包已滿，放不下貨款' }; }
  }
  useToday(s, 'aucsell'); return { st, show, bids, price, fee };
}

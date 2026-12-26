import { bondBonus, closeTo } from './bond.ts';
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
import { LEDGER_MAX, usedToday, useToday, villageDay } from './village.ts';
import { rng } from './worldgen.ts';
import { RUNE } from './ascend.ts';
import { BEASTS, beastLock, KIN, sworn } from './beast.ts';
import { crewNeed } from './crewlv.ts';
import { CHARMS, isCharm, SOLD } from './charms.ts';
import type { CharmId } from './charms.ts';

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
const OTHER: Partial<Record<ItemId, number>> = { gene2: 110, gene3: 320, rift_shard: 40, curio: 20, guild_seal: 25, star_scroll: 350 };
/** 裝備在拍賣會的估價 */
export function valueOf(x: Stack): number {
  if (isCharm(x.id)) return CHARMS[x.id].price ?? 0;
  if (!item(x.id).dur) return (worth(x.id) || (OTHER[x.id as ItemId] ?? 0)) * x.n;
  if (worth(x.id)) return gearWorth(x);
  const full = item(x.id).dur!; return special(x.id) * (0.3 + 0.7 * Math.min(1, (x.d ?? full) / full)) * (1 + (x.u ?? 0) * 0.15 + (x.a?.length ?? 0) * 0.15 + (x.e ? 0.2 : 0)) + (x.g ?? []).reduce((a, k) => a + worth(k) * 0.6, 0);
}
// ---------- 當天的拍品 ----------
const PLAIN: [ItemId, number][] = [['skill_book', 2], ['gene1', 2], ['treasure_map', 2], ['ruby2', 1], ['emerald2', 1], ['sapphire2', 1], ['topaz2', 1], ['amethyst2', 1], ['blueprint', 5], ['rift_shard', 3], ['titan_ore', 12], ['meteor_ore', 8], ['curio', 3], ['gene2', 1], ['guild_seal', 3]];
const ARMS: ItemId[] = ['rifle', 'smg', 'shotgun', 'mallet', 'cutlass', 'titan_sword'].filter((x) => isItem(x)) as ItemId[];
const GRAND: ItemId[] = ['gene3', 'ruby3', 'emerald3', 'sapphire3', 'topaz3', 'amethyst3', 'egg_griffin', 'egg_drake', 'storm_bow', 'blood_blade', 'quake_hammer', 'frost_smg', 'dragon_shotgun', 'judge_rifle', 'azure_sword', 'army_halberd', 'soul_scythe', 'dragon_lance'];
/** 每五天有一天，壓軸換成一位異界獸人 */
export interface Captive { who: number; lv: number; price: number }
/** roster：已經是夥伴的人不會再出現；五位都在時就沒有獸人拍品，恢復原本的壓軸 */
export function beastOn(day: number, roster: readonly { who: number }[] = []): Captive | null {
  const k = Math.floor(day / 5), R = rng(k * 5227 + 613); if (day < 1 || day % 5 !== Math.floor(R() * 5)) return null;
  const free = BEASTS.map((_, i) => i).filter((i) => !roster.some((w) => w.who === sworn(i))), r = R(); if (!free.length) return null;
  const who = free[Math.floor(r * free.length)], lv = 1 + Math.floor(R() * 6);
  return { who, lv, price: 400 + KIN[BEASTS[who].kin].price + (lv - 1) * 32 };
}
/** 每四天有一天，三件普通拍品之一換成異界強化卷軸；和獸人撞期就往後挪。回傳位置，沒有為 −1 */
export function runeDay(day: number): number {
  const k = Math.floor(day / 4), R = rng(k * 4337 + 71); let d = Math.floor(R() * 4);
  while (beastOn(k * 4 + d) || k * 4 + d < 1) d = (d + 1) % 4;
  return day % 4 === d ? Math.floor(R() * 3) : -1;
}
/** 每六天有一天出現一種；busy 為已經有特別拍品的日子。四種輪完才重複。回傳取代第幾件普通拍品 */
export function charmDay(day: number, busy: (d: number) => boolean): { id: CharmId; at: number } | null {
  if (day < 1) return null;
  const k = Math.floor(day / 6), R = rng(k * 6151 + 907), first = Math.floor(R() * 6), at = Math.floor(R() * 3);
  for (let i = 0; i < 6; i++) { const d = k * 6 + (first + i) % 6; if (d < 1 || busy(d)) continue; if (d !== day) return null; const O = rng(Math.floor(k / 4) * 3571 + 29), l = [...SOLD]; for (let j = l.length - 1; j; j--) { const m = Math.floor(O() * (j + 1)); [l[j], l[m]] = [l[m], l[j]]; } return { id: l[k % 4], at }; }
  return null;
}
/** 大約每六天一次的限定護身符；不和獸人、卷軸同一天，也不影響它們的日子 */
export const charmLot = (day: number) => charmDay(day, (d) => !!beastOn(d) || runeDay(d) >= 0);
/** 今天的特別拍品，寫在會場的招牌上 */
export const headline = (day: number, roster: readonly { who: number }[] = []): string | null => { const b = beastOn(day, roster); return b ? `異界獸人・${BEASTS[b.who].name.split('・')[0]}` : runeDay(day) >= 0 ? '異界強化卷軸' : (() => { const c = charmLot(day); return c ? `限定護身符・${CHARMS[c.id].name}` : null; })(); };
/** 最後一件是壓軸；重新載入結果相同 */
export function lotsOf(day: number): Stack[] {
  const R = rng(day * 7919 + 331), pool = [...PLAIN], take = <T>(a: T[]) => a.splice(Math.floor(R() * a.length), 1)[0];
  const arm = (id: ItemId, n: number): Stack => { const a = item(id).cat === '武器' ? rollAffix(id, R, n) : []; return { ...newStack(id), ...(a.length ? { a } : {}) }; };
  const out: Stack[] = [0, 1, 2].map(() => { const [id, n] = take(pool); return { ...newStack(id), n }; });
  const at = runeDay(day); if (at >= 0) out[at] = newStack(RUNE);
  const charm = charmLot(day); if (charm) out[charm.at] = newStack(charm.id);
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
/** 今天的獸人已經結標；名單因此改變，不能再用 beastOn 顯示下一位 */
export const beastSold = (s: SaveData, day: number) => !!beastOn(day) && lotDone(s, AUCTION.lots - 1);
/** 招牌與面板上的特別拍品 */
export const newsOf = (s: SaveData, day: number) => (beastSold(s, day) ? null : headline(day, s.crew));
/** 競標中的拍品：物品，或是一位要加入避難所的獸人 */
export interface Bid { st?: Stack; beast?: Captive; show: Show; R: () => number }
export function openLot(s: SaveData, i: number): { err: string } | Bid {
  const day = villageDay(s), beast = i === AUCTION.lots - 1 ? beastOn(day, s.crew) : null, st = lotsOf(day)[i]; if (townTier(s) < 2) return { err: '還沒開張' }; if (!st) return { err: '沒有這件拍品' }; if (lotDone(s, i)) return { err: '這件拍品已經結標了' };
  const why = beast ? beastLock(s, beast.who) : s.inv.includes(null) ? null : '背包要先空出一格'; if (why) return { err: why };
  useToday(s, `auc:${i}`); const R = rng(day * 131 + i * 17 + 5); if (beast) return { beast, show: newShow(beast.price, 0.5, R, true), R }; return { st, show: newShow(valueOf(st), 0.5, R, i === AUCTION.lots - 1), R };
}
/** 落槌：付款並收下；失敗時不扣款 */
export function winLot(s: SaveData, st: Stack, price: number): string | null { const i = s.inv.indexOf(null); if (i < 0) return '背包已滿'; if (!pay(s, { token: price })) return '金幣不足'; const at = s.inv.indexOf(null); s.inv[at] = { ...st }; tallyUp(s, 'bought', price); return null; }
/** 標下獸人：付款後直接住進避難所。契約先留著，再由玩家決定要不要撕毀 */
export function winBeast(s: SaveData, b: Captive, price: number): string | null {
  const why = beastLock(s, b.who); if (why) return why; if (!pay(s, { token: price })) return '金幣不足'; tallyUp(s, 'bought', price);
  s.crew.push({ id: s.nextId++, who: sworn(b.who), job: 'guard', food: 80, last: s.time, xp: crewNeed(b.lv), pact: true }); return null;
}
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
/** 目前的手續費；賽蓮的信物會降低 */
export const feeRate = (s: SaveData) => Math.round((AUCTION.fee - bondBonus(s, 'fee')) * 100) / 100;
/** 和賽蓮三顆心後，提前一天知道特別拍品 */
export const tomorrow = (s: SaveData): string | null => (closeTo(s, 'auctioneer') ? headline(villageDay(s) + 1, s.crew) ?? '沒有特別拍品' : null);
/** 會員等級：累計成交額（委託賣出的成交價＋得標付出的金額）達標就增加每日委託件數；和萬寶閣的貴客卡是兩套制度 */
export const MEMBERS = [{ name: '一般', icon: '🎫', need: 0, consign: AUCTION.consign }, { name: '銅牌', icon: '🥉', need: 1000, consign: 3 }, { name: '銀牌', icon: '🥈', need: 3000, consign: 4 }, { name: '金牌', icon: '🥇', need: 8000, consign: 5 }, { name: '鑽石', icon: '💠', need: 20000, consign: 6 }];
export const soldSum = (s: SaveData) => s.village.auc?.sold ?? 0;
export const boughtSum = (s: SaveData) => s.village.auc?.bought ?? 0;
export const memberOf = (s: SaveData) => MEMBERS.findLastIndex((m) => soldSum(s) + boughtSum(s) >= m.need);
function tallyUp(s: SaveData, k: 'sold' | 'bought', n: number) { const a = (s.village.auc ??= { sold: 0, bought: 0 }); a[k] = Math.min(LEDGER_MAX, a[k] + Math.round(n)); }
export const consignCap = (s: SaveData) => MEMBERS[memberOf(s)].consign;
export const consignLeft = (s: SaveData) => Math.max(0, consignCap(s) - usedToday(s, 'aucsell'));
export interface Sale { st: Stack; show: Show; bids: { i: number; price: number; quit: number[] }[]; /** 0 代表流標 */ price: number; fee: number }
/** 委託拍賣：結果立即結算並存檔，畫面再重播喊價過程；流標時東西留在原處，但仍用掉一次 */
export function consign(s: SaveData, key: string, start: number, R: () => number = Math.random): { err: string } | Sale {
  const o = offersFor(s).find((x) => x.key === key); if (townTier(s) < 2) return { err: '還沒開張' }; if (!o || !STARTS.some(([k]) => k === start)) return { err: '這件東西不能委託' }; if (consignLeft(s) < 1) return { err: '今天的委託名額用完了' };
  const st = structuredClone(o.st), show = newShow(valueOf(st), start, R), play = structuredClone(show), bids: Sale['bids'] = []; let k: number | null;
  while ((k = rivalBid(play, R)) !== null) bids.push({ i: k, price: play.price, quit: quitters(play) });
  const price = bids.length ? play.price : 0, fee = Math.round(price * feeRate(s)), back = snapshot(s);
  if (price) {
    if (key.includes(':')) { const [a, i] = key.split(':').map(Number); sources(s)[a][i] = null; } else pay(s, { [st.id]: st.n });
    if (giveItem(s, 'token', price - fee)) { back(); return { err: '背包已滿，放不下貨款' }; }
    tallyUp(s, 'sold', price);
  }
  useToday(s, 'aucsell'); return { st, show, bids, price, fee };
}

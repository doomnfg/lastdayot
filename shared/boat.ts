import { addStack, count, newStack, removeItem } from './inventory.ts';
import type { Slot, Stack } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { Cost } from './recipes.ts';
import { clearPut, isFull, putIn, putOf } from './put.ts';
import { maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { pay } from './stock.ts';
import { irand, rollLoot } from './worldgen.ts';

/** 出海：在漁港修好漁船，航向外海的孤島；途中每個事件要做一次選擇 */
export type PartId = 'hull' | 'sail' | 'engine';
export const PARTS: Record<PartId, { name: string; icon: string; cost: Cost }> = {
  hull: { name: '船殼', icon: '🪵', cost: { plank: 25, nails: 30, tape: 4 } },
  sail: { name: '船帆', icon: '⛵', cost: { cloth: 14, rope: 8 } },
  engine: { name: '引擎', icon: '⚙️', cost: { parts: 8, iron_bar: 5, scrap: 10 } },
};
export const PART_IDS = Object.keys(PARTS) as PartId[];
/** 修補船身：每次恢復 PATCH 點 */
export const PATCH = 25, PATCH_COST: Cost = { plank: 3, nails: 4 };
export type EventId = 'storm' | 'crate' | 'reef' | 'shoal' | 'raft' | 'shadow' | 'calm';
export interface Trip { way: 'out' | 'back'; /** 還沒遇到的事件，第一個是目前的 */ ev: EventId[]; /** 途中撈到的東西，靠岸時一次拿到 */ got: Stack[]; /** 上一個選擇的結果 */ said?: string }
export interface Boat { fix: PartId[]; /** 船身耐久 0–100 */ hull: number; /** 出航次數 */ n: number; trip?: Trip; /** 孤島的暴風雨開始時間 */ storm?: number }
export const boatOf = (s: SaveData): Boat => (s.boat ??= { fix: [], hull: 60, n: 0 });
export const seaworthy = (s: SaveData) => PART_IDS.every((k) => s.boat?.fix.includes(k));

/** 分次放入的紀錄代號 */
export const boatKey = (k: PartId) => `boat:${k}`;
export const partPut = (s: SaveData, k: PartId, id: string) => (s.boat?.fix.includes(k) ? (PARTS[k].cost as Record<string, number>)[id] ?? 0 : putOf(s, boatKey(k))[id] ?? 0);
/** 把身上的材料放進這個部位，有多少放多少；不指定就全部都放，放滿後修好 */
export function fixPart(s: SaveData, k: PartId, only?: string): { n: number; done: boolean } | string {
  const b = boatOf(s);
  if (!Object.hasOwn(PARTS, k)) return '沒有這個部位';
  if (b.fix.includes(k)) return '已經修好了';
  const key = boatKey(k), { cost } = PARTS[k], n = putIn(s, key, cost, only);
  if (!n) return '身上沒有還缺的材料';
  const done = isFull(s, key, cost); if (done) { clearPut(s, key); b.fix.push(k); }
  return { n, done };
}
export function patch(s: SaveData): string | null {
  const b = boatOf(s);
  if (b.hull >= 100) return '船身完好';
  if (!pay(s, PATCH_COST)) return '身上的材料不足';
  b.hull = Math.min(100, b.hull + PATCH); return null;
}
/** 每趟的消耗 */
export const SAIL = { minutes: 60, food: 5, water: 6, minHull: 30, lv: 11 };
export const sailLock = (s: SaveData, way: Trip['way']) => {
  const b = boatOf(s);
  return !seaworthy(s) ? '船還沒修好' : way === 'out' && s.player.level < SAIL.lv ? `需要等級 ${SAIL.lv}` : way === 'out' && b.hull < SAIL.minHull ? `船身耐久至少要 ${SAIL.minHull}` : null;
};
/** 暴風雨：抵達後 STORM_IN 分鐘左右來襲，持續 STORM_SEC 分鐘 */
export const STORM_IN = [540, 840] as const, STORM_MIN = 200;
export const stormOn = (s: SaveData) => s.boat?.storm !== undefined && s.time >= s.boat.storm && s.time < s.boat.storm + STORM_MIN;
export const stormLeft = (s: SaveData) => Math.max(0, (s.boat?.storm ?? 0) - s.time);

const DECK: [EventId, number][] = [['storm', 24], ['crate', 22], ['reef', 15], ['shoal', 14], ['raft', 12], ['shadow', 13], ['calm', 10]];
function draw(R: () => number, n: number, first?: EventId): EventId[] {
  const out: EventId[] = first ? [first] : [], pool = DECK.filter((x) => x[0] !== first);
  while (out.length < n) {
    let k = R() * pool.reduce((a, x) => a + x[1], 0);
    out.push(pool.splice(Math.max(0, pool.findIndex((x) => (k -= x[1]) < 0)), 1)[0][0]);
  }
  return out;
}
export function setSail(s: SaveData, way: Trip['way'], R = Math.random): string | null {
  const err = sailLock(s, way), b = boatOf(s), p = s.player;
  if (err) return err;
  if (b.trip) return '已經在海上了';
  p.food = Math.max(0, p.food - SAIL.food); p.water = Math.max(0, p.water - SAIL.water); s.time += SAIL.minutes;
  // 頂著島上的暴風雨返航，一定會遇到風暴
  b.trip = { way, ev: way === 'out' ? draw(R, 3) : draw(R, 2, stormOn(s) ? 'storm' : undefined), got: [] };
  if (way === 'out') b.n++;
  return null;
}
export interface Choice { label: string; note: string; /** 需要的東西 */ need?: [ItemId, number] }
export const EVENTS: Record<EventId, { icon: string; name: string; text: string; pick: Choice[] }> = {
  storm: { icon: '🌩️', name: '海上風暴', text: '天色突然全黑，浪頭比船還高，雨水打得人睜不開眼。', pick: [{ label: '收帆硬撐', note: '船身受損 12–26' }, { label: '繞開風暴', note: '船身受損 4，多花 90 分鐘，食物 −6、水分 −8' }] },
  crate: { icon: '📦', name: '漂流的貨箱', text: '幾個貨箱在浪裡載浮載沉，封條看起來還完整。', pick: [{ label: '靠過去撈', note: '得到物資；三成機率撞上船身 −10' }, { label: '不冒險', note: '什麼都不會發生' }] },
  reef: { icon: '🪨', name: '暗礁區', text: '水色變淺了，船底傳來刮擦的聲音。', pick: [{ label: '慢慢通過', note: '船身受損 3，多花 40 分鐘' }, { label: '加速衝過去', note: '一半機率沒事，一半機率 −20' }] },
  shoal: { icon: '🐟', name: '魚群', text: '海面翻起一片銀光，是一大群魚。', pick: [{ label: '撒網', note: '需要繩索 ×2，得到海魚', need: ['rope', 2] }, { label: '繼續航行', note: '什麼都不會發生' }] },
  raft: { icon: '🛟', name: '求救的小艇', text: '小艇上有人揮著衣服。太遠了，看不清楚是不是活人。', pick: [{ label: '靠過去看看', note: '七成是倖存者，會給謝禮；三成是陷阱' }, { label: '保持距離', note: '什麼都不會發生' }] },
  shadow: { icon: '🐙', name: '海面下的黑影', text: '一道比船還長的影子，正從船底慢慢游過。', pick: [{ label: '丟餌引開', note: '需要魚餌 ×3，不會受損', need: ['bait', 3] }, { label: '全速離開', note: '六成機率被追上，船身 −18' }] },
  calm: { icon: '🌅', name: '風平浪靜', text: '難得的好天氣，海面平得像一面鏡子。', pick: [{ label: '好好休息', note: '生命 +30' }, { label: '整理船身', note: '船身 +12' }] },
};
/** next：還有事件；land：抵達目的地；sunk：船身歸零，被沖回漁港 */
export type Fate = 'next' | 'land' | 'sunk';
export const canPick = (s: SaveData, c: Choice) => !c.need || count(s.inv, c.need[0]) >= c.need[1];
export function choose(s: SaveData, i: number, R = Math.random): { fate: Fate; got: Stack[] } | string {
  const b = boatOf(s), t = b.trip, id = t?.ev[0], p = s.player;
  if (!t || !id) return '不在海上';
  const c = EVENTS[id].pick[i];
  if (!c || !canPick(s, c)) return '身上的東西不夠';
  if (c.need) removeItem(s.inv, ...c.need);
  const bag: Slot[] = [...t.got, ...Array(30 - t.got.length).fill(null)], add = (x: string, n: number) => addStack(bag, newStack(x, n)), hit = (n: number) => { b.hull = Math.max(0, b.hull - n); return n; };
  let said = '';
  if (id === 'storm') {
    if (i) { hit(4); s.time += 90; p.food = Math.max(0, p.food - 6); p.water = Math.max(0, p.water - 8); said = '你繞了一大圈，風暴在船尾漸漸遠去。船身 −4'; } else said = `浪頭一個接一個砸在甲板上，你死命抓著舵撐了過去。船身 −${hit(irand(R, 12, 26))}`;
  } else if (id === 'crate') {
    if (i) said = '貨箱慢慢漂遠了。';
    else {
      const bad = R() < 0.3; for (const st of rollLoot(R() < 0.5 ? 'crate' : 'military', Math.floor(R() * 2 ** 31))) if (st) addStack(bag, st);
      said = bad ? `東西撈上來了，但箱角在船殼上撞出一個洞。船身 −${hit(10)}` : '你俐落地把箱子拖上甲板，裡面的東西還是乾的。';
    }
  } else if (id === 'reef') {
    if (!i) { hit(3); s.time += 40; said = '你一邊探水深一邊前進，總算平安離開。船身 −3'; } else said = R() < 0.5 ? '船身猛震了一下，然後就過去了。' : `船底狠狠刮過礁石。船身 −${hit(20)}`;
  } else if (id === 'shoal') {
    if (i) said = '魚群在船尾散開了。'; else { add('mackerel', irand(R, 4, 7)); add('squid', irand(R, 1, 3)); if (R() < 0.35) add('grouper', irand(R, 1, 2)); said = '網子沉得差點拉不動，滿滿都是魚。'; }
  } else if (id === 'raft') {
    if (i) said = '你調轉船頭，那個人影還在揮手。';
    else if (R() < 0.7) { add('token', irand(R, 8, 16)); const map = R() < 0.35; if (map) add('treasure_map', 1); said = `是一對還活著的父女。你分了他們一點水，他們送上謝禮${map ? '，還有一張泛黃的藏寶圖' : ''}。`; }
    else { p.hp = Math.max(5, p.hp - 25); said = `小艇裡是一群喪屍。你砍斷繩索才脫身。生命 −25、船身 −${hit(8)}`; }
  } else if (id === 'shadow') {
    said = !i ? '黑影追著魚餌沉進深處，再也沒有浮上來。' : R() < 0.4 ? '你把引擎催到底，黑影沒有跟上來。' : `觸手掃過船尾，整艘船差點翻覆。船身 −${hit(18)}`;
  } else if (!i) { p.hp = Math.min(maxHp(s), p.hp + 30); said = '你躺在甲板上曬太陽，久違地睡了一覺。生命 +30'; } else { b.hull = Math.min(100, b.hull + 12); said = '你把鬆掉的木板重新釘牢。船身 +12'; }
  t.got = bag.filter((x): x is Stack => !!x); t.ev.shift(); t.said = said;
  if (b.hull <= 0) { delete b.trip; delete b.storm; b.hull = 15; p.hp = Math.max(1, Math.min(p.hp, Math.round(maxHp(s) * 0.35))); return { fate: 'sunk', got: [] }; }
  if (t.ev.length) return { fate: 'next', got: [] };
  delete b.trip;
  if (t.way === 'out') b.storm = Math.round(s.time) + irand(R, ...STORM_IN); else delete b.storm;
  return { fate: 'land', got: t.got };
}
/** 挖出寶藏；至少有一件大獎 */
export function dig(R = Math.random): Stack[] {
  const out: Slot[] = Array(12).fill(null), add = (id: string, n: number) => addStack(out, newStack(id, n));
  add('token', irand(R, 35, 60)); add('iron_bar', irand(R, 6, 12)); add('skill_book', 1);
  const k = R();
  if (k < 0.25) add('cutlass', 1); else if (k < 0.55) add('blueprint', irand(R, 2, 4)); else if (k < 0.8) add('parts', irand(R, 8, 14)); else add('medkit', irand(R, 3, 5));
  return out.filter((x): x is Stack => !!x);
}
export function validBoat(x: unknown, slot: (v: unknown) => boolean): boolean {
  const b = x as Boat, n = (v: unknown, hi = 1e12) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= hi, t = b?.trip;
  return typeof b === 'object' && b !== null && Array.isArray(b.fix) && new Set(b.fix).size === b.fix.length && b.fix.every((k) => Object.hasOwn(PARTS, k)) && n(b.hull, 100) && Number.isInteger(b.n) && n(b.n)
    && (b.storm === undefined || n(b.storm)) && (t === undefined || typeof t === 'object' && t !== null && (t.way === 'out' || t.way === 'back') && Array.isArray(t.ev) && t.ev.length > 0 && t.ev.length <= 3 && t.ev.every((k) => Object.hasOwn(EVENTS, k))
      && Array.isArray(t.got) && t.got.length <= 30 && t.got.every((v) => !!v && slot(v)) && (t.said === undefined || typeof t.said === 'string' && t.said.length < 200));
}

import { CREW_MAX, CREW_NAMES, humans } from './crew.ts';
import type { ItemId } from './items.ts';
import { DAY, dayOf, hourOf } from './rules.ts';
import type { SaveData } from './save.ts';
import { openSpot, rng } from './worldgen.ts';
import type { GBox, World } from './worldgen.ts';
import { ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 隨機事件：每天最多一次，限時前往；進度存在存檔，重新載入不會重置 */
export type EventKind = 'drop' | 'rescue' | 'camp';
export interface Happening { day: number; id: number; k: EventKind; z: ZoneId; until: number; /** 已擊倒的事件敵人編號 */ killed: number[]; done: boolean; /** 救援：倖存者剩餘的生命（百分比），靠近後才開始計算 */ hp?: number }
export const EVENTS: Record<EventKind, { name: string; icon: string; start: string; here: string; end: string }> = {
  drop: { name: '空投補給', icon: '📦', start: '運輸機投下了補給！', here: '紅煙標示空投位置，喪屍也被吸引過來了', end: '空投補給被其他人撿走了' },
  rescue: { name: '受困的倖存者', icon: '🆘', start: '無線電傳來求救訊號！', here: '倖存者撐不了多久，盡快清掉包圍的喪屍', end: '求救訊號中斷了' },
  camp: { name: '掠奪者營地', icon: '🏴', start: '掠奪者正在附近紮營！', here: '掠奪者會用槍還擊，搶下他們的物資箱', end: '掠奪者拔營離開了' },
};
export const EVENT_LV = 3, EVENT_HOURS: [number, number] = [8, 17], EVENT_MIN = 12 * 60;
/** 發生的機率，以及可能的地點與需要的等級 */
const CHANCE = 0.75;
const PLACES: ZoneId[] = ['forest', 'quarry', 'gas', 'hospital', 'mall', 'base'];
const placesFor = (s: SaveData) => PLACES.filter((z) => z !== s.player.zone && s.player.level >= Math.max(ZONES[z].lv ?? 1, ZONES[z].danger * 2 - 1));

/** 每分鐘檢查一次。回傳 start：剛發生；end：沒趕上而結束 */
export function tickEvent(s: SaveData, roll = Math.random): 'start' | 'end' | null {
  const e = s.event, day = dayOf(s.time), h = hourOf(s.time);
  if (e && !e.done) {
    if (s.time < e.until || s.player.zone === e.z) return null; // 人在現場就不會結束
    e.done = true; return 'end';
  }
  if (s.player.level < EVENT_LV || h < EVENT_HOURS[0] || h >= EVENT_HOURS[1] || (e && e.day >= day)) return null;
  const at = placesFor(s);
  if (!at.length) return null;
  const hit = roll() < CHANCE, r = roll();
  s.event = { day, id: s.nextId++, k: r < 0.3 ? 'drop' : r < 0.55 ? 'camp' : 'rescue', z: at[Math.floor(roll() * at.length)], until: s.time + (hit ? EVENT_MIN : 0), killed: [], done: !hit };
  return hit ? 'start' : null;
}
export const eventNow = (s: SaveData) => (s.event && !s.event.done ? s.event : undefined);

/** 事件敵人的陣容，隨等級增加 */
export function eventFoes(k: EventKind, lv: number): EnemyType[] {
  const more = Math.min(4, Math.floor(lv / 5)), of = (t: EnemyType, n: number) => Array<EnemyType>(n).fill(t);
  if (k === 'camp') return [...of('raider', 2 + Math.ceil(more / 2)), ...of('gunner', 1 + Math.floor(more / 2)), ...(lv >= 8 ? of('raidlord', 1) : [])];
  if (k === 'drop') return [...of('walker', 4), ...of('runner', 1 + more), ...(lv >= 8 ? of('breaker', 1) : []), ...(lv >= 12 ? of('soldier', 2) : [])];
  return [...of('walker', 3 + more), ...of('runner', 1 + Math.floor(more / 2))];
}
export interface Scene { x: number; z: number; box?: GBox; foes: { id: string; t: EnemyType; x: number; z: number }[]; /** 倖存者的姓名編號 */ who?: number }
/** 事件在這張地圖上的擺設；沒有事件，或已結束且箱子不在了，回傳 null */
export function eventScene(s: SaveData, z: ZoneId, w: World): Scene | null {
  const e = s.event;
  if (!e || e.z !== z) return null;
  const id = `ev${e.id}`;
  if (e.done && !s.zones[z]?.loot[id]) return null;
  const at = openSpot(z, w, e.id * 7919 + 13, 4) ?? openSpot(z, w, e.id * 7919 + 13, 2);
  if (!at) return null;
  const R = rng(e.id * 131 + 7), foes = e.done ? [] : eventFoes(e.k, s.player.level).flatMap((t, i) => {
    const a = i * 2.4 + R(), r = 2.6 + (i % 3) * 0.7;
    return e.killed.includes(i) ? [] : [{ id: `event${i}`, t, x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r }];
  });
  if (e.k === 'rescue') { const free = CREW_NAMES.map((_, i) => i).filter((i) => !s.crew.some((c) => c.who === i)); return { ...at, foes, who: free[Math.floor(R() * free.length)] }; }
  return { ...at, foes, box: { id, t: e.k === 'drop' ? 'airdrop' : 'warchest', x: at.x, z: at.z, rot: 0 } };
}
export const eventKill = (s: SaveData, id: string) => { const e = s.event, i = Number(id.slice(5)); if (e && !e.killed.includes(i)) e.killed.push(i); };
/** 完成事件；同一次只算一次 */
export function endEvent(s: SaveData): boolean {
  if (!s.event || s.event.done) return false;
  s.event.done = true; s.codex.tally.event = (s.codex.tally.event ?? 0) + 1;
  return true;
}
/** 靠近到這個距離，或打倒任何一隻後，包圍的喪屍就會攻擊倖存者 */
export const SIEGE_NEAR = 16;
/** 倖存者每秒流失的生命；喪屍愈多愈快，全數在場時約撐 55 秒 */
export const siegeDrain = (alive: number, total: number) => (alive ? 0.7 + 1.1 * Math.min(1, alive / Math.max(1, total)) : 0);
/** 沒能救出倖存者：事件結束，不計入完成次數 */
export function loseEvent(s: SaveData) { if (s.event) s.event.done = true; }
/** 謝禮倍率依倖存者剩餘的生命 */
export const thanks = (hp: number) => (hp >= 70 ? 1.5 : hp >= 35 ? 1 : 0.7);
/** 救出倖存者的謝禮；有空床位時對方會加入 */
export function rescueReward(s: SaveData, who: number, hp = 50): { items: [ItemId, number][]; joined: boolean } {
  const lv = s.player.level, joined = humans(s) < CREW_MAX && s.builds.filter((b) => b.t === 'bed').length >= humans(s) + 2;
  if (joined) s.crew.push({ id: s.nextId++, who, job: 'gather', food: 70, last: s.time });
  return { joined, items: [['token', Math.round((12 + lv * 2) * thanks(hp))], ...(hp >= 70 ? [['bandage', 3] as [ItemId, number]] : []), ['medkit', 1], [lv >= 10 ? 'skill_book' : 'parts', lv >= 10 ? 1 : 3]] };
}
export function validEvent(e: unknown): boolean {
  const o = e as Happening, int = (x: unknown, hi: number) => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= hi;
  return typeof e === 'object' && e !== null && int(o.day, 1e7) && int(o.id, 1e9) && Object.hasOwn(EVENTS, String(o.k)) && PLACES.includes(o.z) && Number.isFinite(o.until) && o.until >= 0 && o.until <= 1e7 * DAY
    && typeof o.done === 'boolean' && Array.isArray(o.killed) && o.killed.length <= 30 && o.killed.every((n) => int(n, 30)) && (o.hp === undefined || (Number.isFinite(o.hp) && o.hp >= 0 && o.hp <= 100));
}

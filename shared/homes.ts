import { heroOf } from './ally.ts';
import type { Hero } from './ally.ts';
import type { ItemId } from './items.ts';
import { ITEMS } from './items.ts';
import { validRun } from './market.ts';
import { capture, ghosts } from './plans.ts';
import type { PlanItem } from './plans.ts';
import { HERD } from './ranch.ts';
import type { HerdId } from './ranch.ts';
import type { Building, SaveData } from './save.ts';
import { putShown, shownOf } from './showcase.ts';
import type { Shown } from './showcase.ts';
import { figuresOf, putFigures } from './shelf.ts';
import type { Figures } from './shelf.ts';

/** 參觀朋友的避難所：只公開格局與動物，不公開箱子內容。本機與線上共用 */
export interface HomeRow { id: number; name: string; level: number; day: number; builds: number; likes: number; liked: boolean; gifted: boolean }
export interface Parcel { id: number; from: string; item: ItemId; n: number; note: number }
export interface Homes { homes: HomeRow[]; /** 等著領取的禮物 */ box: Parcel[]; /** 自己收到的讚 */ likes: number }
export interface HomeView { id: number; name: string; level: number; day: number; list: PlanItem[]; lv: [number, number][]; herd: [number, HerdId[]][]; likes: number; liked: boolean; gifted: boolean; /** 分身的外觀與裝備 */ hero?: Hero; /** 展示中的物品 */ show?: Shown[]; /** 收藏架上的首領雕像 */ foes?: Figures[] }
/** 送出或領取中的禮物；物品已從存檔扣下，連線中斷時下次重送 */
export type Post = { op: 'gift'; run: string; host: number; item: ItemId; n: number; note: number; /** 守屍潮的謝禮：建立時間 */ at?: number } | { op: 'take'; run: string; id: number };
export const NOTES = ['來串門子囉', '蓋得真漂亮！', '辛苦了，補充一下', '下次一起打首領', '小心屍潮', '謝謝你的禮物', '你的分身幫我守住了屍潮，謝謝！'];
/** 守屍潮的謝禮，系統自動附上，玩家不能自己選 */
export const THANK_NOTE = NOTES.length - 1;
/** 每天能送出的禮物數，同一位每天一份；一次的數量上限與保留天數 */
export const GIFTS = { day: 5, n: 20, keep: 30, shown: 40 };
const int = (x: unknown, lo = 0, hi = 1e9) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
export const isGiftItem = (id: unknown): id is ItemId => typeof id === 'string' && Object.hasOwn(ITEMS, id) && ITEMS[id as ItemId].stack > 1 && id !== 'token';
export function parsePost(x: unknown): Post | string {
  const p = x as Record<string, unknown>;
  if (typeof x !== 'object' || x === null || !validRun(p.run)) return '代號錯誤';
  if (p.op === 'take') return int(p.id, 1) ? { op: 'take', run: p.run, id: p.id as number } : '禮物錯誤';
  if (p.op !== 'gift') return '不支援的操作';
  return int(p.host, 1) && isGiftItem(p.item) && int(p.n, 1, GIFTS.n) && int(p.note, 0, NOTES.length - 1) ? { op: 'gift', run: p.run, host: p.host as number, item: p.item, n: p.n as number, note: p.note as number } : '禮物內容錯誤';
}
export const validPosts = (x: unknown) => Array.isArray(x) && x.length <= 20 && x.every((p) => typeof parsePost(p) !== 'string');

/** 本機與線上資料庫共用；內容與 cloud/migrations/0005_homes.sql 相同 */
export const HOME_TABLES = [`CREATE TABLE IF NOT EXISTS likes (
  host INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, guest INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  day INTEGER NOT NULL, PRIMARY KEY (host, guest)
)`, `CREATE TABLE IF NOT EXISTS gifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, run TEXT NOT NULL UNIQUE,
  host INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, guest INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  item TEXT NOT NULL, n INTEGER NOT NULL, note INTEGER NOT NULL, at INTEGER NOT NULL, day INTEGER NOT NULL, claimed TEXT,
  UNIQUE (host, guest, day)
)`, 'CREATE INDEX IF NOT EXISTS gifts_guest ON gifts(guest, day)'];
/** 每位玩家最近玩的那一份存檔；設定不開放的不列入 */
const LAST = `s.slot = (SELECT slot FROM saves x WHERE x.player_id = s.player_id ORDER BY updated_at DESC, slot LIMIT 1) AND json_extract(s.data, '$.hide') IS NULL`;
/** ?1 自己、?2 今天 */
const MORE = `json_extract(s.data, '$.player.level') AS level, json_extract(s.data, '$.time') AS time,
  (SELECT count(*) FROM likes l WHERE l.host = p.id) AS likes, EXISTS (SELECT 1 FROM likes l WHERE l.host = p.id AND l.guest = ?1) AS liked, EXISTS (SELECT 1 FROM gifts g WHERE g.host = p.id AND g.guest = ?1 AND g.day = ?2) AS gifted`;
export const H_LIST = `SELECT p.id, coalesce(p.name, '無名倖存者') AS name, json_array_length(s.data, '$.builds') AS builds, ${MORE} FROM players p JOIN saves s ON s.player_id = p.id WHERE p.id <> ?1 AND ${LAST} AND json_array_length(s.data, '$.builds') > 0 ORDER BY s.updated_at DESC LIMIT ${GIFTS.shown}`;
export const H_VIEW = `SELECT p.id, coalesce(p.name, '無名倖存者') AS name, json_extract(s.data, '$.builds') AS data, json_extract(s.data, '$.equip') AS equip, json_extract(s.data, '$.look') AS look, ${MORE} FROM players p JOIN saves s ON s.player_id = p.id WHERE p.id = ?3 AND ${LAST}`;
export const H_LIKE = 'INSERT INTO likes (host, guest, day) SELECT ?1, ?2, ?3 WHERE ?1 <> ?2 AND EXISTS (SELECT 1 FROM players WHERE id = ?1) ON CONFLICT DO NOTHING';
export const H_LIKES = 'SELECT count(*) AS n FROM likes WHERE host = ?';
/** ?1 代號 ?2 對象 ?3 自己 ?4 物品 ?5 數量 ?6 留言 ?7 時間 ?8 日期 */
export const H_GIFT = `INSERT INTO gifts (run, host, guest, item, n, note, at, day) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE ?2 <> ?3 AND EXISTS (SELECT 1 FROM players WHERE id = ?2)
  AND (SELECT count(*) FROM gifts WHERE guest = ?3 AND day = ?8) < ${GIFTS.day} ON CONFLICT DO NOTHING`;
export const H_GIFTED = 'SELECT 1 FROM gifts WHERE run = ? AND guest = ?';
export const H_BOX = `SELECT g.id, coalesce(p.name, '無名倖存者') AS "from", g.item, g.n, g.note FROM gifts g JOIN players p ON p.id = g.guest WHERE g.host = ? AND g.claimed IS NULL ORDER BY g.id LIMIT 50`;
export const H_TAKE = 'UPDATE gifts SET claimed = ? WHERE id = ? AND host = ? AND claimed IS NULL';
export const H_TAKEN = 'SELECT item, n FROM gifts WHERE id = ? AND host = ? AND claimed = ?';
/** 領過的禮物保留一段時間後清掉 */
export const H_SWEEP = 'DELETE FROM gifts WHERE claimed IS NOT NULL AND at < ?';
export const sweepAt = (now: number) => now - GIFTS.keep * 864e5;
export const POST_WHY: Record<Post['op'], string> = { gift: '今天已經送過這位朋友，或已達每日上限', take: '這份禮物已經領過了' };

type ListRow = { id: number; name: string; builds: number; level: number; time: number; likes: number; liked: number; gifted: number };
const dayNo = (time: number) => Math.floor(time / 1440) + 1;
export const homeRow = (r: ListRow): HomeRow => ({ id: r.id, name: r.name, level: r.level, day: dayNo(r.time), builds: r.builds, likes: r.likes, liked: !!r.liked, gifted: !!r.gifted });
/** 只取出格局、升級外觀與動物種類 */
const parse = (x?: string | null): unknown => { try { return JSON.parse(x ?? 'null'); } catch { return null; } };
export function homeView(r: ListRow & { data: string; equip?: string | null; look?: string | null }): HomeView {
  const all = JSON.parse(r.data) as Building[], herd: HomeView['herd'] = [], lv: HomeView['lv'] = [];
  all.forEach((b, i) => { if (b.lv) lv.push([i, b.lv]); if (b.herd?.length) herd.push([i, b.herd.map((a) => a.k).filter((k) => Object.hasOwn(HERD, k))]); });
  return { id: r.id, name: r.name, level: r.level, day: dayNo(r.time), list: capture(all), lv, herd, show: shownOf(all), foes: figuresOf(all), likes: r.likes, liked: !!r.liked, gifted: !!r.gifted, hero: heroOf(r.level, parse(r.equip), parse(r.look)) };
}
/** 把朋友的避難所放進暫時的角色 */
export function visitSave(s: SaveData, v: HomeView): SaveData {
  const b = ghosts(v.list);
  for (const [i, n] of v.lv) if (b[i]) b[i].lv = n;
  for (const [i, ks] of v.herd) if (b[i]) b[i].herd = ks.map((k) => ({ k, age: 99, prog: 0 }));
  putShown(b, v.show); putFigures(b, v.foes);
  s.builds = b; s.visit = { id: v.id, name: v.name }; s.time = 12 * 60; s.nextId = b.length + 10;
  return s;
}

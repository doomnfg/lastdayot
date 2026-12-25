import type { Query } from './guild.ts';
import { validRun } from './market.ts';

/** 問題回報與避難所留言板；本機與線上共用。文字一律以純文字顯示 */
export const REPORT = { len: 500, day: 5, keep: 1000, read: 200 };
export const NOTE = { len: 60, day: 10, each: 2, keep: 60, shown: 30 };
export interface ReportRow { id: number; name: string; text: string; info: string; at: number; done: number }
export interface NoteRow { id: number; name: string; text: string; at: number; /** 自己留的 */ mine: number }
/** 內容與 cloud/migrations/0009_social.sql 相同 */
export const SOCIAL_TABLES = [`CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT, run TEXT NOT NULL UNIQUE, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  text TEXT NOT NULL, info TEXT NOT NULL, at INTEGER NOT NULL, day INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0
)`, 'CREATE INDEX IF NOT EXISTS reports_player ON reports(player_id, day)', `CREATE TABLE IF NOT EXISTS notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, run TEXT NOT NULL UNIQUE, host INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  guest INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, text TEXT NOT NULL, at INTEGER NOT NULL, day INTEGER NOT NULL
)`, 'CREATE INDEX IF NOT EXISTS notes_host ON notes(host, id)', 'CREATE INDEX IF NOT EXISTS notes_guest ON notes(guest, day)'];

/** 去掉控制字元與多餘空白；空白或過長時為 null */
export function cleanText(x: unknown, max: number, lines = false): string | null {
  if (typeof x !== 'string' || x.length > max * 4) return null;
  // eslint-disable-next-line no-control-regex
  const t = x.replace(/\r\n?/g, '\n').replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g : /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/ {2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return t && [...t].length <= max ? t : null;
}
export type Out<T> = { ok: true; data: T } | { ok: false; code: 400 | 403 | 404 | 409; why: string };
const no = (code: 400 | 403 | 404 | 409, why: string) => ({ ok: false, code, why }) as const;
const id = (x: unknown): x is number => Number.isInteger(x) && (x as number) > 0;

export async function reportAdd(q: Query, me: number, b: Record<string, unknown>, now: number, day: number): Promise<Out<{ ok: true }>> {
  const text = cleanText(b.text, REPORT.len, true), info = cleanText(b.info, 400) ?? '';
  if (!text) return no(400, `請寫下遇到的狀況，最多 ${REPORT.len} 字`);
  if (!validRun(b.run)) return no(400, '代號錯誤');
  if ((await q('SELECT 1 AS n FROM reports WHERE run = ? AND player_id = ?', [b.run, me])).length) return { ok: true, data: { ok: true } };
  await q(`INSERT INTO reports (run, player_id, text, info, at, day) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT count(*) FROM reports WHERE player_id = ?2 AND day = ?6) < ${REPORT.day} ON CONFLICT DO NOTHING`, [b.run, me, text, info, now, day]);
  if (!(await q('SELECT 1 AS n FROM reports WHERE run = ? AND player_id = ?', [b.run, me])).length) return no(409, `今天已經回報 ${REPORT.day} 次，請明天再送`);
  await q(`DELETE FROM reports WHERE id <= (SELECT id FROM reports ORDER BY id DESC LIMIT 1 OFFSET ${REPORT.keep})`, []);
  return { ok: true, data: { ok: true } };
}
export const reportList = async (q: Query): Promise<ReportRow[]> => (await q(`SELECT r.id, coalesce(p.name, '無名倖存者') AS name, r.text, r.info, r.at, r.done FROM reports r JOIN players p ON p.id = r.player_id ORDER BY r.done, r.id DESC LIMIT ${REPORT.read}`, [])) as unknown as ReportRow[];
export async function reportMark(q: Query, b: Record<string, unknown>): Promise<Out<ReportRow[]>> {
  if (!id(b.id) || (b.done !== 0 && b.done !== 1)) return no(400, '格式錯誤');
  await q('UPDATE reports SET done = ? WHERE id = ?', [b.done, b.id]);
  return { ok: true, data: await reportList(q) };
}

/** 對方要開放參觀才能看或留言；自己的隨時可以 */
const OPEN = `SELECT 1 AS n FROM saves s WHERE s.player_id = ?1 AND s.slot = (SELECT slot FROM saves x WHERE x.player_id = ?1 ORDER BY updated_at DESC, slot LIMIT 1) AND json_extract(s.data, '$.hide') IS NULL`;
export async function noteList(q: Query, me: number, host: unknown): Promise<Out<NoteRow[]>> {
  if (!id(host)) return no(400, '格式錯誤');
  if (host !== me && !(await q(OPEN, [host])).length) return no(404, '這位玩家沒有開放參觀');
  return { ok: true, data: (await q(`SELECT n.id, coalesce(p.name, '無名倖存者') AS name, n.text, n.at, n.guest = ?2 AS mine FROM notes n JOIN players p ON p.id = n.guest WHERE n.host = ?1 ORDER BY n.id DESC LIMIT ${NOTE.shown}`, [host, me])) as unknown as NoteRow[] };
}
export async function noteDo(q: Query, me: number, b: Record<string, unknown>, now: number, day: number): Promise<Out<NoteRow[]>> {
  if (!id(b.host)) return no(400, '格式錯誤');
  if (b.op === 'del') { // 主人可以刪掉任何一則，客人只能刪自己的
    if (!id(b.id)) return no(400, '格式錯誤');
    await q('DELETE FROM notes WHERE id = ?1 AND host = ?2 AND (host = ?3 OR guest = ?3)', [b.id, b.host, me]);
    return noteList(q, me, b.host);
  }
  if (b.op !== 'add') return no(400, '不支援的操作');
  const text = cleanText(b.text, NOTE.len);
  if (!text) return no(400, `請輸入 1 到 ${NOTE.len} 個字`);
  if (!validRun(b.run)) return no(400, '代號錯誤');
  if (b.host === me) return no(403, '這是你自己的留言板');
  if (!(await q(OPEN, [b.host])).length) return no(404, '這位玩家沒有開放參觀');
  await q(`INSERT INTO notes (run, host, guest, text, at, day) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT count(*) FROM notes WHERE guest = ?3 AND day = ?6) < ${NOTE.day} AND (SELECT count(*) FROM notes WHERE guest = ?3 AND host = ?2 AND day = ?6) < ${NOTE.each} ON CONFLICT DO NOTHING`, [b.run, b.host, me, text, now, day]);
  if (!(await q('SELECT 1 AS n FROM notes WHERE run = ? AND guest = ?', [b.run, me])).length) return no(409, `每位朋友一天最多留 ${NOTE.each} 則，每天共 ${NOTE.day} 則`);
  await q(`DELETE FROM notes WHERE host = ?1 AND id <= (SELECT id FROM notes WHERE host = ?1 ORDER BY id DESC LIMIT 1 OFFSET ${NOTE.keep})`, [b.host]);
  return noteList(q, me, b.host);
}

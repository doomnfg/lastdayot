import { SAVE_SLOTS, validateSave } from '../shared/save.ts';
import { cleanName } from '../shared/name.ts';
import { weekOf } from '../shared/weekly.ts';
import type { Board, Rank } from '../shared/weekly.ts';
import { RANK_FILL, RANK_READ, rankings, TOP } from '../shared/rank.ts';
import type { RankRow, Ranks } from '../shared/rank.ts';
import { begin, finish, logout, whoami } from './auth.ts';
import type { Me } from './auth.ts';
import { body, empty, Fail, int, json, raw } from './http.ts';
import type { Ctx, Env } from './http.ts';

/** Cloudflare Workers 版 API；路徑與 server/app.ts 相同，差別在 Google 登入與限流 */
const BACKUP_KEEP = 5, BACKUP_EVERY = 5 * 60_000;
/** 每個存檔 10 分鐘內最多寫入幾次；正常遊玩約 20 次 */
export const HITS = 60;
const WINDOW = 10 * 60_000;

export async function handle(req: Request, env: Env, now = Date.now(), net: typeof fetch = (...a) => fetch(...a)): Promise<Response> {
  const c: Ctx = { req, env, now, url: new URL(req.url), fetch: net };
  try { return await route(c); } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status);
    console.error(e instanceof Error ? e.stack : e);
    return json({ error: 'Server 錯誤，請稍後再試' }, 500);
  }
}

async function route(c: Ctx): Promise<Response> {
  const path = c.url.pathname, m = c.req.method;
  // 會改變資料的請求必須來自本站，避免其他網站冒用登入狀態
  if (m !== 'GET' && c.req.headers.get('origin') !== c.url.origin) throw new Fail(403, '來源不符');
  if (path === '/api/health') return json({ ok: true });
  if (m === 'GET' && path === '/api/ranks') return json(await ranks(c));
  if (m === 'GET' && path === '/api/auth/google') return begin(c);
  if (m === 'GET' && path === '/api/auth/callback') return finish(c);
  if (m === 'POST' && path === '/api/logout') return empty(await logout(c));
  const me = await whoami(c);
  if (m === 'GET' && path === '/api/me') return json({ mode: 'google', me });
  if (!me) throw new Fail(401, '請先登入');
  if (path === '/api/me') return account(c, me);

  const hit = /^\/api\/players\/(\d+)\/(saves|weekly)(?:\/(\d+)(?:\/(backups|restore))?)?$/.exec(path);
  if (!hit) throw new Fail(404, '沒有這個頁面');
  // 只能存取自己的資料；不透露別的玩家是否存在
  if (Number(hit[1]) !== me.id) throw new Fail(403, '不能存取其他玩家的資料');
  if (hit[2] === 'weekly') { if (hit[3]) throw new Fail(404, '沒有這個頁面'); return weekly(c, me); }
  if (!hit[3]) { if (m !== 'GET') throw new Fail(405, '不支援的操作'); return list(c, me.id); }
  return save(c, me.id, int(Number(hit[3]), 1, SAVE_SLOTS, '存檔欄位'), hit[4]);
}

/** 登入頁的排行榜，不必登入；短暫保留結果，多人同時開啟也只查一次 */
const RANKS_KEEP = 30_000, ranksMemo = new WeakMap<object, Ranks>();
async function ranks(c: Ctx): Promise<Ranks> {
  const db = c.env.DB, old = ranksMemo.get(db);
  if (old && c.now - old.at < RANKS_KEEP) return old;
  const [all, top] = await Promise.all([db.prepare(RANK_READ).all<RankRow>(), db.prepare(`SELECT coalesce(p.name, '無名倖存者') AS name, w.depth, w.seconds FROM weekly w JOIN players p ON p.id = w.player_id WHERE w.week = ? ORDER BY w.depth DESC, w.seconds, w.at LIMIT ${TOP}`).bind(weekOf(c.now)).all<Rank>()]);
  const out = { at: c.now, boards: rankings(all.results), weekly: top.results };
  ranksMemo.set(db, out);
  return out;
}
/** 存檔寫入後更新這一份的排行榜數字 */
const rank = (c: Ctx, p: number, s: number) => c.env.DB.prepare(`${RANK_FILL} WHERE player_id = ? AND slot = ?`).bind(p, s);

async function account(c: Ctx, me: Me): Promise<Response> {
  const db = c.env.DB;
  if (c.req.method === 'POST') {
    const name = cleanName((await body(c.req)).name);
    if (!name) throw new Fail(400, '暱稱需為 1 到 16 個字');
    if (await db.prepare('SELECT 1 FROM players WHERE name = ? AND id <> ?').bind(name, me.id).first()) throw new Fail(409, '這個暱稱已經有人使用');
    await db.prepare('UPDATE players SET name = ? WHERE id = ?').bind(name, me.id).run();
    return json({ id: me.id, name });
  }
  if (c.req.method === 'DELETE') {
    await db.batch(['ranks WHERE player_id', 'save_backups WHERE player_id', 'saves WHERE player_id', 'weekly WHERE player_id', 'sessions WHERE player_id', 'players WHERE id'].map((t) => db.prepare(`DELETE FROM ${t} = ?`).bind(me.id)));
    return empty(await logout(c));
  }
  throw new Fail(405, '不支援的操作');
}

/** 摘要直接由資料庫取出欄位，不必在 Worker 解析整份存檔 */
async function list(c: Ctx, p: number) {
  const { results } = await c.env.DB.prepare(`SELECT slot, rev, updated_at AS updatedAt, json_extract(data, '$.player.level') AS level, json_extract(data, '$.time') AS time,
    json_extract(data, '$.player.zone') AS zone, json_extract(data, '$.stats.kills') AS kills FROM saves WHERE player_id = ? ORDER BY slot`).bind(p).all();
  return json(results);
}

async function save(c: Ctx, p: number, slot: number, sub?: string): Promise<Response> {
  const db = c.env.DB, m = c.req.method;
  if (sub === 'backups' && m === 'GET') {
    const { results } = await db.prepare(`SELECT id, created_at AS createdAt, json_extract(data, '$.player.level') AS level, json_extract(data, '$.time') AS time
      FROM save_backups WHERE player_id = ? AND slot = ? ORDER BY id DESC`).bind(p, slot).all();
    return json(results);
  }
  if (sub === 'restore' && m === 'POST') {
    const b = await body(c.req), id = int(b.backup, 1, Number.MAX_SAFE_INTEGER, '備份編號'), w = writer(b.writer);
    const cur = await head(c, p, slot);
    if (!cur || !await db.prepare('SELECT 1 FROM save_backups WHERE id = ? AND player_id = ? AND slot = ?').bind(id, p, slot).first()) throw new Fail(404, '找不到備份');
    const hits = limit(c, cur);
    // 先還原再整理舊備份，選到最舊的一份也不會先被清掉
    const out = await db.batch([
      keep(c, p, slot, cur.rev),
      db.prepare(`UPDATE saves SET data = (SELECT data FROM save_backups WHERE id = ?), rev = rev + 1, writer = ?, updated_at = ?, win = ?, hits = ? WHERE player_id = ? AND slot = ? AND rev = ?`).bind(id, w, c.now, win(c), hits, p, slot, cur.rev),
      trim(c, p, slot), rank(c, p, slot),
    ]);
    if (!out[1].meta.changes) throw new Fail(409, '存檔已在其他地方更新');
    return json({ rev: cur.rev + 1 });
  }
  if (sub) throw new Fail(405, '不支援的操作');
  if (m === 'GET') {
    const r = await db.prepare('SELECT rev, writer, updated_at, data FROM saves WHERE player_id = ? AND slot = ?').bind(p, slot).first<{ rev: number; writer: string; updated_at: number; data: string }>();
    if (!r) throw new Fail(404, '沒有這個存檔');
    return raw(`{"slot":${slot},"rev":${r.rev},"writer":${JSON.stringify(r.writer)},"updatedAt":${r.updated_at},"data":${r.data}}`);
  }
  if (m === 'DELETE') {
    const out = await db.batch(['ranks', 'save_backups', 'saves'].map((t) => db.prepare(`DELETE FROM ${t} WHERE player_id = ? AND slot = ?`).bind(p, slot)));
    if (!out[2].meta.changes) throw new Fail(404, '沒有這個存檔');
    return empty();
  }
  if (m !== 'POST' && m !== 'PUT') throw new Fail(405, '不支援的操作');
  const b = await body(c.req), w = writer(b.writer), err = validateSave(b.data);
  if (err) throw new Fail(400, err);
  const data = JSON.stringify(b.data);
  if (m === 'POST') {
    const r = await db.prepare('INSERT INTO saves (player_id, slot, rev, writer, updated_at, data) VALUES (?, ?, 1, ?, ?, ?) ON CONFLICT DO NOTHING').bind(p, slot, w, c.now, data).run();
    if (!r.meta.changes) throw new Fail(409, '此欄位已有存檔');
    await rank(c, p, slot).run();
    return json({ rev: 1 }, 201);
  }
  const rev = int(b.rev, 0, Number.MAX_SAFE_INTEGER, '版本'), cur = await head(c, p, slot);
  if (!cur) throw new Fail(404, '存檔已被刪除');
  // 同一分頁重送（例如上次回應遺失）視為合法；其他寫入者必須版本相符
  if (cur.rev !== rev && cur.writer !== w) return json({ error: '存檔已在其他地方更新', rev: cur.rev }, 409);
  const hits = limit(c, cur), old = b.backup === true || cur.last === null || c.now - cur.last >= BACKUP_EVERY;
  const out = await db.batch([
    ...(old ? [keep(c, p, slot, cur.rev), trim(c, p, slot)] : []),
    db.prepare('UPDATE saves SET rev = rev + 1, writer = ?, updated_at = ?, win = ?, hits = ?, data = ? WHERE player_id = ? AND slot = ? AND rev = ?').bind(w, c.now, win(c), hits, data, p, slot, cur.rev),
    rank(c, p, slot),
  ]);
  if (!out.at(-2)!.meta.changes) return json({ error: '存檔已在其他地方更新' }, 409);
  return json({ rev: cur.rev + 1 });
}
interface Head { rev: number; writer: string; win: number; hits: number; last: number | null }
const head = (c: Ctx, p: number, s: number) => c.env.DB.prepare('SELECT rev, writer, win, hits, (SELECT max(created_at) FROM save_backups b WHERE b.player_id = s.player_id AND b.slot = s.slot) AS last FROM saves s WHERE player_id = ? AND slot = ?').bind(p, s).first<Head>();
const win = (c: Ctx) => Math.floor(c.now / WINDOW);
function limit(c: Ctx, h: Head): number {
  const n = h.win === win(c) ? h.hits + 1 : 1;
  if (n > HITS) throw new Fail(429, '存檔太頻繁，請稍後再試');
  return n;
}
/** 在資料庫內複製目前進度；版本已變動時不會複製 */
const keep = (c: Ctx, p: number, s: number, rev: number) => c.env.DB.prepare('INSERT INTO save_backups (player_id, slot, created_at, data) SELECT player_id, slot, ?, data FROM saves WHERE player_id = ? AND slot = ? AND rev = ?').bind(c.now, p, s, rev);
const trim = (c: Ctx, p: number, s: number) => c.env.DB.prepare(`DELETE FROM save_backups WHERE player_id = ? AND slot = ? AND id NOT IN (SELECT id FROM save_backups WHERE player_id = ? AND slot = ? ORDER BY id DESC LIMIT ${BACKUP_KEEP})`).bind(p, s, p, s);
function writer(v: unknown): string {
  if (typeof v !== 'string' || v.length < 8 || v.length > 64) throw new Fail(400, '寫入者錯誤');
  return v;
}

async function weekly(c: Ctx, me: Me): Promise<Response> {
  const cur = weekOf(c.now);
  if (c.req.method === 'GET') return json(await board(c, me, cur));
  if (c.req.method !== 'POST') throw new Fail(405, '不支援的操作');
  const b = await body(c.req), week = int(b.week, 0, 1e6, '週次'), depth = int(b.depth, 1, 999, '樓層'), sec = int(b.seconds, 0, 864000, '時間');
  // 跨週時打完的那一場仍算在開始的那一週
  if (week !== cur && week !== cur - 1) throw new Fail(400, '這一週的挑戰已經結束');
  await c.env.DB.prepare(`INSERT INTO weekly VALUES (?, ?, ?, ?, ?) ON CONFLICT (week, player_id) DO UPDATE SET depth = excluded.depth, seconds = excluded.seconds, at = excluded.at
    WHERE excluded.depth > weekly.depth OR (excluded.depth = weekly.depth AND excluded.seconds < weekly.seconds)`).bind(week, me.id, depth, sec, c.now).run();
  return json(await board(c, me, week));
}
async function board(c: Ctx, me: Me, week: number): Promise<Board> {
  const { results } = await c.env.DB.prepare(`SELECT p.id, coalesce(p.name, '無名倖存者') AS name, w.depth, w.seconds FROM weekly w JOIN players p ON p.id = w.player_id WHERE w.week = ? ORDER BY w.depth DESC, w.seconds, w.at`).bind(week).all<Rank & { id: number }>();
  const row = ({ name, depth, seconds }: Rank) => ({ name, depth, seconds }), i = results.findIndex((r) => r.id === me.id);
  return { week, rows: results.slice(0, 10).map(row), me: i < 0 ? null : { ...row(results[i]), rank: i + 1 } };
}

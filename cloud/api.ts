import { guildDo, guildErase, guildPage, parseGuild } from '../shared/guild.ts';
import type { Query } from '../shared/guild.ts';
import { SAVE_SLOTS, validateSave } from '../shared/save.ts';
import { cleanName } from '../shared/name.ts';
import { boardOf, contestAll, contestSet, weekOf } from '../shared/weekly.ts';
import type { Contest, Rank } from '../shared/weekly.ts';
import { RANK_FILL, RANK_READ, rankings, TOP } from '../shared/rank.ts';
import type { RankRow, Ranks } from '../shared/rank.ts';
import { CODE_ADD, CODE_FIND, CODE_LIST, codeKey, codeRow, parseCode, WRONG } from '../shared/code.ts';
import * as M from '../shared/market.ts';
import * as G from '../shared/ghost.ts';
import * as L from '../shared/bosslog.ts';
import { noteDo, noteList, reportAdd, reportList, reportMark } from '../shared/social.ts';
import type { Out } from '../shared/social.ts';
import * as H from '../shared/homes.ts';
import type { LotRow, MineRow, TakenRow } from '../shared/market.ts';
import { RAID_ADD, RAID_MAX, RAID_READ, RAID_RUN, raidDay, raidStatus, validRaidRun } from '../shared/raid.ts';
import type { RaidRow } from '../shared/raid.ts';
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
  const adm = /^\/api\/admin\/codes(?:\/(\d+))?$/.exec(path);
  if (adm) return codes(c, me, adm[1]);
  if (path === '/api/admin/bosslog') return bossRead(c, me);
  if (path === '/api/admin/reports') return reports(c, me);
  const own = /^\/api\/players\/(\d+)\/(raid|code|market|homes|ghosts|bosslog|guild|report|notes)$/.exec(path);
  if (own) {
    if (Number(own[1]) !== me.id) throw new Fail(403, '不能存取其他玩家的資料');
    if (own[2] === 'report' || own[2] === 'notes') return social(c, me, own[2]);
    return own[2] === 'raid' ? raid(c, me) : own[2] === 'market' ? market(c, me) : own[2] === 'guild' ? guild(c, me) : own[2] === 'homes' ? homes(c, me) : own[2] === 'ghosts' ? ghosts(c, me) : own[2] === 'bosslog' ? bossAdd(c, me) : code(c);
  }

  const hit = /^\/api\/players\/(\d+)\/(saves|weekly|rush)(?:\/(\d+)(?:\/(backups|restore))?)?$/.exec(path);
  if (!hit) throw new Fail(404, '沒有這個頁面');
  // 只能存取自己的資料；不透露別的玩家是否存在
  if (Number(hit[1]) !== me.id) throw new Fail(403, '不能存取其他玩家的資料');
  if (hit[2] === 'weekly' || hit[2] === 'rush') { if (hit[3]) throw new Fail(404, '沒有這個頁面'); return weekly(c, me, hit[2]); }
  if (!hit[3]) { if (m !== 'GET') throw new Fail(405, '不支援的操作'); return list(c, me.id); }
  return save(c, me.id, int(Number(hit[3]), 1, SAVE_SLOTS, '存檔欄位'), hit[4]);
}

/** 登入頁的排行榜，不必登入；短暫保留結果，多人同時開啟也只查一次 */
const RANKS_KEEP = 30_000, ranksMemo = new WeakMap<object, Ranks>();
async function ranks(c: Ctx): Promise<Ranks> {
  const db = c.env.DB, old = ranksMemo.get(db);
  if (old && c.now - old.at < RANKS_KEEP) return old;
  const week = weekOf(c.now);
  const top = async (t: Contest) => (await db.prepare(`${contestAll(t)} LIMIT ${TOP}`).bind(week).all<Rank & { id: number }>()).results.map(({ name, depth, seconds }) => ({ name, depth, seconds }));
  const [all, runs, rush, hits] = await Promise.all([db.prepare(RANK_READ).all<RankRow>(), top('weekly'), top('rush'), db.prepare(RAID_READ).bind(week - 2, week).all<RaidRow>()]);
  const { hp, total, rows } = raidStatus(hits.results, 0, week, 0);
  const out = { at: c.now, boards: rankings(all.results), weekly: runs, rush, raid: { hp, total, rows } };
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
    await guildErase(query(c), me.id, guildNow(c));
    await db.batch(['ranks WHERE player_id', 'save_backups WHERE player_id', 'saves WHERE player_id', 'weekly WHERE player_id', 'rush WHERE player_id', 'ghosts WHERE player_id', 'bosslog WHERE player_id', 'reports WHERE player_id', 'notes WHERE host', 'notes WHERE guest', 'market WHERE seller', 'likes WHERE host', 'likes WHERE guest', 'gifts WHERE host', 'gifts WHERE guest', 'raid WHERE player_id', 'sessions WHERE player_id', 'players WHERE id'].map((t) => db.prepare(`DELETE FROM ${t} = ?`).bind(me.id)));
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

/** 世界首領：讀取本週狀況，或送出一場的傷害 */
async function raid(c: Ctx, me: Me): Promise<Response> {
  const db = c.env.DB, cur = weekOf(c.now), day = raidDay(c.now);
  if (c.req.method === 'POST') {
    const b = await body(c.req), week = int(b.week, 0, 1e6, '週次'), dmg = int(b.dmg, 0, RAID_MAX, '傷害');
    if (week !== cur && week !== cur - 1) throw new Fail(400, '這一週的首領已經離開');
    if (!validRaidRun(b.run)) throw new Fail(400, '場次錯誤');
    const r = await db.prepare(RAID_ADD).bind(week, me.id, dmg, day, b.run).run();
    if (!r.meta.changes && !await db.prepare(RAID_RUN).bind(week, me.id, b.run).first()) throw new Fail(409, '今天的挑戰次數已用完');
  } else if (c.req.method !== 'GET') throw new Fail(405, '不支援的操作');
  const { results } = await db.prepare(RAID_READ).bind(cur - 2, cur).all<RaidRow>();
  return json(raidStatus(results, me.id, cur, day));
}
const query = (c: Ctx): Query => async (sql, args) => (await c.env.DB.prepare(sql).bind(...args).all<Awaited<ReturnType<Query>>[number]>()).results;
const guildNow = (c: Ctx) => ({ at: c.now, week: weekOf(c.now), day: raidDay(c.now) });
/** 公會：讀取頁面，或執行一項操作 */
async function guild(c: Ctx, me: Me): Promise<Response> {
  if (c.req.method === 'GET') return json(await guildPage(query(c), me.id, guildNow(c)));
  if (c.req.method !== 'POST') throw new Fail(405, '不支援的操作');
  const d = parseGuild(await body(c.req));
  if (typeof d === 'string') throw new Fail(400, d);
  const out = await guildDo(query(c), me.id, d, guildNow(c));
  if (!out.ok) throw new Fail(409, out.why);
  return json({ gain: out.gain });
}
/** 玩家市集：讀取清單，或送出一筆交易 */
async function market(c: Ctx, me: Me): Promise<Response> {
  const db = c.env.DB, day = raidDay(c.now);
  if (c.req.method === 'GET') {
    const [lots, mine, n] = await Promise.all([db.prepare(M.M_LIST).bind(M.lateBefore(c.now)).all<LotRow>(), db.prepare(M.M_MINE).bind(me.id).all<MineRow>(), db.prepare(M.M_COUNT).bind(me.id, day).first<{ posts: number; buys: number; open: number }>()]);
    return json(M.marketOf(lots.results, mine.results, n!, me.id, c.now));
  }
  if (c.req.method !== 'POST') throw new Fail(405, '不支援的操作');
  const d = M.parseDeal(await body(c.req));
  if (typeof d === 'string') throw new Fail(400, d);
  let ok = false, gain: ReturnType<typeof M.gainOf> | null = null;
  if (d.op === 'post') {
    await db.batch([db.prepare(M.M_SWEEP).bind(M.sweepBefore(c.now)), db.prepare(M.M_ADD).bind(d.run, me.id, d.item, d.n, d.price, c.now, day)]);
    ok = !!await db.prepare(M.M_ADDED).bind(d.run, me.id).first();
  } else if (d.op === 'buy') {
    await db.prepare(M.M_BUY).bind(me.id, d.run, day, d.id, M.lateBefore(c.now), d.price, d.item, d.n).run();
    ok = !!await db.prepare(M.M_BOUGHT).bind(d.id, me.id, d.run).first();
  } else {
    await db.prepare(M.M_TAKE).bind(d.run, d.id, me.id).run();
    const r = await db.prepare(M.M_TAKEN).bind(d.id, me.id, d.run).first<TakenRow>();
    if (r) { ok = true; gain = M.gainOf(r); }
  }
  if (!ok) throw new Fail(409, M.M_WHY[d.op]);
  return json({ gain });
}
/** 參觀避難所：清單、格局、按讚與禮物 */
async function homes(c: Ctx, me: Me): Promise<Response> {
  const db = c.env.DB, day = raidDay(c.now), likes = async (id: number) => (await db.prepare(H.H_LIKES).bind(id).first<{ n: number }>())!.n;
  if (c.req.method === 'GET') {
    const q = new URL(c.req.url).searchParams.get('host');
    if (q !== null) {
      if (!/^[1-9]\d{0,14}$/.test(q)) throw new Fail(400, '格式錯誤');
      const r = await db.prepare(H.H_VIEW).bind(me.id, day, Number(q)).first<Parameters<typeof H.homeView>[0]>();
      if (!r) throw new Fail(404, '這位玩家沒有開放參觀');
      return json(H.homeView(r));
    }
    const [list, box, n] = await Promise.all([db.prepare(H.H_LIST).bind(me.id, day).all<Parameters<typeof H.homeRow>[0]>(), db.prepare(H.H_BOX).bind(me.id).all<H.Parcel>(), likes(me.id)]);
    return json({ homes: list.results.map(H.homeRow), box: box.results, likes: n } satisfies H.Homes);
  }
  if (c.req.method !== 'POST') throw new Fail(405, '不支援的操作');
  const b = await body(c.req);
  if (b.op === 'like') {
    const host = b.host as number;
    if (!Number.isInteger(host) || host === me.id || !await db.prepare('SELECT 1 FROM players WHERE id = ?').bind(host).first()) throw new Fail(400, '不能對這位玩家按讚');
    await db.prepare(H.H_LIKE).bind(host, me.id, day).run();
    return json({ likes: await likes(host) });
  }
  const d = H.parsePost(b);
  if (typeof d === 'string') throw new Fail(400, d);
  if (d.op === 'gift') {
    await db.batch([db.prepare(H.H_SWEEP).bind(H.sweepAt(c.now)), db.prepare(H.H_GIFT).bind(d.run, d.host, me.id, d.item, d.n, d.note, c.now, day)]);
    if (!await db.prepare(H.H_GIFTED).bind(d.run, me.id).first()) throw new Fail(409, H.POST_WHY.gift);
    return json({ gain: null });
  }
  await db.prepare(H.H_TAKE).bind(d.run, d.id, me.id).run();
  const r = await db.prepare(H.H_TAKEN).bind(d.id, me.id, d.run).first<{ item: string; n: number }>();
  if (!r) throw new Fail(409, H.POST_WHY.take);
  return json({ gain: [r.item, r.n] });
}
type Code = Parameters<typeof codeRow>[0];
/** 查詢站方自訂的密語 */
async function code(c: Ctx): Promise<Response> {
  if (c.req.method !== 'POST') throw new Fail(405, '不支援的操作');
  const text = (await body(c.req)).text;
  if (typeof text !== 'string' || text.length > 80) throw new Fail(400, '格式錯誤');
  const r = await c.env.DB.prepare(CODE_FIND).bind(codeKey(text), c.now).first<Code>();
  if (!r) throw new Fail(404, WRONG);
  const { name, items } = codeRow(r);
  return json({ name, items });
}
/** 密語管理：只有管理者能看到與修改 */
async function codes(c: Ctx, me: Me, key?: string): Promise<Response> {
  const db = c.env.DB, m = c.req.method;
  if (me.admin !== 1) throw new Fail(403, '沒有管理權限');
  if (m === 'POST' && !key) {
    const x = parseCode(await body(c.req), c.now);
    if (typeof x === 'string') throw new Fail(400, x);
    if (!(await db.prepare(CODE_ADD).bind(x.key, x.text, x.name, JSON.stringify(x.items), x.expires, c.now).run()).meta.changes) throw new Fail(409, '這組密語已經存在，或數量已滿');
  } else if (m === 'DELETE' && key) {
    if (!(await db.prepare('DELETE FROM codes WHERE key = ?').bind(Number(key)).run()).meta.changes) throw new Fail(404, '沒有這組密語');
  } else if (m !== 'GET' || key) throw new Fail(405, '不支援的操作');
  return json((await db.prepare(CODE_LIST).all<Code>()).results.map(codeRow), m === 'POST' ? 201 : 200);
}

const settle = <T>(o: Out<T>): Response => { if (!o.ok) throw new Fail(o.code, o.why); return json(o.data); };
/** 問題回報與留言板 */
async function social(c: Ctx, me: Me, k: 'report' | 'notes'): Promise<Response> {
  const m = c.req.method, day = raidDay(c.now);
  if (k === 'notes' && m === 'GET') return settle(await noteList(query(c), me.id, Number(c.url.searchParams.get('host'))));
  if (m !== 'POST') throw new Fail(405, '不支援的操作');
  const b = await body(c.req);
  return settle<unknown>(k === 'report' ? await reportAdd(query(c), me.id, b, c.now, day) : await noteDo(query(c), me.id, b, c.now, day));
}
/** 玩家回報：只有管理者能看 */
async function reports(c: Ctx, me: Me): Promise<Response> {
  if (me.admin !== 1) throw new Fail(403, '沒有管理權限');
  if (c.req.method === 'POST') return settle(await reportMark(query(c), await body(c.req)));
  if (c.req.method !== 'GET') throw new Fail(405, '不支援的操作');
  return json(await reportList(query(c)));
}
/** 首領戰紀錄：玩家送出自己的，只有管理者能讀取全部 */
async function bossAdd(c: Ctx, me: Me): Promise<Response> {
  if (c.req.method !== 'POST') throw new Fail(405, '不支援的操作');
  const list = (await body(c.req)).list, db = c.env.DB;
  if (!L.isBatch(list)) throw new Fail(400, '紀錄格式錯誤');
  await db.batch([...list.map((r) => db.prepare(L.LOG_ADD).bind(me.id, r.run, L.packRun(r))), db.prepare(L.LOG_TRIM).bind(me.id)]);
  return json({ ok: true });
}
async function bossRead(c: Ctx, me: Me): Promise<Response> {
  if (me.admin !== 1) throw new Fail(403, '沒有管理權限');
  if (c.req.method !== 'GET') throw new Fail(405, '不支援的操作');
  return json((await c.env.DB.prepare(L.LOG_READ).all<{ p: number; data: string }>()).results.map(L.logRow));
}
/** 幽靈競速：本週的走法紀錄 */
async function ghosts(c: Ctx, me: Me): Promise<Response> {
  const cur = weekOf(c.now), db = c.env.DB;
  if (c.req.method === 'GET') {
    const id = new URL(c.req.url).searchParams.get('id');
    if (id === null) return json((await db.prepare(G.GHOST_LIST).bind(cur).all<G.GhostRow>()).results);
    const r = await db.prepare(G.GHOST_GET).bind(cur, int(Number(id), 1, Number.MAX_SAFE_INTEGER, '玩家編號')).first<G.GhostRow & { data: string }>();
    if (!r) throw new Fail(404, '這位玩家本週沒有紀錄');
    return json({ ...r, data: JSON.parse(r.data) as G.Trace } satisfies G.GhostRun);
  }
  if (c.req.method !== 'POST') throw new Fail(405, '不支援的操作');
  const b = await body(c.req), week = int(b.week, 0, 1e6, '週次'), depth = int(b.depth, 1, 999, '成績'), sec = int(b.seconds, 0, 864000, '時間');
  if (week !== cur && week !== cur - 1) throw new Fail(400, '這一週的挑戰已經結束');
  if (!G.validTrace(b.data)) throw new Fail(400, '走法紀錄格式錯誤');
  await db.batch([db.prepare(G.GHOST_SWEEP).bind(week - 1), db.prepare(G.GHOST_SET).bind(week, me.id, depth, sec, JSON.stringify({ f: b.data.f, p: b.data.p }))]);
  return json({ ok: true });
}
/** 每週挑戰與首領連戰的成績 */
async function weekly(c: Ctx, me: Me, t: Contest): Promise<Response> {
  const cur = weekOf(c.now), board = async (week: number) => boardOf(week, (await c.env.DB.prepare(contestAll(t)).bind(week).all<Rank & { id: number }>()).results, me.id);
  if (c.req.method === 'GET') return json(await board(cur));
  if (c.req.method !== 'POST') throw new Fail(405, '不支援的操作');
  const b = await body(c.req), week = int(b.week, 0, 1e6, '週次'), depth = int(b.depth, 1, 999, '成績'), sec = int(b.seconds, 0, 864000, '時間');
  // 跨週時打完的那一場仍算在開始的那一週
  if (week !== cur && week !== cur - 1) throw new Fail(400, '這一週的挑戰已經結束');
  await c.env.DB.prepare(contestSet(t)).bind(week, me.id, depth, sec, c.now).run();
  return json(await board(week));
}

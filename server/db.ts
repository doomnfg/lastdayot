import { GUILD_TABLES } from '../shared/guild.ts';
import type { Query } from '../shared/guild.ts';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SaveData } from '../shared/save.ts';
import * as M from '../shared/market.ts';
import * as G from '../shared/ghost.ts';
import * as L from '../shared/bosslog.ts';
import * as H from '../shared/homes.ts';
import { SOCIAL_TABLES } from '../shared/social.ts';
import type { Deal, LotRow, Market, MineRow, TakenRow } from '../shared/market.ts';
import type { ItemId } from '../shared/items.ts';
import { boardOf, contestAll, contestSet, contestTable } from '../shared/weekly.ts';
import type { Board, Contest, Rank } from '../shared/weekly.ts';
import { RANK_FILL, RANK_READ, RANK_TABLE, rankings, TOP } from '../shared/rank.ts';
import type { RankRow, Ranks } from '../shared/rank.ts';
import { CODE_ADD, CODE_FIND, CODE_LIST, CODE_TABLE, codeRow } from '../shared/code.ts';
import type { CodeRow } from '../shared/code.ts';
import { RAID_ADD, RAID_READ, RAID_RUN, RAID_TABLE, raidStatus } from '../shared/raid.ts';
import type { RaidRow, RaidStatus } from '../shared/raid.ts';

const BACKUP_KEEP = 5;
const BACKUP_EVERY = 5 * 60_000;

export interface SaveRow { slot: number; rev: number; writer: string; updatedAt: number; data: SaveData }
export interface SaveSummary { slot: number; rev: number; updatedAt: number; level: number; time: number; zone: string; kills: number }
export type PutResult = { ok: true; rev: number } | { ok: false; rev: number };

/** 資料存取層。要換成其他資料庫時，只需重做這個介面。 */
export interface Store {
  login(name: string): { id: number; name: string };
  hasPlayer(id: number): boolean;
  list(player: number): SaveSummary[];
  get(player: number, slot: number): SaveRow | null;
  create(player: number, slot: number, writer: string, data: SaveData): boolean;
  put(player: number, slot: number, rev: number, writer: string, data: SaveData, backup?: boolean): PutResult | null;
  remove(player: number, slot: number): boolean;
  backups(player: number, slot: number): { id: number; createdAt: number; level: number; time: number }[];
  restore(player: number, slot: number, backup: number, writer: string): number | null;
  /** 記錄每週挑戰成績；只留下最佳 */
  score(player: number, week: number, depth: number, seconds: number, t?: Contest): void;
  board(player: number, week: number, t?: Contest): Board;
  /** 幽靈競速：本週的紀錄清單、單一紀錄與送出自己的走法 */
  ghosts(week: number): G.GhostRow[];
  ghost(week: number, id: number): G.GhostRun | null;
  haunt(player: number, week: number, depth: number, seconds: number, data: G.Trace): void;
  /** 首領戰紀錄：寫入與管理者讀取 */
  bossAdd(player: number, list: L.BossRun[]): void;
  bossLog(): L.BossRow[];
  /** 登入頁的排行榜 */
  ranks(week: number): Ranks;
  /** 世界首領：記錄一場的傷害；當天場數用完時回傳 false */
  hit(player: number, week: number, dmg: number, day: number, run: string): boolean;
  raid(player: number, week: number, day: number): RaidStatus;
  /** 玩家市集；day 為台灣日期編號。交易成功時 ok 為 true，gain 為收回掛單的所得 */
  market(player: number, day: number): Market;
  homes(player: number, day: number): H.Homes;
  home(player: number, host: number, day: number): H.HomeView | null;
  like(player: number, host: number, day: number): number;
  post(player: number, day: number, p: H.Post): { ok: boolean; gain?: [string, number] };
  deal(player: number, day: number, d: Deal): { ok: boolean; gain?: [ItemId, number] };
  /** 管理頁自訂的密語 */
  codes(): CodeRow[];
  code(key: number): CodeRow | null;
  addCode(c: CodeRow): boolean;
  removeCode(key: number): boolean;
  /** 公會使用的查詢，見 shared/guild.ts */
  query: Query;
  close(): void;
}

export function openStore(file: string, now: () => number = Date.now): Store {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;
    CREATE TABLE IF NOT EXISTS players (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE, created_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS saves (
      player_id INTEGER NOT NULL REFERENCES players(id), slot INTEGER NOT NULL, rev INTEGER NOT NULL,
      writer TEXT NOT NULL, updated_at INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (player_id, slot));
    CREATE TABLE IF NOT EXISTS save_backups (
      id INTEGER PRIMARY KEY AUTOINCREMENT, player_id INTEGER NOT NULL, slot INTEGER NOT NULL,
      created_at INTEGER NOT NULL, data TEXT NOT NULL,
      FOREIGN KEY (player_id, slot) REFERENCES saves(player_id, slot) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS weekly (
      week INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id), depth INTEGER NOT NULL, seconds INTEGER NOT NULL,
      at INTEGER NOT NULL, PRIMARY KEY (week, player_id));
    CREATE INDEX IF NOT EXISTS backup_idx ON save_backups(player_id, slot, id);
    ${contestTable('rush')}; ${G.GHOST_TABLE}; ${L.LOG_TABLE}; ${L.LOG_INDEX}; ${GUILD_TABLES.join('; ')}; ${SOCIAL_TABLES.join('; ')}; ${M.MARKET_TABLE}; ${H.HOME_TABLES.join('; ')}; ${M.MARKET_INDEX.join('; ')}; ${RANK_TABLE}; ${RAID_TABLE}; ${CODE_TABLE};
    ${RANK_FILL} WHERE NOT EXISTS (SELECT 1 FROM ranks r WHERE r.player_id = saves.player_id AND r.slot = saves.slot);
  `);
  const q = {
    find: db.prepare('SELECT id, name FROM players WHERE name = ?'),
    byId: db.prepare('SELECT 1 FROM players WHERE id = ?'),
    addPlayer: db.prepare('INSERT INTO players (name, created_at) VALUES (?, ?) ON CONFLICT DO NOTHING'),
    list: db.prepare('SELECT * FROM saves WHERE player_id = ? ORDER BY slot'),
    get: db.prepare('SELECT * FROM saves WHERE player_id = ? AND slot = ?'),
    add: db.prepare('INSERT INTO saves VALUES (?, ?, 1, ?, ?, ?) ON CONFLICT DO NOTHING'),
    upd: db.prepare('UPDATE saves SET rev = rev + 1, writer = ?, updated_at = ?, data = ? WHERE player_id = ? AND slot = ?'),
    del: db.prepare('DELETE FROM saves WHERE player_id = ? AND slot = ?'),
    lastBackup: db.prepare('SELECT max(created_at) AS t FROM save_backups WHERE player_id = ? AND slot = ?'),
    addBackup: db.prepare('INSERT INTO save_backups (player_id, slot, created_at, data) VALUES (?, ?, ?, ?)'),
    trim: db.prepare(`DELETE FROM save_backups WHERE player_id = ? AND slot = ? AND id NOT IN
      (SELECT id FROM save_backups WHERE player_id = ? AND slot = ? ORDER BY id DESC LIMIT ${BACKUP_KEEP})`),
    backups: db.prepare('SELECT id, created_at, data FROM save_backups WHERE player_id = ? AND slot = ? ORDER BY id DESC'),
    backup: db.prepare('SELECT data FROM save_backups WHERE player_id = ? AND slot = ? AND id = ?'),
  };
  const rank = db.prepare(`${RANK_FILL} WHERE player_id = ? AND slot = ?`), rankAll = db.prepare(RANK_READ);
  const x = { hit: db.prepare(RAID_ADD), run: db.prepare(RAID_RUN), raid: db.prepare(RAID_READ), codes: db.prepare(CODE_LIST), code: db.prepare(CODE_FIND), add: db.prepare(CODE_ADD), del: db.prepare('DELETE FROM codes WHERE key = ?') };
  const raid = (p: number, week: number, day: number) => raidStatus(x.raid.all(week - 2, week) as unknown as RaidRow[], p, week, day);
  const mk = Object.fromEntries((['M_ADD', 'M_ADDED', 'M_BUY', 'M_BOUGHT', 'M_TAKE', 'M_TAKEN', 'M_LIST', 'M_MINE', 'M_COUNT', 'M_SWEEP'] as const).map((k) => [k, db.prepare(M[k])])) as Record<'M_ADD' | 'M_ADDED' | 'M_BUY' | 'M_BOUGHT' | 'M_TAKE' | 'M_TAKEN' | 'M_LIST' | 'M_MINE' | 'M_COUNT' | 'M_SWEEP', ReturnType<typeof db.prepare>>;
  type Code = Parameters<typeof codeRow>[0];
  const hm = Object.fromEntries((['H_LIST', 'H_VIEW', 'H_LIKE', 'H_LIKES', 'H_GIFT', 'H_GIFTED', 'H_BOX', 'H_TAKE', 'H_TAKEN', 'H_SWEEP'] as const).map((k) => [k, db.prepare(H[k])])) as Record<'H_LIST' | 'H_VIEW' | 'H_LIKE' | 'H_LIKES' | 'H_GIFT' | 'H_GIFTED' | 'H_BOX' | 'H_TAKE' | 'H_TAKEN' | 'H_SWEEP', ReturnType<typeof db.prepare>>;
  const contest = (t: Contest) => ({ set: db.prepare(contestSet(t)), all: db.prepare(contestAll(t)) }), w = { weekly: contest('weekly'), rush: contest('rush') };
  const best = (t: Contest, week: number) => w[t].all.all(week) as unknown as (Rank & { id: number })[], tops = (t: Contest, week: number) => best(t, week).slice(0, TOP).map(({ name, depth, seconds }) => ({ name, depth, seconds }));
  const gh = { set: db.prepare(G.GHOST_SET), list: db.prepare(G.GHOST_LIST), get: db.prepare(G.GHOST_GET), sweep: db.prepare(G.GHOST_SWEEP) };
  const bl = { add: db.prepare(L.LOG_ADD), trim: db.prepare(L.LOG_TRIM), read: db.prepare(L.LOG_READ) };
  type Raw = { slot: number; rev: number; writer: string; updated_at: number; data: string };
  const tx = <T>(fn: () => T): T => {
    db.exec('BEGIN IMMEDIATE');
    try { const v = fn(); db.exec('COMMIT'); return v; } catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  const raw = (p: number, s: number) => q.get.get(p, s) as Raw | undefined;
  const backup = (p: number, s: number, data: string) => {
    q.addBackup.run(p, s, now(), data);
    q.trim.run(p, s, p, s);
  };

  const known = new Map<string, ReturnType<typeof db.prepare>>();
  return {
    query: async (sql, args) => { let st = known.get(sql); if (!st) known.set(sql, st = db.prepare(sql)); return st.all(...args) as Awaited<ReturnType<Query>>; },
    login(name) {
      q.addPlayer.run(name, now());
      return { ...(q.find.get(name) as { id: number; name: string }) };
    },
    hasPlayer: (id) => !!q.byId.get(id),
    list: (p) => (q.list.all(p) as Raw[]).map((r) => {
      const d = JSON.parse(r.data) as SaveData;
      return { slot: r.slot, rev: r.rev, updatedAt: r.updated_at, level: d.player.level, time: d.time, zone: d.player.zone, kills: d.stats.kills };
    }),
    get(p, s) {
      const r = raw(p, s);
      return r ? { slot: r.slot, rev: r.rev, writer: r.writer, updatedAt: r.updated_at, data: JSON.parse(r.data) } : null;
    },
    create: (p, s, writer, data) => tx(() => { const ok = q.add.run(p, s, writer, now(), JSON.stringify(data)).changes === 1; if (ok) rank.run(p, s); return ok; }),
    put: (p, s, rev, writer, data, force) => tx(() => {
      const r = raw(p, s);
      if (!r) return null;
      // 同一分頁重送（例如上次回應遺失）視為合法；其他寫入者必須版本相符
      if (r.rev !== rev && r.writer !== writer) return { ok: false, rev: r.rev };
      const last = (q.lastBackup.get(p, s) as { t: number | null }).t;
      if (force || last === null || now() - last >= BACKUP_EVERY) backup(p, s, r.data);
      q.upd.run(writer, now(), JSON.stringify(data), p, s); rank.run(p, s);
      return { ok: true, rev: r.rev + 1 };
    }),
    remove: (p, s) => q.del.run(p, s).changes === 1,
    backups: (p, s) => (q.backups.all(p, s) as { id: number; created_at: number; data: string }[]).map((b) => {
      const d = JSON.parse(b.data) as SaveData;
      return { id: b.id, createdAt: b.created_at, level: d.player.level, time: d.time };
    }),
    restore: (p, s, id, writer) => tx(() => {
      const r = raw(p, s), b = q.backup.get(p, s, id) as { data: string } | undefined;
      if (!r || !b) return null;
      backup(p, s, r.data); // 還原前先保留目前進度
      q.upd.run(writer, now(), b.data, p, s); rank.run(p, s);
      return r.rev + 1;
    }),
    score: (p, week, depth, seconds, t = 'weekly') => { w[t].set.run(week, p, depth, seconds, now()); },
    board: (p, week, t = 'weekly') => boardOf(week, best(t, week), p),
    ranks: (week) => ({ at: now(), boards: rankings(rankAll.all() as unknown as RankRow[]), weekly: tops('weekly', week), rush: tops('rush', week), raid: (({ hp, total, rows }) => ({ hp, total, rows }))(raid(0, week, 0)) }),
    hit: (p, week, dmg, day, run) => x.hit.run(week, p, dmg, day, run).changes === 1 || !!x.run.get(week, p, run),
    raid,
    market: (p, day) => M.marketOf(mk.M_LIST.all(M.lateBefore(now())) as unknown as LotRow[], mk.M_MINE.all(p) as unknown as MineRow[], mk.M_COUNT.get(p, day) as { posts: number; buys: number; open: number }, p, now()),
    deal: (p, day, d) => tx(() => {
      if (d.op === 'post') { mk.M_SWEEP.run(M.sweepBefore(now())); if (!mk.M_ADDED.get(d.run, p)) mk.M_ADD.run(d.run, p, d.item, d.n, d.price, now(), day); return { ok: !!mk.M_ADDED.get(d.run, p) }; }
      if (d.op === 'buy') { mk.M_BUY.run(p, d.run, day, d.id, M.lateBefore(now()), d.price, d.item, d.n); return { ok: !!mk.M_BOUGHT.get(d.id, p, d.run) }; }
      mk.M_TAKE.run(d.run, d.id, p);
      const r = mk.M_TAKEN.get(d.id, p, d.run) as TakenRow | undefined;
      return r ? { ok: true, gain: M.gainOf(r) } : { ok: false };
    }),
    bossAdd: (p, list) => tx(() => { for (const r of list) bl.add.run(p, r.run, L.packRun(r)); bl.trim.run(p); }),
    bossLog: () => (bl.read.all() as unknown as { p: number; data: string }[]).map(L.logRow),
    ghosts: (week) => gh.list.all(week) as unknown as G.GhostRow[],
    ghost: (week, id) => { const r = gh.get.get(week, id) as (G.GhostRow & { data: string }) | undefined; return r ? { ...r, data: JSON.parse(r.data) as G.Trace } : null; },
    haunt: (p, week, depth, sec, data) => { gh.sweep.run(week - 1); gh.set.run(week, p, depth, sec, JSON.stringify(data)); },
    homes: (p, day) => ({ homes: (hm.H_LIST.all(p, day) as unknown as Parameters<typeof H.homeRow>[0][]).map(H.homeRow), box: hm.H_BOX.all(p) as unknown as H.Parcel[], likes: (hm.H_LIKES.get(p) as { n: number }).n }),
    home: (p, host, day) => { const r = hm.H_VIEW.get(p, day, host) as Parameters<typeof H.homeView>[0] | undefined; return r ? H.homeView(r) : null; },
    like: (p, host, day) => { hm.H_LIKE.run(host, p, day); return (hm.H_LIKES.get(host) as { n: number }).n; },
    post: (p, day, d) => tx(() => {
      if (d.op === 'gift') { hm.H_SWEEP.run(H.sweepAt(now())); if (!hm.H_GIFTED.get(d.run, p)) hm.H_GIFT.run(d.run, d.host, p, d.item, d.n, d.note, now(), day); return { ok: !!hm.H_GIFTED.get(d.run, p) }; }
      hm.H_TAKE.run(d.run, d.id, p);
      const r = hm.H_TAKEN.get(d.id, p, d.run) as { item: string; n: number } | undefined;
      return r ? { ok: true, gain: [r.item, r.n] } : { ok: false };
    }),
    codes: () => (x.codes.all() as Code[]).map(codeRow),
    code: (key) => { const r = x.code.get(key, now()) as Code | undefined; return r ? codeRow(r) : null; },
    addCode: (c) => x.add.run(c.key, c.text, c.name, JSON.stringify(c.items), c.expires, now()).changes === 1,
    removeCode: (key) => x.del.run(key).changes === 1,
    close: () => db.close(),
  };
}

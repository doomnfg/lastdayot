import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SaveData } from '../shared/save.ts';
import type { Board, Rank } from '../shared/weekly.ts';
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
  score(player: number, week: number, depth: number, seconds: number): void;
  board(player: number, week: number): Board;
  /** 登入頁的排行榜 */
  ranks(week: number): Ranks;
  /** 世界首領：記錄一場的傷害；當天場數用完時回傳 false */
  hit(player: number, week: number, dmg: number, day: number, run: string): boolean;
  raid(player: number, week: number, day: number): RaidStatus;
  /** 管理頁自訂的密語 */
  codes(): CodeRow[];
  code(key: number): CodeRow | null;
  addCode(c: CodeRow): boolean;
  removeCode(key: number): boolean;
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
    ${RANK_TABLE}; ${RAID_TABLE}; ${CODE_TABLE};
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
  type Code = Parameters<typeof codeRow>[0];
  const w = {
    set: db.prepare(`INSERT INTO weekly VALUES (?, ?, ?, ?, ?) ON CONFLICT (week, player_id) DO UPDATE SET depth = excluded.depth, seconds = excluded.seconds, at = excluded.at
      WHERE excluded.depth > weekly.depth OR (excluded.depth = weekly.depth AND excluded.seconds < weekly.seconds)`),
    // 同層同時間時先達成的在前
    all: db.prepare('SELECT w.player_id AS id, p.name, w.depth, w.seconds FROM weekly w JOIN players p ON p.id = w.player_id WHERE w.week = ? ORDER BY w.depth DESC, w.seconds, w.at'),
  };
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

  return {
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
    score: (p, week, depth, seconds) => { w.set.run(week, p, depth, seconds, now()); },
    board(p, week) {
      const all = w.all.all(week) as { id: number; name: string; depth: number; seconds: number }[], i = all.findIndex((r) => r.id === p);
      const row = ({ name, depth, seconds }: typeof all[number]) => ({ name, depth, seconds });
      return { week, rows: all.slice(0, 10).map(row), me: i < 0 ? null : { ...row(all[i]), rank: i + 1 } };
    },
    ranks: (week) => ({ at: now(), boards: rankings(rankAll.all() as unknown as RankRow[]), weekly: (w.all.all(week) as unknown as Rank[]).slice(0, TOP).map(({ name, depth, seconds }) => ({ name, depth, seconds })), raid: (({ hp, total, rows }) => ({ hp, total, rows }))(raid(0, week, 0)) }),
    hit: (p, week, dmg, day, run) => x.hit.run(week, p, dmg, day, run).changes === 1 || !!x.run.get(week, p, run),
    raid,
    codes: () => (x.codes.all() as Code[]).map(codeRow),
    code: (key) => { const r = x.code.get(key, now()) as Code | undefined; return r ? codeRow(r) : null; },
    addCode: (c) => x.add.run(c.key, c.text, c.name, JSON.stringify(c.items), c.expires, now()).changes === 1,
    removeCode: (key) => x.del.run(key).changes === 1,
    close: () => db.close(),
  };
}

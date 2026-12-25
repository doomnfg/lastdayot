import type { GuildAct, GuildOp, GuildPage } from '../../shared/guild.ts';
import { upgradeSave } from '../../shared/save.ts';
import { brief, dropKeep, markSent, readKeep, writeKeep } from './keep.ts';
import type { Keep } from './keep.ts';
import type { GhostRow, GhostRun, Trace } from '../../shared/ghost.ts';
import type { BossRow, BossRun } from '../../shared/bosslog.ts';
import type { NoteRow, ReportRow } from '../../shared/social.ts';
import type { Board } from '../../shared/weekly.ts';
import type { Ranks } from '../../shared/rank.ts';
import type { CodeRow, Gift } from '../../shared/code.ts';
import type { Deal, Market } from '../../shared/market.ts';
import type { Homes, HomeView, Post } from '../../shared/homes.ts';
import type { ItemId } from '../../shared/items.ts';
import type { RaidStatus } from '../../shared/raid.ts';
import type { SaveData } from '../../shared/save.ts';

export interface Summary { slot: number; rev: number; updatedAt: number; level: number; time: number; zone: string; kills: number }
export interface Backup { id: number; createdAt: number; level: number; time: number }
export class ApiError extends Error {
  status: number;
  constructor(status: number, msg: string) { super(msg); this.status = status; }
}

/** 最近一次連線失敗 */
export const net = { off: false };
/** 連不上，而不是 Server 拒絕 */
export const unreachable = (e: unknown) => e instanceof ApiError && (e.status === 0 || e.status >= 500);

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method, signal: AbortSignal.timeout(10_000),
      ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch { net.off = true; throw new ApiError(0, '無法連線到 Server'); }
  net.off = false;
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null) as { error?: string; message?: string } | null;
  if (!res.ok || json === null) throw new ApiError(res.ok ? 502 : res.status, json?.error ?? json?.message ?? `Server 錯誤 ${res.status}`);
  return json as T;
}

const base = (p: number) => `/api/players/${p}/saves`;
const newWriter = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

/** name：本機以暱稱登入；google：正式站 */
export interface Session { mode: 'name' | 'google'; me: { id: number; name: string | null; admin?: number } | null }
export const api = {
  session: () => call<Session>('GET', '/api/me'),
  rename: (name: string) => call<{ id: number; name: string }>('POST', '/api/me', { name }),
  logout: () => call<void>('POST', '/api/logout'),
  erase: () => call<void>('DELETE', '/api/me'),
  login: (name: string) => call<{ id: number; name: string }>('POST', '/api/login', { name }),
  list: (p: number) => call<Summary[]>('GET', base(p)),
  async remove(p: number, s: number) { await call('DELETE', `${base(p)}/${s}`); dropKeep(p, s); },
  backups: (p: number, s: number) => call<Backup[]>('GET', `${base(p)}/${s}/backups`),
  async restore(p: number, s: number, backup: number) {
    await call('POST', `${base(p)}/${s}/restore`, { backup, writer: newWriter() });
    dropKeep(p, s);
  },
};

/** 登入頁的排行榜，不必登入 */
export const ranks = () => call<Ranks>('GET', '/api/ranks');
const contest = (t: 'weekly' | 'rush') => ({
  board: (p: number) => call<Board>('GET', `/api/players/${p}/${t}`),
  score: (p: number, week: number, depth: number, seconds: number) => call<Board>('POST', `/api/players/${p}/${t}`, { week, depth, seconds }),
});
export const bosslog = {
  send: (p: number, list: BossRun[]) => call<{ ok: true }>('POST', `/api/players/${p}/bosslog`, { list }),
  all: () => call<BossRow[]>('GET', '/api/admin/bosslog'),
};
export const social = {
  report: (p: number, run: string, text: string, info: string) => call<{ ok: true }>('POST', `/api/players/${p}/report`, { run, text, info }),
  reports: () => call<ReportRow[]>('GET', '/api/admin/reports'),
  mark: (id: number, done: 0 | 1) => call<ReportRow[]>('POST', '/api/admin/reports', { id, done }),
  notes: (p: number, host: number) => call<NoteRow[]>('GET', `/api/players/${p}/notes?host=${host}`),
  add: (p: number, host: number, run: string, text: string) => call<NoteRow[]>('POST', `/api/players/${p}/notes`, { op: 'add', host, run, text }),
  del: (p: number, host: number, id: number) => call<NoteRow[]>('POST', `/api/players/${p}/notes`, { op: 'del', host, id }),
};
export const ghosts = {
  list: (p: number) => call<GhostRow[]>('GET', `/api/players/${p}/ghosts`),
  get: (p: number, id: number) => call<GhostRun>('GET', `/api/players/${p}/ghosts?id=${id}`),
  send: (p: number, week: number, depth: number, seconds: number, data: Trace) => call<{ ok: true }>('POST', `/api/players/${p}/ghosts`, { week, depth, seconds, data }),
};
export const weekly = contest('weekly'), rush = contest('rush');

export const newRun = newWriter;
export const market = {
  read: (p: number) => call<Market>('GET', `/api/players/${p}/market`),
  deal: (p: number, d: Deal) => call<{ gain: [ItemId, number] | null }>('POST', `/api/players/${p}/market`, d),
};
export const guilds = {
  read: (p: number) => call<GuildPage>('GET', `/api/players/${p}/guild`),
  act: (p: number, d: GuildOp | GuildAct) => call<{ gain: [ItemId, number][] }>('POST', `/api/players/${p}/guild`, d),
};
export const homes = {
  list: (p: number) => call<Homes>('GET', `/api/players/${p}/homes`),
  view: (p: number, host: number) => call<HomeView>('GET', `/api/players/${p}/homes?host=${host}`),
  like: (p: number, host: number) => call<{ likes: number }>('POST', `/api/players/${p}/homes`, { op: 'like', host }),
  post: (p: number, d: Post) => call<{ gain: [ItemId, number] | null }>('POST', `/api/players/${p}/homes`, d),
};
export const raids = {
  status: (p: number) => call<RaidStatus>('GET', `/api/players/${p}/raid`),
  hit: (p: number, week: number, dmg: number, run: string) => call<RaidStatus>('POST', `/api/players/${p}/raid`, { week, dmg, run }),
};
export const codes = {
  find: (p: number, text: string) => call<Gift>('POST', `/api/players/${p}/code`, { text }),
  list: () => call<CodeRow[]>('GET', '/api/admin/codes'),
  add: (c: Omit<CodeRow, 'key'>) => call<CodeRow[]>('POST', '/api/admin/codes', c),
  remove: (key: number) => call<CodeRow[]>('DELETE', `/api/admin/codes/${key}`),
};

export type SaveStatus = 'saved' | 'saving' | 'offline' | 'conflict' | 'error' | 'expired';

interface Row { rev: number; writer: string; updatedAt?: number; data: SaveData }
/** 裝置與 Server 的進度分岔了；server 為 null 表示存檔已在別處刪除 */
export interface Clash { keep: Keep; server: Row; /** 裝置的進度已先上傳備份 */ done?: true }
const get = (p: number, s: number) => call<Row>('GET', `${base(p)}/${s}`);
const put = (p: number, s: number, body: { rev: number; writer: string; data: SaveData; backup?: boolean }) => call<{ rev: number }>('PUT', `${base(p)}/${s}`, body);
/** Server 上的進度是這台裝置自己傳的，或在那之後沒有別人動過 */
const ours = (k: Keep, r: Row) => k.rev === r.rev || k.writer === r.writer || k.olds.includes(r.writer);
/** 把 Server 的版本存一份在裝置上，離線時可以開啟 */
function mirror(p: number, s: number, r: Row) {
  const id = `s${r.rev}:${r.writer}`, now = Date.now();
  if (writeKeep(p, s, { rev: r.rev, writer: r.writer, olds: [], id, since: now, at: now }, JSON.stringify(r.data))) markSent(p, s, id, r.rev);
}
/** 玩家選好要留哪一份。兩份都會進 Server：沒選的那份留在備份 */
export async function settle(p: number, s: number, c: Clash, pick: 'device' | 'server') {
  const writer = newWriter();
  if (!c.done) { c.server.rev = (await put(p, s, { rev: c.server.rev, writer, data: c.keep.data, backup: true })).rev; c.server.writer = writer; c.done = true; }
  if (pick === 'server') { c.server.rev = (await put(p, s, { rev: c.server.rev, writer: c.server.writer, data: c.server.data, backup: true })).rev; }
  mirror(p, s, pick === 'server' ? c.server : { ...c.server, data: c.keep.data });
}
/** 正在遊玩的存檔；這時不從背景更動裝置上的那份 */
let playing = false;
/** 選存檔畫面：上傳離線進度。有上傳時回傳 true，要重讀清單 */
export async function upload(p: number, list: Summary[]): Promise<boolean> {
  let any = false;
  for (const x of list) {
    const k = readKeep(p, x.slot);
    if (!k?.dirty) continue;
    try {
      const r = k.rev === x.rev ? null : await get(p, x.slot);
      if (r && !ours(k, r)) continue; // 開啟時再讓玩家選
      const out = await put(p, x.slot, { rev: r?.rev ?? k.rev, writer: k.writer, data: k.data });
      if (k.id) markSent(p, x.slot, k.id, out.rev); else mirror(p, x.slot, { rev: out.rev, writer: k.writer, data: k.data });
      any = true;
    } catch { /* 開啟存檔時會再試 */ }
  }
  return any;
}
/** 把每份存檔的最新進度存在裝置上 */
export async function prefetch(p: number, list: Summary[]) {
  for (const x of list) {
    const k = readKeep(p, x.slot);
    if (playing || k?.dirty || k?.rev === x.rev) continue;
    try { const r = await get(p, x.slot); if (!playing && !readKeep(p, x.slot)?.dirty) mirror(p, x.slot, r); } catch { return; }
  }
}
/** 存檔在 Server 上已經不在，用裝置上的進度重新建立 */
export async function revive(p: number, s: number, k: Keep) {
  const writer = newWriter(), r = await call<{ rev: number }>('POST', `${base(p)}/${s}`, { writer, data: k.data });
  mirror(p, s, { rev: r.rev, writer, data: k.data });
}

/** 存檔同步：先寫在裝置上，再送 Server；失敗會重試 */
export class SaveSync {
  onStatus: (s: SaveStatus, msg?: string) => void = () => {};
  private rev = 0;
  private writer = newWriter();
  private olds: string[] = [];
  private next: string | null = null;
  /** 兩次上傳至少間隔多久；正式站拉長以節省免費額度，期間的進度仍即時寫在裝置上 */
  static gap = 0;
  private at = -Infinity;
  private wait = 0;
  private urgent = false;
  private busy = false;
  private dead = false;
  private timer = 0;
  private count = 0;
  private id = '';
  private since = 0;
  readonly player: number;
  private slot: number;
  constructor(player: number, slot: number) { this.player = player; this.slot = slot; playing = true; }

  async create(data: SaveData) {
    const r = await call<{ rev: number }>('POST', `${base(this.player)}/${this.slot}`, { writer: this.writer, data });
    this.rev = r.rev; mirror(this.player, this.slot, { rev: r.rev, writer: this.writer, data });
  }
  /** 讀取存檔；連不上時用裝置上的那份，進度分岔時交給玩家選 */
  async load(): Promise<{ data: SaveData; note?: string; clash?: Clash }> {
    const k = readKeep(this.player, this.slot);
    let row: Row;
    try { row = await get(this.player, this.slot); } catch (e) {
      if (!k || !unreachable(e)) throw e;
      this.adopt(k, k.rev);
      return { data: upgradeSave(k.data), note: '離線遊玩：進度存在這台裝置，恢復連線後會自動上傳' };
    }
    if (k?.dirty) {
      if (ours(k, row)) { this.adopt(k, row.rev); return { data: upgradeSave(k.data) }; }
      if (!brief(k)) return { data: row.data, clash: { keep: k, server: row } };
    }
    this.rev = row.rev; mirror(this.player, this.slot, row);
    return { data: upgradeSave(row.data), ...(k?.dirty ? { note: 'Server 上有較新的進度，已採用 Server 版本' } : {}) };
  }
  /** 接續裝置上的進度。已上傳的那份可能是別台裝置寫的，不能算成自己的寫入者 */
  private adopt(k: Keep, rev: number) { this.rev = rev; if (k.dirty) { this.olds = [...k.olds, k.writer].slice(-5); this.since = k.since; } }

  /** 寫在裝置上（同步，關閉分頁時也來得及） */
  stash(data: SaveData): string {
    const json = JSON.stringify(data), at = Date.now();
    if (!this.dead) {
      this.since ||= at; this.id = `${this.writer}:${++this.count}`;
      writeKeep(this.player, this.slot, { rev: this.rev, writer: this.writer, olds: this.olds, id: this.id, since: this.since, at }, json); // 空間不足仍可送 Server
    }
    return json;
  }
  /** now：不等間隔，立刻上傳（離開或切換分頁時） */
  save(data: SaveData, now = false) {
    if (this.dead) return;
    this.next = this.stash(data);
    this.urgent ||= now;
    this.queue();
  }
  /** 恢復連線：馬上再試一次 */
  retry() { if (this.next !== null) { this.urgent = true; this.queue(); } }
  private queue() {
    const left = this.at + SaveSync.gap - Date.now();
    if (this.urgent || left <= 0) void this.flush();
    else this.wait ||= window.setTimeout(() => { this.wait = 0; this.queue(); }, left);
  }
  /** 先存好目前進度並強制備份，再整份換成新的；任何一步失敗都不會更動 */
  async replace(now: SaveData, data: SaveData) {
    this.save(now, true);
    for (let i = 0; this.next !== null || this.busy; i++) { if (i > 80 || this.dead) throw new ApiError(0, '目前無法存檔，請稍後再試'); await new Promise((r) => setTimeout(r, 100)); }
    this.busy = true;
    try {
      this.rev = (await put(this.player, this.slot, { rev: this.rev, writer: this.writer, data, backup: true })).rev;
      mirror(this.player, this.slot, { rev: this.rev, writer: this.writer, data });
    } finally { this.busy = false; }
  }
  stop() { this.dead = true; clearTimeout(this.timer); clearTimeout(this.wait); }

  private async flush() {
    if (this.busy || this.next === null || this.dead) return;
    this.busy = true; this.urgent = false; this.at = Date.now();
    clearTimeout(this.timer); clearTimeout(this.wait); this.wait = 0;
    const json = this.next, id = this.id;
    this.onStatus('saving');
    try {
      const r = await this.send(JSON.parse(json) as SaveData);
      this.rev = r.rev;
      if (!this.dead) { markSent(this.player, this.slot, id, r.rev); this.since = this.id === id ? 0 : this.at; }
      if (this.next === json) this.next = null;
      this.onStatus('saved');
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409 || err.status === 404) { this.stop(); this.onStatus('conflict', err.message); } // 裝置上的進度保留，重新開啟時讓玩家選
      else if (err.status === 401) { this.stop(); this.onStatus('expired', err.message); } // 重新登入後會接續
      else if (err.status === 400) { this.next = null; this.onStatus('error', err.message); }
      else { this.onStatus('offline'); this.timer = window.setTimeout(() => void this.flush(), 8000); }
    } finally { this.busy = false; }
    if (this.next !== null && this.next !== json) this.queue();
  }
  /** 離線前那次上傳其實有成功時，版本會對不上；確認是自己傳的就接著送 */
  private async send(data: SaveData): Promise<{ rev: number }> {
    const go = () => put(this.player, this.slot, { rev: this.rev, writer: this.writer, data });
    try { return await go(); } catch (e) {
      if ((e as ApiError).status !== 409 || !this.olds.length) throw e;
      const row = await get(this.player, this.slot);
      if (!this.olds.includes(row.writer)) throw e;
      this.rev = row.rev; return go();
    }
  }
}

import { upgradeSave, validateSave } from '../../shared/save.ts';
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

async function call<T>(method: string, url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method, signal: AbortSignal.timeout(10_000),
      ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch { throw new ApiError(0, '無法連線到 Server'); }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => null) as { error?: string; message?: string } | null;
  if (!res.ok || json === null) throw new ApiError(res.ok ? 502 : res.status, json?.error ?? json?.message ?? `Server 錯誤 ${res.status}`);
  return json as T;
}

const base = (p: number) => `/api/players/${p}/saves`;
const pendKey = (p: number, s: number) => `lastdawn:pending:${p}:${s}`;
const newWriter = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
export const clearPending = (p: number, s: number) => localStorage.removeItem(pendKey(p, s));

/** name：本機以暱稱登入；google：正式站 */
export interface Session { mode: 'name' | 'google'; me: { id: number; name: string | null; admin?: number } | null }
export const api = {
  session: () => call<Session>('GET', '/api/me'),
  rename: (name: string) => call<{ id: number; name: string }>('POST', '/api/me', { name }),
  logout: () => call<void>('POST', '/api/logout'),
  erase: () => call<void>('DELETE', '/api/me'),
  login: (name: string) => call<{ id: number; name: string }>('POST', '/api/login', { name }),
  list: (p: number) => call<Summary[]>('GET', base(p)),
  async remove(p: number, s: number) { await call('DELETE', `${base(p)}/${s}`); clearPending(p, s); },
  backups: (p: number, s: number) => call<Backup[]>('GET', `${base(p)}/${s}/backups`),
  async restore(p: number, s: number, backup: number) {
    await call('POST', `${base(p)}/${s}/restore`, { backup, writer: newWriter() });
    clearPending(p, s);
  },
};

/** 登入頁的排行榜，不必登入 */
export const ranks = () => call<Ranks>('GET', '/api/ranks');
const contest = (t: 'weekly' | 'rush') => ({
  board: (p: number) => call<Board>('GET', `/api/players/${p}/${t}`),
  score: (p: number, week: number, depth: number, seconds: number) => call<Board>('POST', `/api/players/${p}/${t}`, { week, depth, seconds }),
});
export const weekly = contest('weekly'), rush = contest('rush');

export const newRun = newWriter;
export const market = {
  read: (p: number) => call<Market>('GET', `/api/players/${p}/market`),
  deal: (p: number, d: Deal) => call<{ gain: [ItemId, number] | null }>('POST', `/api/players/${p}/market`, d),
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

/** 存檔同步：先寫入瀏覽器暫存，再送 Server；失敗會重試 */
export class SaveSync {
  onStatus: (s: SaveStatus, msg?: string) => void = () => {};
  private rev = 0;
  private writer = newWriter();
  private next: string | null = null;
  /** 兩次上傳至少間隔多久；正式站拉長以節省免費額度，期間的進度仍即時寫入瀏覽器暫存 */
  static gap = 0;
  private at = -Infinity;
  private wait = 0;
  private urgent = false;
  private busy = false;
  private dead = false;
  private timer = 0;
  private player: number;
  private slot: number;
  constructor(player: number, slot: number) { this.player = player; this.slot = slot; }

  async create(data: SaveData) {
    const r = await call<{ rev: number }>('POST', `${base(this.player)}/${this.slot}`, { writer: this.writer, data });
    clearPending(this.player, this.slot);
    this.rev = r.rev;
  }
  async load(): Promise<{ data: SaveData; note?: string }> {
    const row = await call<{ rev: number; writer: string; data: SaveData }>('GET', `${base(this.player)}/${this.slot}`);
    this.rev = row.rev;
    const raw = localStorage.getItem(pendKey(this.player, this.slot));
    if (raw) {
      try {
        const p = JSON.parse(raw) as { rev: number; writer: string; data: SaveData };
        if (validateSave(p.data) === null) {
          if (p.writer === row.writer || p.rev === row.rev) return { data: upgradeSave(p.data) };
          clearPending(this.player, this.slot);
          return { data: upgradeSave(row.data), note: 'Server 上有較新的進度，已採用 Server 版本' };
        }
      } catch { /* 暫存損壞時改用 Server 版本 */ }
      clearPending(this.player, this.slot);
    }
    return { data: upgradeSave(row.data) };
  }

  /** 寫入瀏覽器暫存（同步，關閉分頁時也來得及） */
  stash(data: SaveData): string {
    const json = JSON.stringify(data);
    if (!this.dead) {
      try { localStorage.setItem(pendKey(this.player, this.slot), `{"rev":${this.rev},"writer":"${this.writer}","data":${json}}`); } catch { /* 空間不足仍可送 Server */ }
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
      const r = await call<{ rev: number }>('PUT', `${base(this.player)}/${this.slot}`, { rev: this.rev, writer: this.writer, data, backup: true });
      this.rev = r.rev; clearPending(this.player, this.slot);
    } finally { this.busy = false; }
  }
  stop() { this.dead = true; clearTimeout(this.timer); clearTimeout(this.wait); }

  private async flush() {
    if (this.busy || this.next === null || this.dead) return;
    this.busy = true; this.urgent = false; this.at = Date.now();
    clearTimeout(this.timer); clearTimeout(this.wait); this.wait = 0;
    const json = this.next;
    this.onStatus('saving');
    try {
      const r = await call<{ rev: number }>('PUT', `${base(this.player)}/${this.slot}`, { rev: this.rev, writer: this.writer, data: JSON.parse(json) });
      this.rev = r.rev;
      if (this.next === json) { this.next = null; if (!this.dead) clearPending(this.player, this.slot); }
      this.onStatus('saved');
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 409 || err.status === 404) { this.stop(); clearPending(this.player, this.slot); this.onStatus('conflict', err.message); }
      else if (err.status === 401) { this.stop(); this.onStatus('expired', err.message); } // 暫存保留，重新登入後會接續
      else if (err.status === 400) { this.next = null; this.onStatus('error', err.message); }
      else { this.onStatus('offline'); this.timer = window.setTimeout(() => void this.flush(), 8000); }
    } finally { this.busy = false; }
    if (this.next !== null && this.next !== json) this.queue();
  }
}

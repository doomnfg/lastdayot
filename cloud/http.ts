/** 只宣告用得到的 D1 介面，避免引入整套 Workers 型別與 DOM 型別衝突 */
export interface Stmt { bind(...v: unknown[]): Stmt; first<T>(): Promise<T | null>; all<T>(): Promise<{ results: T[] }>; run(): Promise<{ meta: { changes: number } }> }
export interface Db { prepare(sql: string): Stmt; batch(list: Stmt[]): Promise<{ meta: { changes: number }; results?: unknown[] }[]> }
export interface Env { DB: Db; GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string; /** 帳號上限，避免免費資料庫被塞滿 */ MAX_PLAYERS?: string }
export interface Ctx { env: Env; req: Request; url: URL; now: number; fetch: typeof fetch }

/** 直接回給前端的錯誤 */
export class Fail extends Error {
  status: number;
  constructor(status: number, msg: string) { super(msg); this.status = status; }
}
const HEAD = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
export const raw = (body: string, status = 200, head: Record<string, string> = {}) => new Response(body, { status, headers: { ...HEAD, ...head } });
export const json = (v: unknown, status = 200, head: Record<string, string> = {}) => raw(JSON.stringify(v), status, head);
export const empty = (head: Record<string, string> = {}) => new Response(null, { status: 204, headers: { 'cache-control': 'no-store', ...head } });

/** 存檔實測約 10 KB；上限留得寬，但不讓人塞滿資料庫 */
export const MAX_BODY = 512 * 1024;
export async function body(req: Request): Promise<Record<string, unknown>> {
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) throw new Fail(413, '資料太大');
  const buf = await req.arrayBuffer();
  if (buf.byteLength > MAX_BODY) throw new Fail(413, '資料太大');
  let v: unknown;
  try { v = JSON.parse(new TextDecoder().decode(buf)); } catch { throw new Fail(400, '格式錯誤'); }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Fail(400, '格式錯誤');
  return v as Record<string, unknown>;
}
export function int(v: unknown, lo: number, hi: number, what: string): number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi) throw new Fail(400, `${what}錯誤`);
  return v;
}

/** 幽靈競速：每週挑戰的走法紀錄，讓別人陪你一起跑 */
export interface Trace { /** 抵達每一層的秒數，第一筆是第 1 層 */ f: number[]; /** 每一層每秒的位置，x、z 交錯，單位 0.5 公尺 */ p: number[][] }
export interface GhostRow { id: number; name: string; depth: number; seconds: number }
export interface GhostRun extends GhostRow { data: Trace }
export const GHOST = { floors: 40, points: 240, unit: 0.5, list: 8 };
export const newTrace = (): Trace => ({ f: [], p: [] });
/** 記錄目前位置；只記第一次抵達的樓層，回頭走舊樓層時不記 */
export function mark(t: Trace, floor: number, sec: number, x: number, z: number) {
  if (floor > GHOST.floors || floor > t.f.length + 1) return;
  if (floor === t.f.length + 1) { t.f.push(Math.round(sec * 10) / 10); t.p.push([]); }
  if (floor !== t.f.length) return;
  const p = t.p[floor - 1], i = Math.floor(sec - t.f[floor - 1]);
  if (i >= GHOST.points) return;
  const at = [Math.round(x / GHOST.unit), Math.round(z / GHOST.unit)];
  while (p.length / 2 <= i) p.push(...at);
}
/** 幽靈在這個時間點的樓層與位置；路線走完後停在最後的地方 */
export function ghostAt(t: Trace, sec: number): { floor: number; x: number; z: number; moving: boolean } | null {
  let i = t.f.length - 1;
  while (i >= 0 && t.f[i] > sec) i--;
  const p = t.p[i];
  if (!p?.length) return null;
  const k = Math.max(0, sec - t.f[i]), n = p.length / 2 - 1, a = Math.min(n, Math.floor(k)), b = Math.min(n, a + 1), u = Math.min(1, k - Math.floor(k));
  const x = p[a * 2] + (p[b * 2] - p[a * 2]) * u, z = p[a * 2 + 1] + (p[b * 2 + 1] - p[a * 2 + 1]) * u;
  return { floor: i + 1, x: x * GHOST.unit, z: z * GHOST.unit, moving: a !== b && (p[a * 2] !== p[b * 2] || p[a * 2 + 1] !== p[b * 2 + 1]) };
}
/** 你抵達第 floor 層時比幽靈早幾秒；負數代表落後，幽靈沒到過則為 null */
export const leadAt = (t: Trace, floor: number, sec: number) => (t.f[floor - 1] === undefined ? null : t.f[floor - 1] - sec);
export function validTrace(x: unknown): x is Trace {
  const t = x as Trace, num = (n: unknown, lo: number, hi: number) => typeof n === 'number' && Number.isFinite(n) && n >= lo && n <= hi;
  return typeof t === 'object' && t !== null && Array.isArray(t.f) && Array.isArray(t.p) && t.f.length > 0 && t.f.length <= GHOST.floors && t.f.length === t.p.length
    && t.f.every((n, i) => num(n, i ? t.f[i - 1] : 0, 864000)) && t.p.every((p) => Array.isArray(p) && p.length % 2 === 0 && p.length <= GHOST.points * 2 && p.every((n) => Number.isInteger(n) && Math.abs(n) <= 400));
}
/** 預設的對手：排名剛好在你前面的人；沒有就選第一名 */
export function rivalOf(rows: GhostRow[], me: number): number | null {
  const i = rows.findIndex((r) => r.id === me);
  return (i > 0 ? rows[i - 1] : rows[0])?.id ?? null;
}
/** 本機與線上資料庫共用；內容與 cloud/migrations/0006_ghosts.sql 相同 */
export const GHOST_TABLE = `CREATE TABLE IF NOT EXISTS ghosts (
  week INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  depth INTEGER NOT NULL, seconds INTEGER NOT NULL, data TEXT NOT NULL,
  PRIMARY KEY (week, player_id)
)`;
export const GHOST_SET = `INSERT INTO ghosts VALUES (?, ?, ?, ?, ?) ON CONFLICT (week, player_id) DO UPDATE SET depth = excluded.depth, seconds = excluded.seconds, data = excluded.data
  WHERE excluded.depth > ghosts.depth OR (excluded.depth = ghosts.depth AND excluded.seconds < ghosts.seconds)`;
export const GHOST_LIST = `SELECT p.id, coalesce(p.name, '無名倖存者') AS name, g.depth, g.seconds FROM ghosts g JOIN players p ON p.id = g.player_id WHERE g.week = ? ORDER BY g.depth DESC, g.seconds LIMIT ${GHOST.list}`;
export const GHOST_GET = `SELECT p.id, coalesce(p.name, '無名倖存者') AS name, g.depth, g.seconds, g.data FROM ghosts g JOIN players p ON p.id = g.player_id WHERE g.week = ? AND g.player_id = ?`;
export const GHOST_SWEEP = 'DELETE FROM ghosts WHERE week < ?';

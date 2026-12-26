import { ENEMIES, isBoss } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 首領戰紀錄：供日後調整強度參考，只有管理者看得到，也不含玩家名稱 */
export const MODES = { world: '一般地圖', maze: '迷宮', realm: '異世界', story: '主線', fest: '節慶', summon: '召喚', bounty: '懸賞', weekly: '每週挑戰', rush: '首領連戰' } as const;
export type BossMode = keyof typeof MODES;
export interface BossRun {
  /** 這一場的編號，重送時不會重複記錄 */ run: string; v: string; at: number;
  t: EnemyType; win: boolean; mode: BossMode; /** 難易度、傳送門等級或樓層 */ sub: string; /** 整體難度 */ diff: string;
  /** 玩家：等級、輪迴、生命上限、減傷百分比、職業 */ lv: number; loop: number; hp: number; guard: number; job: string;
  /** 主要武器與強化等級 */ wp: string; up: number;
  /** 攻擊力：每次親手命中的基礎傷害（含技能與裝備加成，不含爆頭與隨機浮動）；每秒傷害；寵物與同伴等的傷害占比 */ atk: number; dps: number; aid: number;
  /** 首領：生命上限、每擊傷害、開打時剩餘生命百分比 */ bhp: number; bdmg: number; from: number;
  /** 戰鬥秒數、受到的傷害、結束時玩家與首領剩餘生命百分比 */ sec: number; taken: number; left: number; rest: number;
}
export interface BossRow extends BossRun { /** 玩家代號，只用來計算人數 */ p: number }
export const LOG = { batch: 20, keep: 400, queue: 200, read: 3000, body: 700 };
const NUM: [keyof BossRun, number, number][] = [['at', 0, 9e15], ['lv', 1, 999], ['loop', 0, 99], ['hp', 1, 1e5], ['guard', 0, 100], ['up', 0, 9], ['atk', 0, 1e6], ['dps', 0, 1e7], ['aid', 0, 100], ['bhp', 1, 1e8], ['bdmg', 0, 1e6], ['from', 0, 100], ['sec', 0, 1e5], ['taken', 0, 1e6], ['left', 0, 100], ['rest', 0, 100]];
export function validRun(x: unknown): x is BossRun {
  const r = x as BossRun, text = (s: unknown, n: number) => typeof s === 'string' && s.length <= n;
  return typeof r === 'object' && r !== null && typeof r.run === 'string' && /^[0-9a-f]{16,40}$/.test(r.run) && typeof r.t === 'string' && Object.hasOwn(ENEMIES, r.t) && isBoss(r.t) && typeof r.win === 'boolean'
    && typeof r.mode === 'string' && Object.hasOwn(MODES, r.mode) && text(r.v, 12) && text(r.sub, 12) && text(r.diff, 12) && text(r.job, 20) && text(r.wp, 30) && NUM.every(([k, lo, hi]) => Number.isInteger(r[k]) && (r[k] as number) >= lo && (r[k] as number) <= hi);
}
const KEYS: (keyof BossRun)[] = ['run', 'v', 'at', 't', 'win', 'mode', 'sub', 'diff', 'lv', 'loop', 'hp', 'guard', 'job', 'wp', 'up', 'atk', 'dps', 'aid', 'bhp', 'bdmg', 'from', 'sec', 'taken', 'left', 'rest'];
export const isBatch = (x: unknown): x is BossRun[] => Array.isArray(x) && x.length > 0 && x.length <= LOG.batch && x.every(validRun);
/** 只留已知欄位 */
export const packRun = (r: BossRun) => JSON.stringify(Object.fromEntries(KEYS.map((k) => [k, r[k]])));

// ---------- 分析 ----------
export const mid = (a: number[], q = 0.5) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + ((s[lo + 1] ?? s[lo]) - s[lo]) * (i - lo); };
export type Verdict = 'few' | 'weak' | 'ok' | 'hard';
export interface BossStat {
  t: EnemyType; mode: BossMode; sub: string; n: number; wins: number; players: number; rate: number;
  /** 以下為打倒時的中位數；lvs、atks 為四分位範圍 */ lv: number; lvs: [number, number]; atk: number; atks: [number, number]; dps: number; sec: number; /** 受到的傷害占生命上限的比例 */ hurt: number; bhp: number; guard: number;
  /** 倒下時的等級中位數與首領平均剩餘生命 */ loseLv: number | null; loseRest: number | null;
  verdict: Verdict; /** 建議的生命倍率；資料不足或適中時為 1 */ tune: number;
}
/** 判讀標準：少於 5 場不下結論 */
export const JUDGE = { min: 5, fast: 20, slow: 150, easyRate: 0.9, hardRate: 0.5, easyHurt: 0.3, aim: 45 };
/** 從這一版起，30 級以上的首領生命繼續成長並有每秒傷害上限；新舊紀錄不能混在一起判讀 */
export const RULE_V = '0.99.0';
export const newRule = (v: string) => { const n = (x: string) => x.split('.').map(Number), a = n(v), b = n(RULE_V); for (let i = 0; i < 3; i++) if ((a[i] || 0) !== b[i]) return (a[i] || 0) > b[i]; return true; };
export interface Filter { mode?: BossMode; v?: string; /** 只看調整後（new）或調整前（old） */ rule?: 'new' | 'old'; since?: number }
export const pick = <T extends BossRun>(rows: T[], f: Filter) => rows.filter((r) => (!f.mode || r.mode === f.mode) && (!f.v || r.v === f.v) && (!f.rule || newRule(r.v) === (f.rule === 'new')) && (!f.since || r.at >= f.since));
export function analyze(rows: BossRow[]): BossStat[] {
  const by = new Map<string, BossRow[]>();
  for (const r of rows) { const k = `${r.t}|${r.mode}|${r.sub}`; (by.get(k) ?? by.set(k, []).get(k)!).push(r); }
  return [...by.values()].map((g): BossStat => {
    const win = g.filter((r) => r.win), lose = g.filter((r) => !r.win), whole = win.filter((r) => r.from >= 90), of = (k: 'lv' | 'atk' | 'dps' | 'sec' | 'bhp' | 'guard', a = win) => a.map((r) => r[k]);
    const rate = win.length / g.length, sec = mid(of('sec', whole)), hurt = mid(win.map((r) => r.taken / r.hp)), enough = g.length >= JUDGE.min;
    const verdict: Verdict = !enough ? 'few' : rate < JUDGE.hardRate || (whole.length > 0 && sec > JUDGE.slow) ? 'hard' : rate >= JUDGE.easyRate && whole.length > 0 && sec < JUDGE.fast && hurt < JUDGE.easyHurt ? 'weak' : 'ok';
    const tune = verdict === 'weak' ? Math.min(3, JUDGE.aim / Math.max(1, sec)) : verdict === 'hard' ? (sec > JUDGE.slow ? Math.max(0.5, JUDGE.slow / sec) : 0.8) : 1;
    return {
      t: g[0].t, mode: g[0].mode, sub: g[0].sub, n: g.length, wins: win.length, players: new Set(g.map((r) => r.p)).size, rate,
      lv: mid(of('lv')), lvs: [mid(of('lv'), 0.25), mid(of('lv'), 0.75)], atk: mid(of('atk')), atks: [mid(of('atk'), 0.25), mid(of('atk'), 0.75)], dps: mid(of('dps')), sec, hurt, bhp: mid(of('bhp', g)), guard: mid(of('guard')),
      loseLv: lose.length ? mid(of('lv', lose)) : null, loseRest: lose.length ? lose.reduce((a, r) => a + r.rest, 0) / lose.length : null, verdict, tune: Math.round(tune * 10) / 10,
    };
  }).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t));
}
export const BANDS: [string, number, number][] = [['1–9 級', 1, 9], ['10–14 級', 10, 14], ['15–19 級', 15, 19], ['20–29 級', 20, 29], ['30–39 級', 30, 39], ['40–59 級', 40, 59], ['60–79 級', 60, 79], ['80 級以上', 80, 999]];
/** 同一隻首領，依玩家等級分組 */
export const byBand = (rows: BossRow[]) => BANDS.map(([name, lo, hi]) => { const g = rows.filter((r) => r.lv >= lo && r.lv <= hi), w = g.filter((r) => r.win); return { name, n: g.length, wins: w.length, atk: mid(w.map((r) => r.atk)), dps: mid(w.map((r) => r.dps)), sec: mid(w.filter((r) => r.from >= 90).map((r) => r.sec)) }; }).filter((b) => b.n);
const cell = (v: unknown) => { const s = String(v); return /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (rows: BossRow[]) => [['p', ...KEYS].join(','), ...rows.map((r) => [r.p, ...KEYS.map((k) => r[k])].map(cell).join(','))].join('\r\n');

/** 本機與線上資料庫共用；內容與 cloud/migrations/0007_bosslog.sql 相同 */
export const LOG_TABLE = `CREATE TABLE IF NOT EXISTS bosslog (
  id INTEGER PRIMARY KEY AUTOINCREMENT, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  run TEXT NOT NULL UNIQUE, data TEXT NOT NULL
)`;
export const LOG_INDEX = 'CREATE INDEX IF NOT EXISTS bosslog_player ON bosslog(player_id, id)';
export const LOG_ADD = 'INSERT INTO bosslog (player_id, run, data) VALUES (?, ?, ?) ON CONFLICT DO NOTHING';
export const LOG_TRIM = `DELETE FROM bosslog WHERE player_id = ?1 AND id <= (SELECT id FROM bosslog WHERE player_id = ?1 ORDER BY id DESC LIMIT 1 OFFSET ${LOG.keep})`;
export const LOG_READ = `SELECT player_id AS p, data FROM bosslog ORDER BY id DESC LIMIT ${LOG.read}`;
export const logRow = (r: { p: number; data: string }): BossRow => ({ ...JSON.parse(r.data) as BossRun, p: r.p });

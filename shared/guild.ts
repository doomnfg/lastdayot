import { cleanName } from './name.ts';
import { isItem } from './items.ts';
import type { ItemId } from './items.ts';
import { validRun, worth } from './market.ts';
import type { SaveData } from './save.ts';
import { hash } from './worldgen.ts';
import { ENEMIES, isBoss } from './zones.ts';
import type { EnemyType } from './zones.ts';

/** 公會：共用倉庫、等級與每週任務，成員不必同時在線 */
export const GUILD = {
  /** 創立費用 */ cost: 100, members: 20, notice: 60, /** 每人每天最多取出幾次、靠捐獻得到多少公會經驗 */ takes: 20, giveXp: 120,
  /** 倉庫容量：基本與每級增加 */ room: 1000, roomUp: 400, /** 每級的經驗加成 */ xp: 0.02, /** 一次操作的數量上限 */ max: 999, work: 2000, log: 40,
};
/** 每一級需要的累計公會經驗 */
export const GUILD_LV = [0, 200, 600, 1200, 2000, 3200, 5000, 7500, 11000, 16000];
export const guildLv = (xp: number) => GUILD_LV.filter((n) => xp >= n).length;
export const guildRoom = (lv: number) => GUILD.room + (lv - 1) * GUILD.roomUp;
export type WorkKind = 'kill' | 'boss' | 'quest' | 'escort' | 'flame' | 'express' | 'realm';
export interface WorkDef { name: string; icon: string; unit: string; /** 每位成員的目標量 */ need: number; /** 每 1 單位的公會經驗 */ xp: number; token: number; items: [ItemId, number][] }
export const WORKS: Record<WorkKind, WorkDef> = {
  kill: { name: '清剿屍群', icon: '🧟', unit: '隻喪屍', need: 150, xp: 0.3, token: 40, items: [['ammo_9mm', 60]] },
  boss: { name: '獵殺首領', icon: '👹', unit: '隻首領', need: 5, xp: 10, token: 60, items: [['skill_book', 1]] },
  quest: { name: '支援冒險者公會', icon: '📜', unit: '件公會委託', need: 6, xp: 8, token: 45, items: [['parts', 6]] },
  escort: { name: '護送補給線', icon: '🛡️', unit: '趟護送', need: 3, xp: 16, token: 50, items: [['medkit', 3]] },
  flame: { name: '守夜人', icon: '🔥', unit: '夜守住火種', need: 6, xp: 8, token: 50, items: [['blueprint', 3]] },
  express: { name: '鐵路時刻表', icon: '🚂', unit: '站末日列車', need: 5, xp: 9, token: 50, items: [['adrenaline', 2]] },
  realm: { name: '異界遠征', icon: '🌀', unit: '次通關傳送門', need: 2, xp: 24, token: 60, items: [['rift_shard', 2]] },
};
export const WORK_KINDS = Object.keys(WORKS) as WorkKind[];
/** 本週的三個任務；所有公會相同 */
export function worksOf(week: number): WorkKind[] {
  return WORK_KINDS.map((k) => [hash(`guild${week}:${k}`) >>> 0, k] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, k]) => k);
}
/** 目標量隨成員數增加，但人多比較輕鬆 */
export const workNeed = (k: WorkKind, members: number) => Math.ceil(WORKS[k].need * (0.4 + 0.6 * Math.max(1, members)));
/** 目前的累計數，用來計算這次新增多少 */
export function workNow(s: SaveData): Record<WorkKind, number> {
  const t = s.codex.tally;
  return {
    kill: s.stats.kills, boss: Object.entries(s.codex.kills).reduce((a, [k, n]) => a + (Object.hasOwn(ENEMIES, k) && isBoss(k as EnemyType) ? n! : 0), 0), quest: s.quests.total,
    escort: t.escort ?? 0, flame: t.flame ?? 0, express: t.express ?? 0, realm: Object.values(s.realm?.clear ?? {}).reduce((a, n) => a + (n ?? 0), 0),
  };
}
/** 進行中的公會操作；寫在存檔裡，斷線後以相同代號重送，不會重複扣除或遺失物品 */
export type GuildOp = { run: string } & ({ op: 'create'; name: string } | { op: 'put' | 'take'; item: ItemId; n: number } | { op: 'work'; k: WorkKind; n: number } | { op: 'claim'; k: WorkKind });
/** 不牽涉物品的操作，不需要重送 */
export type GuildAct = { op: 'join'; id: number } | { op: 'leave' } | { op: 'kick'; id: number } | { op: 'notice'; text: string };
/** 存檔中的公會資料：名稱與等級供顯示與加成；sent 為已回報的累計數 */
export interface GuildMark { id: number; name: string; lv: number; sent: Record<WorkKind, number> }
const int = (x: unknown, lo: number, hi: number): x is number => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;
/** 能放進倉庫的物品：與市集相同，有參考價的才行 */
export const storable = (id: unknown): id is ItemId => isItem(id) && worth(id) > 0;
export function parseGuild(x: unknown): GuildOp | GuildAct | string {
  const d = x as Record<string, unknown>;
  if (typeof x !== 'object' || x === null) return '內容錯誤';
  switch (d.op) {
    case 'join': case 'kick': return int(d.id, 1, 2 ** 52) ? { op: d.op, id: d.id } : '對象錯誤';
    case 'leave': return { op: 'leave' };
    case 'notice': { const t = typeof d.text === 'string' ? d.text.replace(/\p{C}/gu, ' ').trim() : null; return t !== null && [...t].length <= GUILD.notice ? { op: 'notice', text: t } : `公告最多 ${GUILD.notice} 個字`; }
  }
  if (!validRun(d.run)) return '操作代號錯誤';
  const run = d.run;
  switch (d.op) {
    case 'create': { const name = cleanName(d.name); return name ? { op: 'create', run, name } : '公會名稱需為 1 到 16 個字'; }
    case 'put': case 'take': return storable(d.item) && int(d.n, 1, GUILD.max) ? { op: d.op, run, item: d.item, n: d.n } : '這個物品不能放進公會倉庫';
    case 'work': return WORK_KINDS.includes(d.k as WorkKind) && int(d.n, 1, GUILD.work) ? { op: 'work', run, k: d.k as WorkKind, n: d.n } : '任務錯誤';
    case 'claim': return WORK_KINDS.includes(d.k as WorkKind) ? { op: 'claim', run, k: d.k as WorkKind } : '任務錯誤';
  }
  return '不支援的操作';
}
export const validGops = (x: unknown) => Array.isArray(x) && x.length <= 20 && x.every((d) => { const p = parseGuild(d); return typeof p !== 'string' && 'run' in p; });
export const validGuild = (x: unknown) => { const g = x as GuildMark; return typeof g === 'object' && g !== null && int(g.id, 1, 2 ** 52) && typeof g.name === 'string' && g.name.length <= 40 && int(g.lv, 1, GUILD_LV.length) && typeof g.sent === 'object' && g.sent !== null && WORK_KINDS.every((k) => int(g.sent[k], 0, 1e12)); };
/** 獲得經驗的加成 */
export const guildXp = (s: SaveData) => (s.guild ? s.guild.lv * GUILD.xp : 0);
/** 上次回報後新增的進度；輪迴等原因讓累計數變少時從現在重新算起 */
export function newWork(s: SaveData, week: number): { k: WorkKind; n: number }[] {
  if (!s.guild) return [];
  const now = workNow(s), on = worksOf(week), out: { k: WorkKind; n: number }[] = [];
  for (const k of WORK_KINDS) {
    const d = now[k] - s.guild.sent[k];
    if (d > 0 && on.includes(k)) out.push({ k, n: Math.min(GUILD.work, d) });
    s.guild.sent[k] = now[k];
  }
  return out;
}
export const workPrize = (k: WorkKind, lv: number): [ItemId, number][] => [['token', Math.round(WORKS[k].token * (1 + (lv - 1) * 0.1))], ...WORKS[k].items];

// ---------- 畫面資料 ----------
export interface GuildLine { id: number; name: string; lv: number; members: number; notice: string }
export interface GuildMember { id: number; name: string; lead: boolean; me: boolean; /** 本週與累計貢獻 */ week: number; total: number }
export interface GuildNote { name: string; op: string; item: string; n: number; at: number }
export interface GuildView {
  id: number; name: string; notice: string; lead: boolean; xp: number; lv: number; members: GuildMember[]; items: [ItemId, number][]; used: number; room: number;
  works: { k: WorkKind; n: number; need: number; got: boolean }[]; /** 本週有貢獻才能領獎 */ worked: boolean; takes: number; log: GuildNote[];
}
export interface GuildPage { mine: GuildView | null; list: GuildLine[] }

// ---------- 資料庫：本機與線上共用 ----------
/** 內容與 cloud/migrations/0008_guild.sql 相同。倉庫、等級與任務進度都由 guild_log 加總，單一寫入就能完成一筆操作 */
export const GUILD_TABLES = [
  `CREATE TABLE IF NOT EXISTS guilds (
  id INTEGER PRIMARY KEY AUTOINCREMENT, run TEXT NOT NULL UNIQUE, name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  notice TEXT NOT NULL DEFAULT '', leader INTEGER NOT NULL, at INTEGER NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS guild_members (
  player_id INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
  guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE, at INTEGER NOT NULL
)`,
  `CREATE TABLE IF NOT EXISTS guild_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id INTEGER NOT NULL REFERENCES guilds(id) ON DELETE CASCADE, player_id INTEGER NOT NULL,
  run TEXT NOT NULL UNIQUE, op TEXT NOT NULL, item TEXT NOT NULL, n INTEGER NOT NULL, xp INTEGER NOT NULL, week INTEGER NOT NULL, day INTEGER NOT NULL, at INTEGER NOT NULL
)`,
  'CREATE INDEX IF NOT EXISTS guild_member ON guild_members(guild_id)',
  'CREATE INDEX IF NOT EXISTS guild_logs ON guild_log(guild_id, op, item)',
];
type Row = Record<string, string | number | null>;
/** 執行一句 SQL；本機為 node:sqlite，線上為 D1 */
export type Query = (sql: string, args: (string | number)[]) => Promise<Row[]>;
export interface GuildNow { at: number; week: number; day: number }
const MINE = 'SELECT g.id, g.name, g.notice, g.leader FROM guild_members m JOIN guilds g ON g.id = m.guild_id WHERE m.player_id = ?';
const num = (r: Row | undefined, k: string) => Number(r?.[k] ?? 0);

export async function guildPage(q: Query, me: number, now: GuildNow): Promise<GuildPage> {
  const [g] = await q(MINE, [me]);
  if (!g) {
    const rows = await q(`SELECT g.id, g.name, g.notice, (SELECT count(*) FROM guild_members m WHERE m.guild_id = g.id) AS members, (SELECT coalesce(sum(xp), 0) FROM guild_log l WHERE l.guild_id = g.id) AS xp FROM guilds g ORDER BY xp DESC, g.id LIMIT 50`, []);
    return { mine: null, list: rows.map((r) => ({ id: num(r, 'id'), name: String(r.name), notice: String(r.notice), members: num(r, 'members'), lv: guildLv(num(r, 'xp')) })) };
  }
  const id = num(g, 'id'), [sum, people, items, work, claims, mine, log] = await Promise.all([
    q('SELECT coalesce(sum(xp), 0) AS xp FROM guild_log WHERE guild_id = ?', [id]),
    q(`SELECT m.player_id AS id, coalesce(p.name, '無名倖存者') AS name, (SELECT coalesce(sum(xp), 0) FROM guild_log l WHERE l.guild_id = ?1 AND l.player_id = m.player_id) AS total, (SELECT coalesce(sum(xp), 0) FROM guild_log l WHERE l.guild_id = ?1 AND l.player_id = m.player_id AND l.week = ?2) AS week
      FROM guild_members m JOIN players p ON p.id = m.player_id WHERE m.guild_id = ?1 ORDER BY total DESC, m.at`, [id, now.week]),
    q("SELECT item, sum(n) AS n FROM guild_log WHERE guild_id = ? AND op IN ('put', 'take') GROUP BY item HAVING sum(n) > 0", [id]),
    q("SELECT item, sum(n) AS n FROM guild_log WHERE guild_id = ? AND op = 'work' AND week = ? GROUP BY item", [id, now.week]),
    q("SELECT item FROM guild_log WHERE player_id = ? AND op = 'claim' AND week = ?", [me, now.week]),
    q("SELECT (SELECT count(*) FROM guild_log WHERE player_id = ?1 AND op = 'take' AND day = ?2) AS takes, (SELECT count(*) FROM guild_log WHERE guild_id = ?3 AND player_id = ?1 AND week = ?4 AND op IN ('work', 'put')) AS worked", [me, now.day, id, now.week]),
    q(`SELECT coalesce(p.name, '離開的成員') AS name, l.op, l.item, l.n, l.at FROM guild_log l LEFT JOIN players p ON p.id = l.player_id WHERE l.guild_id = ? ORDER BY l.id DESC LIMIT ${GUILD.log}`, [id]),
  ]);
  const xp = num(sum[0], 'xp'), lv = guildLv(xp), goods = items.filter((r) => isItem(r.item)).map((r): [ItemId, number] => [r.item as ItemId, Number(r.n)]);
  return {
    list: [], mine: {
      id, name: String(g.name), notice: String(g.notice), lead: num(g, 'leader') === me, xp, lv,
      members: people.map((r) => ({ id: num(r, 'id'), name: String(r.name), lead: num(r, 'id') === num(g, 'leader'), me: num(r, 'id') === me, week: num(r, 'week'), total: num(r, 'total') })),
      items: goods, used: goods.reduce((a, [, n]) => a + n, 0), room: guildRoom(lv),
      works: worksOf(now.week).map((k) => ({ k, n: num(work.find((r) => r.item === k), 'n'), need: workNeed(k, people.length), got: claims.some((r) => r.item === k) })),
      worked: num(mine[0], 'worked') > 0, takes: Math.max(0, GUILD.takes - num(mine[0], 'takes')),
      log: log.map((r) => ({ name: String(r.name), op: String(r.op), item: String(r.item), n: num(r, 'n'), at: num(r, 'at') })),
    },
  };
}
export type GuildOut = { ok: true; gain: [ItemId, number][] } | { ok: false; why: string };
const no = (why: string): GuildOut => ({ ok: false, why }), yes = (gain: [ItemId, number][] = []): GuildOut => ({ ok: true, gain });
const LOG = 'INSERT INTO guild_log (guild_id, player_id, run, op, item, n, xp, week, day, at)';

/** 執行一項操作；同一代號重送時結果相同，不會重複 */
export async function guildDo(q: Query, me: number, d: GuildOp | GuildAct, now: GuildNow): Promise<GuildOut> {
  if ('run' in d && d.op !== 'create') { // 重送：之前已經完成，即使後來退出公會也算數
    const [old] = await q('SELECT op, item, n, xp, guild_id FROM guild_log WHERE run = ? AND player_id = ?', [d.run, me]);
    if (old) return old.op !== d.op ? no('操作代號錯誤') : d.op === 'take' ? yes([[d.item, d.n]]) : d.op === 'claim' ? yes(workPrize(d.k, num(old, 'n'))) : yes();
  }
  if (d.op === 'create') {
    await q('INSERT INTO guilds (run, name, leader, at) SELECT ?1, ?2, ?3, ?4 WHERE NOT EXISTS (SELECT 1 FROM guild_members WHERE player_id = ?3) ON CONFLICT DO NOTHING', [d.run, d.name, me, now.at]);
    const [g] = await q('SELECT id FROM guilds WHERE run = ? AND leader = ?', [d.run, me]);
    if (!g) return no('已經有同名的公會，或你已加入公會');
    await q('INSERT INTO guild_members (player_id, guild_id, at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', [me, num(g, 'id'), now.at]);
    return yes();
  }
  const [g] = await q(MINE, [me]), id = num(g, 'id');
  if (d.op === 'join') {
    if (g) return no('你已經加入公會了');
    await q(`INSERT INTO guild_members (player_id, guild_id, at) SELECT ?1, id, ?3 FROM guilds WHERE id = ?2 AND (SELECT count(*) FROM guild_members WHERE guild_id = ?2) < ${GUILD.members} ON CONFLICT DO NOTHING`, [me, d.id, now.at]);
    return (await q(MINE, [me])).length ? yes() : no('這個公會已經滿員或解散了');
  }
  if (!g) return no('你還沒有加入公會');
  const lead = num(g, 'leader') === me;
  if (d.op === 'leave') {
    await q('DELETE FROM guild_members WHERE player_id = ?', [me]);
    const [next] = await q('SELECT player_id AS id FROM guild_members WHERE guild_id = ? ORDER BY at, player_id LIMIT 1', [id]);
    if (!next) { await q('DELETE FROM guild_log WHERE guild_id = ?', [id]); await q('DELETE FROM guilds WHERE id = ?', [id]); } else if (lead) await q('UPDATE guilds SET leader = ? WHERE id = ?', [num(next, 'id'), id]);
    return yes();
  }
  if (d.op === 'kick' || d.op === 'notice') {
    if (!lead) return no('只有會長可以這麼做');
    if (d.op === 'notice') { await q('UPDATE guilds SET notice = ? WHERE id = ?', [d.text, id]); return yes(); }
    if (d.id === me) return no('會長不能移除自己');
    await q('DELETE FROM guild_members WHERE player_id = ? AND guild_id = ?', [d.id, id]); return yes();
  }
  const base = [id, me, d.run];
  if (d.op === 'put') {
    const xp = num((await q('SELECT coalesce(sum(xp), 0) AS xp FROM guild_log WHERE guild_id = ?', [id]))[0], 'xp');
    await q(`${LOG} SELECT ?1, ?2, ?3, 'put', ?4, ?5, max(0, min(?6, ${GUILD.giveXp} - (SELECT coalesce(sum(xp), 0) FROM guild_log WHERE player_id = ?2 AND op = 'put' AND day = ?8))), ?7, ?8, ?9
      WHERE (SELECT coalesce(sum(n), 0) FROM guild_log WHERE guild_id = ?1 AND op IN ('put', 'take')) + ?5 <= ?10 ON CONFLICT DO NOTHING`, [...base, d.item, d.n, Math.floor(worth(d.item) * d.n), now.week, now.day, now.at, guildRoom(guildLv(xp))]);
  } else if (d.op === 'take') {
    await q(`${LOG} SELECT ?1, ?2, ?3, 'take', ?4, -?5, 0, ?6, ?7, ?8 WHERE (SELECT coalesce(sum(n), 0) FROM guild_log WHERE guild_id = ?1 AND op IN ('put', 'take') AND item = ?4) >= ?5
      AND (SELECT count(*) FROM guild_log WHERE player_id = ?2 AND op = 'take' AND day = ?7) < ${GUILD.takes} ON CONFLICT DO NOTHING`, [...base, d.item, d.n, now.week, now.day, now.at]);
  } else if (d.op === 'work') {
    if (!worksOf(now.week).includes(d.k)) return yes(); // 換週後送到的舊進度不計入
    await q(`${LOG} VALUES (?1, ?2, ?3, 'work', ?4, ?5, ?6, ?7, ?8, ?9) ON CONFLICT DO NOTHING`, [...base, d.k, d.n, Math.max(1, Math.floor(d.n * WORKS[d.k].xp)), now.week, now.day, now.at]);
  } else if (d.op === 'claim') {
    const v = (await guildPage(q, me, now)).mine, w = v?.works.find((x) => x.k === d.k);
    if (!v || !w) return no('這不是本週的任務');
    if (w.n < w.need) return no('任務還沒完成');
    if (!v.worked) return no('本週有出力或捐獻的成員才能領獎');
    await q(`${LOG} SELECT ?1, ?2, ?3, 'claim', ?4, ?5, 15, ?6, ?7, ?8 WHERE NOT EXISTS (SELECT 1 FROM guild_log WHERE player_id = ?2 AND op = 'claim' AND item = ?4 AND week = ?6) ON CONFLICT DO NOTHING`, [...base, d.k, v.lv, now.week, now.day, now.at]);
    const [done] = await q('SELECT n FROM guild_log WHERE run = ? AND player_id = ?', [d.run, me]);
    return done ? yes(workPrize(d.k, num(done, 'n'))) : no('本週已經領過這個獎勵');
  }
  const [done] = await q('SELECT 1 AS ok FROM guild_log WHERE run = ? AND player_id = ?', [d.run, me]);
  return done ? yes(d.op === 'take' ? [[d.item, d.n]] : []) : no(d.op === 'put' ? '公會倉庫放不下這麼多' : '倉庫數量不足，或今天的領取次數已用完');
}
/** 刪除帳號前先退出公會，並移除紀錄中的玩家代號；倉庫存量不變 */
export async function guildErase(q: Query, me: number, now: GuildNow) {
  await guildDo(q, me, { op: 'leave' }, now);
  await q('UPDATE guild_log SET player_id = 0 WHERE player_id = ?', [me]);
}

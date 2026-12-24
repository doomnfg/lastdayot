import type { RaidLine } from './raid.ts';
import type { Rank } from './weekly.ts';

/** 排行榜資料：由存檔取出的原始數字；分數讀取時才計算，改公式不必更動資料庫 */
export interface RankRow { player: number; name: string; time: number; level: number; kills: number; maze: number; ach: number; loop: number; diff: string | null }
export type BoardId = 'score' | 'days' | 'level' | 'kills' | 'maze' | 'ach';
export interface RankLine { name: string; v: number; /** 補充說明 */ sub: string }
export interface Ranks { at: number; boards: Record<BoardId, RankLine[]>; weekly: Rank[]; /** 本週首領連戰 */ rush: Rank[]; /** 本週世界首領 */ raid: { hp: number; total: number; rows: RaidLine[] } }
export const BOARDS: Record<BoardId, { icon: string; name: string; unit: string; note: string }> = {
  score: { icon: '👑', name: '綜合生存', unit: '分', note: '天數×20＋等級×50＋擊殺×2＋迷宮層數×40＋成就×30＋輪迴×1000，再依難度加權（輕鬆 0.8、普通 1、硬核 1.3）' },
  days: { icon: '📅', name: '存活天數', unit: '天', note: '目前這一輪存活的天數' },
  level: { icon: '⭐', name: '等級', unit: '級', note: '角色等級' },
  kills: { icon: '🎯', name: '擊殺', unit: '隻', note: '累計擊倒的敵人' },
  maze: { icon: '🌀', name: '迷宮', unit: '層', note: '無盡地下迷宮抵達的最深樓層' },
  ach: { icon: '🏆', name: '成就', unit: '個', note: '已領獎的成就數量' },
};
export const BOARD_IDS = Object.keys(BOARDS) as BoardId[];
const WEIGHT: Record<string, number> = { easy: 0.8, normal: 1, hard: 1.3 };
const daysOf = (r: RankRow) => Math.floor(r.time / 1440) + 1;
export const scoreOf = (r: RankRow) => Math.round((daysOf(r) * 20 + r.level * 50 + r.kills * 2 + r.maze * 40 + r.ach * 30 + r.loop * 1000) * (WEIGHT[r.diff ?? 'normal'] ?? 1));
const VALUE: Record<BoardId, (r: RankRow) => number> = { score: scoreOf, days: daysOf, level: (r) => r.level, kills: (r) => r.kills, maze: (r) => r.maze, ach: (r) => r.ach };
export const TOP = 10;
/** 每位玩家只取最好的一份存檔；同分時分數高的在前 */
export function rankings(rows: RankRow[]): Ranks['boards'] {
  const of = (id: BoardId): RankLine[] => {
    const best = new Map<number, RankRow>(), v = VALUE[id], better = (a: RankRow, b: RankRow) => v(a) - v(b) || scoreOf(a) - scoreOf(b);
    for (const r of rows) { const old = best.get(r.player); if (v(r) > 0 && (!old || better(r, old) > 0)) best.set(r.player, r); }
    return [...best.values()].sort((a, b) => better(b, a) || a.player - b.player).slice(0, TOP).map((r) => ({ name: r.name, v: v(r), sub: id === 'score' ? `第 ${daysOf(r)} 天・等級 ${r.level}${r.loop ? `・輪迴 ${r.loop}` : ''}` : id === 'level' ? `第 ${daysOf(r)} 天` : `等級 ${r.level}` }));
  };
  return Object.fromEntries(BOARD_IDS.map((id) => [id, of(id)])) as Ranks['boards'];
}

/** 本機與線上資料庫共用；內容與 cloud/migrations/0002_ranks.sql 相同 */
export const RANK_TABLE = `CREATE TABLE IF NOT EXISTS ranks (
  player_id INTEGER NOT NULL, slot INTEGER NOT NULL,
  time REAL NOT NULL, level INTEGER NOT NULL, kills INTEGER NOT NULL, maze INTEGER NOT NULL, ach INTEGER NOT NULL, loop INTEGER NOT NULL, diff TEXT,
  PRIMARY KEY (player_id, slot),
  FOREIGN KEY (player_id, slot) REFERENCES saves(player_id, slot) ON DELETE CASCADE
)`;
/** 由存檔重新取出排行榜數字；後面可再接 WHERE 條件 */
export const RANK_FILL = `INSERT OR REPLACE INTO ranks (player_id, slot, time, level, kills, maze, ach, loop, diff)
SELECT player_id, slot, json_extract(data, '$.time'), json_extract(data, '$.player.level'), json_extract(data, '$.stats.kills'),
  coalesce(json_extract(data, '$.maze.best'), 0), coalesce(json_array_length(data, '$.codex.got'), 0), coalesce(json_extract(data, '$.loop'), 0), json_extract(data, '$.diff')
FROM saves`;
export const RANK_READ = `SELECT r.player_id AS player, coalesce(p.name, '無名倖存者') AS name, r.time, r.level, r.kills, r.maze, r.ach, r.loop, r.diff FROM ranks r JOIN players p ON p.id = r.player_id`;

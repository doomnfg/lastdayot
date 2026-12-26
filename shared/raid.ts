import type { ItemId } from './items.ts';
import { maxHp } from './rules.ts';
import type { Move } from './moves.ts';
import type { SaveData } from './save.ts';
import { hash, rng } from './worldgen.ts';
import type { World } from './worldgen.ts';
import type { EnemyType } from './zones.ts';

/** 世界首領：每週一隻，生命由所有玩家共同扣除；用自己角色的分身挑戰，不消耗物資 */
export interface WorldBoss { t: EnemyType; name: string; icon: string; tip: string }
export const WORLD_BOSSES: WorldBoss[] = [
  { t: 'titan', name: '腐海巨像', icon: '🧟', tip: '會朝遠處噴發腐蝕液，貼近時小心重擊。' },
  { t: 'warden', name: '鐵獄審判官', icon: '⛓️', tip: '警棍砸地會擴散震波，看準時機翻滾穿過。' },
  { t: 'butcher', name: '血肉屠王', icon: '🔪', tip: '橫掃範圍很大，繞到側面攻擊。' },
  { t: 'jack', name: '焚村南瓜王', icon: '🎃', tip: '會放出蝙蝠群與南瓜炸彈，保持移動。' },
  { t: 'boss', name: '地淵吞噬者', icon: '🪨', tip: '每次狂暴都會呼喚同伴，先清掉再回頭打首領。' },
  { t: 'krampus', name: '霜夜巨魔', icon: '❄️', tip: '衝撞前會停頓，往旁邊翻滾。' },
];
export const bossOf = (week: number) => WORLD_BOSSES[(week * 5 + 1) % WORLD_BOSSES.length];
/** 每場秒數、每天場數 */
export const RAID_SEC = 180, RAID_TRIES = 3;
/** 首領生命至少這麼多；上週全員傷害較高時，跟著提高 */
export const RAID_HP = 600_000;
/** 從這一週起使用新的生命；更早的週次維持舊數值，已擊敗的結果與獎勵才不會改變 */
export const RAID_SINCE = 2973, RAID_HP_OLD = 60_000;
/** before 為前一週的全員傷害 */
export const hpFor = (before: number, week = RAID_SINCE) => Math.max(week < RAID_SINCE ? RAID_HP_OLD : RAID_HP, Math.round(before * 0.8 / 1000) * 1000);
/** 每過一分鐘狂暴一次：傷害、移動速度與出招間隔的倍率 */
export const RAID_STAGES = [{ dmg: 1, fast: 1.15, cd: 0.85 }, { dmg: 1.25, fast: 1.3, cd: 0.7 }, { dmg: 1.55, fast: 1.5, cd: 0.55 }];
export const raidStage = (sec: number) => Math.min(RAID_STAGES.length - 1, Math.max(0, Math.floor(sec / 60)));
/** 首領的基本攻擊傷害：六隻首領相同，隨挑戰者等級提高 */
export const raidHitOf = (level: number) => 24 * (1.3 + Math.min(level, 40) * 0.055);
/** 所有世界首領共用的追加招式；rage 為第一次狂暴後才會使用 */
export const RAID_MOVES: Move[] = [
  { k: 'blink', name: '裂地突襲', min: 6, max: 22, wind: 0.85, cd: 4, dmg: 1.2, r: 3.2 },
  { k: 'rain', name: '天降碎岩', min: 2, max: 22, wind: 0.95, cd: 5, dmg: 0.9, r: 2.1, n: 7 },
  { k: 'ring', name: '狂怒震波', max: 14, wind: 0.9, cd: 6, dmg: 1, r: 15, n: 2, rage: true },
  { k: 'fan', name: '碎骨飛刺', min: 2, max: 16, wind: 0.75, cd: 5, dmg: 0.7, r: 15, n: 9, rage: true },
];
/** 狂暴時呼喚的同伴 */
export const RAID_KIN: Record<string, [EnemyType, number]> = { titan: ['soldier', 2], warden: ['inmate', 3], butcher: ['rat', 5], jack: ['runner', 3], boss: ['crawler', 4], krampus: ['runner', 3] };
/** 單場傷害上限，只用來擋掉明顯錯誤的數字 */
export const RAID_MAX = 5_000_000;
/** 台灣時間的日期編號；每天 00:00 恢復場數 */
export const raidDay = (ms: number) => Math.floor((ms + 8 * 36e5) / 864e5);

export interface RaidRow { week: number; id: number; name: string; dmg: number; tries: number; day: number }
export interface RaidLine { name: string; dmg: number }
export interface RaidStatus {
  week: number; hp: number; total: number; rows: RaidLine[];
  me: { dmg: number; rank: number; left: number };
  /** 上週的結果，用來領取名次獎勵 */
  last: { week: number; won: boolean; rank: number; dmg: number; players: number };
}
/** rows 需包含本週、上週與上上週 */
export function raidStatus(rows: RaidRow[], me: number, week: number, day: number): RaidStatus {
  const of = (w: number) => rows.filter((r) => r.week === w).sort((a, b) => b.dmg - a.dmg || a.id - b.id), sum = (l: RaidRow[]) => l.reduce((a, r) => a + r.dmg, 0);
  const now = of(week), old = of(week - 1), i = now.findIndex((r) => r.id === me), j = old.findIndex((r) => r.id === me), was = sum(old);
  return {
    week, hp: hpFor(was, week), total: sum(now), rows: now.slice(0, 10).map(({ name, dmg }) => ({ name, dmg })),
    me: { dmg: now[i]?.dmg ?? 0, rank: i + 1, left: RAID_TRIES - (now[i]?.day === day ? now[i].tries : 0) },
    last: { week: week - 1, won: was > 0 && was >= hpFor(sum(of(week - 2)), week - 1), rank: j + 1, dmg: old[j]?.dmg ?? 0, players: old.length },
  };
}
/** 本機與線上資料庫共用；內容與 cloud/migrations/0003_codes_raid.sql 相同 */
export const RAID_TABLE = `CREATE TABLE IF NOT EXISTS raid (
  week INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  dmg INTEGER NOT NULL, tries INTEGER NOT NULL, day INTEGER NOT NULL, run TEXT NOT NULL,
  PRIMARY KEY (week, player_id)
)`;
/** 參數：週次、玩家、傷害、日期、場次代號。同一場重送不會重複計算；當天場數用完時不寫入 */
export const RAID_ADD = `INSERT INTO raid (week, player_id, dmg, tries, day, run) VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT (week, player_id) DO UPDATE SET
  dmg = dmg + excluded.dmg, tries = CASE WHEN day = excluded.day THEN tries + 1 ELSE 1 END, day = excluded.day, run = excluded.run
  WHERE run <> excluded.run AND (day <> excluded.day OR tries < ${RAID_TRIES})`;
export const RAID_READ = `SELECT r.week, r.player_id AS id, coalesce(p.name, '無名倖存者') AS name, r.dmg, r.tries, r.day FROM raid r JOIN players p ON p.id = r.player_id WHERE r.week BETWEEN ? AND ?`;
export const RAID_RUN = 'SELECT 1 FROM raid WHERE week = ? AND player_id = ? AND run = ?';
export const validRaidRun = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{16,40}$/.test(x);

type Loot = [ItemId, number][];
/** 個人累積傷害獎勵，每週每階一次 */
export const RAID_TIERS: { dmg: number; items: Loot }[] = [
  { dmg: 1_000, items: [['token', 20], ['medkit', 1]] }, { dmg: 5_000, items: [['token', 40], ['ruby1', 1], ['topaz1', 1]] },
  { dmg: 15_000, items: [['token', 60], ['skill_book', 1], ['emerald1', 1], ['sapphire1', 1]] }, { dmg: 40_000, items: [['token', 100], ['blueprint', 4], ['amethyst2', 1]] },
  { dmg: 100_000, items: [['token', 160], ['skill_book', 2], ['ruby2', 1], ['sapphire2', 1]] },
  { dmg: 250_000, items: [['token', 220], ['skill_book', 2], ['emerald3', 1]] }, { dmg: 500_000, items: [['token', 300], ['skill_book', 3], ['amethyst3', 1], ['sapphire3', 1]] },
];
/** 擊敗首領時，所有參與者都能領 */
export const RAID_WIN: Loot = [['token', 80], ['skill_book', 1], ['emerald2', 1]];
/** 上週名次獎勵 */
export const RAID_RANKS: { to: number; name: string; items: Loot }[] = [
  { to: 1, name: '第 1 名', items: [['token', 200], ['skill_book', 3], ['ruby3', 1]] }, { to: 3, name: '第 2–3 名', items: [['token', 120], ['skill_book', 2], ['sapphire2', 1], ['ruby2', 1]] },
  { to: 10, name: '第 4–10 名', items: [['token', 70], ['skill_book', 1], ['topaz2', 1]] }, { to: Infinity, name: '其他參與者', items: [['token', 30], ['topaz1', 1]] },
];
/** 領取記錄：tier 本週傷害階段；won 已領擊敗獎勵的週次；rank 已領名次獎勵的週次 */
export interface RaidGot { week: number; tier: number; won: number; rank: number }
export const validRaid = (x: unknown) => { const r = x as RaidGot; return typeof r === 'object' && r !== null && [r.week, r.tier, r.won, r.rank].every((n) => Number.isInteger(n) && n >= -1) && r.tier <= RAID_TIERS.length; };
const got = (s: SaveData, week: number): RaidGot => { const r = s.raid ?? { week, tier: 0, won: -1, rank: -1 }; return r.week === week ? r : { ...r, week, tier: 0 }; };
export const raidTier = (s: SaveData, week: number) => got(s, week).tier;
/** 目前可領的獎勵；take 時才記錄為已領 */
export function claimRaid(s: SaveData, st: RaidStatus, take = true): { why: string[]; items: Loot } {
  const r = { ...got(s, st.week) }, why: string[] = [], sum = new Map<ItemId, number>(), add = (l: Loot) => l.forEach(([id, n]) => sum.set(id, (sum.get(id) ?? 0) + n));
  const to = RAID_TIERS.filter((t) => st.me.dmg >= t.dmg).length;
  if (to > r.tier) { RAID_TIERS.slice(r.tier, to).forEach((t) => add(t.items)); why.push(`本週累積傷害第 ${to} 階`); r.tier = to; }
  if (st.total >= st.hp && st.me.dmg > 0 && r.won < st.week) { add(RAID_WIN); why.push('本週首領已擊敗'); r.won = st.week; }
  if (st.last.rank > 0 && r.rank < st.last.week) {
    add(RAID_RANKS.find((x) => st.last.rank <= x.to)!.items); why.push(`上週第 ${st.last.rank} 名`); r.rank = st.last.week;
    if (st.last.won && r.won < st.last.week) { add(RAID_WIN); why.push('上週首領已擊敗'); r.won = st.last.week; }
  }
  if (take && why.length) s.raid = r;
  return { why, items: [...sum] };
}

/** 挑戰用的分身：沿用自己的等級、技能與裝備，結束後丟棄 */
export function raidSave(s: SaveData, week: number): SaveData {
  const d = structuredClone(s);
  d.week = week; d.arena = true;
  for (const k of ['event', 'plot', 'fest', 'guide'] as const) delete d[k];
  d.quests.list = []; if (d.adv) d.adv.list = []; d.bags = []; d.horde = { ...d.horde, wave: 0, left: 0 }; d.goal = 999; d.maze = { d: 1, best: 0, gate: 0, resetAt: 0, floors: {} };
  Object.assign(d.player, { zone: 'maze', x: 0, z: 12, food: 100, water: 100, warm: 100 }); d.player.hp = maxHp(d);
  return d;
}
export const ARENA = 19;
/** 圓形競技場：外圍岩壁、幾根可躲的石柱與火把 */
export function arenaWorld(week: number): World {
  const R = rng(hash(`raid${week}`)), w: World = { nodes: [], boxes: [], enemies: [], walls: [], pumps: [], decor: [], theme: week % 5, start: { x: 0, z: 12 }, stairs: [] };
  const cell = 3;
  for (let x = -28.5; x <= 28.5; x += cell) for (let z = -28.5; z <= 28.5; z += cell) if (Math.hypot(x, z) > ARENA) w.walls.push({ x, z, w: cell, d: cell });
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.6 + (R() - 0.5) * 0.4, r = 9.5 + R() * 2; w.walls.push({ x: Math.sin(a) * r, z: Math.cos(a) * r, w: 1.8, d: 1.8 }); }
  for (let i = 0; i < 10; i++) { const a = i * 0.6283 + 0.3; w.decor.push({ t: 'torch', x: Math.sin(a) * 15.6, z: Math.cos(a) * 15.6, rot: 0 }); }
  w.enemies.push({ id: 'arena', t: bossOf(week).t, x: 0, z: -6 });
  return w;
}

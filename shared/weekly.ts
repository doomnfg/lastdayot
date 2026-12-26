import { EQUIP_ORDER } from './items.ts';
import { newStack } from './inventory.ts';
import type { ItemId } from './items.ts';
import { newSave } from './save.ts';
import type { SaveData } from './save.ts';
import { hash } from './worldgen.ts';
import type { World } from './worldgen.ts';

/** 每週挑戰：全伺服器同一座迷宮、同一套裝備與規則，比誰走得深 */
export interface Rule {
  name: string; icon: string; text: string; /** 不能使用的攻擊方式 */ ban?: 'melee' | 'ranged'; noHeal?: true; noRoll?: true; /** 每一層都能選祝福 */ boons?: true;
  /** 敵人的生命與傷害、玩家的傷害、擊倒敵人恢復的生命、敵人增加的比例 */ hp?: number; dmg?: number; mine?: number; leech?: number; more?: number;
}
export const RULES: Rule[] = [
  { name: '近身搏殺', icon: '⚔️', text: '只能用近戰武器；擊倒敵人恢復 3 生命', ban: 'ranged', leech: 3 },
  { name: '玻璃大砲', icon: '💥', text: '你的傷害 ×2.2，敵人的傷害 ×2', mine: 2.2, dmg: 2 },
  { name: '屍海', icon: '🌊', text: '敵人數量 +80%，生命 −35%', more: 0.8, hp: 0.65 },
  { name: '斷藥', icon: '💊', text: '所有醫療品無效；擊倒敵人恢復 6 生命', noHeal: true, leech: 6 },
  { name: '神射手', icon: '🎯', text: '只能用弓與槍械；彈藥有限，省著用', ban: 'melee' },
  { name: '祝福盛宴', icon: '✨', text: '每一層都能選一個祝福；敵人生命 +50%、傷害 +40%', boons: true, hp: 1.5, dmg: 1.4 },
  { name: '腳踏實地', icon: '🥾', text: '不能翻滾；敵人傷害 −15%', noRoll: true, dmg: 0.85 },
  { name: '巨人國', icon: '🗿', text: '敵人生命 ×2，你的傷害 +30%', hp: 2, mine: 1.3 },
];
const WEEK = 7 * 864e5;
/** 台灣時間每週一 00:00 換新 */
export const weekOf = (ms: number) => Math.floor((ms + 8 * 36e5 - 4 * 864e5) / WEEK);
export const weekEnd = (week: number) => (week + 1) * WEEK + 4 * 864e5 - 8 * 36e5;
export const weekRule = (week: number) => RULES[week * 3 % RULES.length];
export const ruleOf = (s: SaveData): Rule | undefined => (s.week === undefined || s.mode ? undefined : s.rush ? rushRule(s.week) : s.arena ? undefined : weekRule(s.week));
/** 首領連戰的規則：不含只和小怪、樓層有關的兩種 */
const DUELS = RULES.filter((r) => !r.more && !r.boons);
export const rushRule = (week: number) => DUELS[(week * 5 + 2) % DUELS.length];
/** 同一週同一層的地形對每個人都一樣 */
export const weekSeed = (week: number, d: number) => hash(`week${week}:${d}`) >>> 1;
export const KIT_LV = 20;
const KIT: Record<string, number> = { medkit: 6, bandage: 10, canned: 8, water: 8, repair_kit: 2 };
const ARMS: Record<'melee' | 'ranged', [ItemId[], Partial<Record<ItemId, number>>]> = {
  melee: [['machete', 'machete', 'nail_bat'], {}],
  ranged: [['smg', 'bow', 'shotgun'], { ammo_9mm: 297, arrow: 99, shell: 60 }],
};
/** 挑戰專用的臨時角色；不會寫回玩家的存檔 */
export function trialSave(week: number, rule = weekRule(week)): SaveData {
  const s = newSave(), ban = rule.ban;
  s.week = week; s.goal = 999; s.talent.total = 1;
  s.player.level = KIT_LV; s.skills = { melee: 4, ranged: 4, vitality: 5, swift: 3, scavenge: 3 };
  s.equip = [newStack('helmet'), newStack('plate_vest'), newStack('steel_boots'), newStack('tactical_bag'), newStack('combat_gloves')]; while (s.equip.length < EQUIP_ORDER.length) s.equip.push(null);
  s.inv = Array(45).fill(null);
  const items: [ItemId, number][] = [];
  for (const k of ['melee', 'ranged'] as const) if (ban !== k) { const [arms, ammo] = ARMS[k]; items.push(...arms.slice(0, ban ? 3 : 2).map((id) => [id, 1] as [ItemId, number]), ...(Object.entries(ammo) as [ItemId, number][])); }
  if (!ban) items.splice(items.findIndex(([id]) => id === 'shell'), 1);
  items.push(...(Object.entries(KIT) as [ItemId, number][]));
  s.equip[5] = newStack(items.shift()![0]);
  let i = 0;
  for (const [id, n] of items) for (let left = n; left > 0; left -= 99) s.inv[i++] = { ...newStack(id), n: Math.min(99, left) };
  Object.assign(s.player, { zone: 'maze', hp: 100, food: 100, water: 100 });
  s.maze.run = { boons: {}, deep: 0 };
  return s;
}
/** 依規則增加敵人；傳送門守衛不重複 */
export function trialWorld(w: World, r: Rule) {
  if (!r.more) return;
  const base = w.enemies.filter((e) => !e.id.startsWith('guard'));
  for (const e of base.slice(0, Math.round(base.length * r.more))) w.enemies.push({ ...e, id: `${e.id}x`, x: e.x + 0.7, z: e.z - 0.5 });
}
export const TIERS: { d: number; token: number; items: [ItemId, number][] }[] = [
  { d: 3, token: 20, items: [['medkit', 2]] }, { d: 6, token: 30, items: [['skill_book', 1]] }, { d: 9, token: 40, items: [['blueprint', 3], ['parts', 5]] },
  { d: 12, token: 60, items: [['skill_book', 2]] }, { d: 16, token: 80, items: [['blueprint', 5], ['adrenaline', 3]] }, { d: 20, token: 120, items: [['skill_book', 3], ['blueprint', 5]] },
];
/** 本週已領到第幾階 */
export const tierGot = (s: SaveData, week: number) => (s.weekly?.week === week ? s.weekly.tier : 0);
/** 依最深樓層領取還沒領過的獎勵；每週每階一次 */
export function claimTiers(s: SaveData, week: number, depth: number): [ItemId, number][] {
  const from = tierGot(s, week), to = TIERS.filter((t) => depth >= t.d).length;
  if (to <= from) return [];
  s.weekly = { week, tier: to };
  const sum = new Map<ItemId, number>();
  for (const t of TIERS.slice(from, to)) for (const [id, n] of [['token', t.token] as [ItemId, number], ...t.items]) sum.set(id, (sum.get(id) ?? 0) + n);
  return [...sum];
}
/** 本機與線上資料庫共用：weekly 與 rush 兩張表格式相同，只留每人每週最佳成績 */
export type Contest = 'weekly' | 'rush';
export const contestTable = (t: Contest) => `CREATE TABLE IF NOT EXISTS ${t} (
  week INTEGER NOT NULL, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  depth INTEGER NOT NULL, seconds INTEGER NOT NULL, at INTEGER NOT NULL,
  PRIMARY KEY (week, player_id)
)`;
export const contestSet = (t: Contest) => `INSERT INTO ${t} VALUES (?, ?, ?, ?, ?) ON CONFLICT (week, player_id) DO UPDATE SET depth = excluded.depth, seconds = excluded.seconds, at = excluded.at
  WHERE excluded.depth > ${t}.depth OR (excluded.depth = ${t}.depth AND excluded.seconds < ${t}.seconds)`;
/** 同成績時先達成的在前 */
export const contestAll = (t: Contest) => `SELECT p.id, coalesce(p.name, '無名倖存者') AS name, w.depth, w.seconds FROM ${t} w JOIN players p ON p.id = w.player_id WHERE w.week = ? ORDER BY w.depth DESC, w.seconds, w.at`;
export function boardOf(week: number, all: (Rank & { id: number })[], me: number): Board {
  const row = ({ name, depth, seconds }: Rank) => ({ name, depth, seconds }), i = all.findIndex((r) => r.id === me);
  return { week, rows: all.slice(0, 10).map(row), me: i < 0 ? null : { ...row(all[i]), rank: i + 1 } };
}
export interface Rank { name: string; depth: number; seconds: number }
export interface Board { week: number; rows: Rank[]; me: (Rank & { rank: number }) | null }
export const validWeekly = (x: unknown) => { const w = x as { week: number; tier: number }; return typeof w === 'object' && w !== null && Number.isInteger(w.week) && w.week >= 0 && Number.isInteger(w.tier) && w.tier >= 0 && w.tier <= TIERS.length; };

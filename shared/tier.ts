import type { ItemId } from './items.ts';
import type { SaveData, ZoneState } from './save.ts';
import { ENEMIES, isMeek, isBoss, ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 關卡難易度：出發前選擇，記在該區域的狀態裡，直到區域重生前不能更換 */
export interface Tier {
  name: string; icon: string; /** 敵人生命、傷害與經驗倍率 */ hp: number; dmg: number; xp: number;
  /** 敵人掉落機率與稀有武器機率倍率 */ drop: number; rare: number;
  /** 寶箱多抽幾次；flat 愈小，稀有物資相對愈常見；affix：武器帶詞綴的機率 */ rolls: number; flat: number; affix: number;
  /** 寶箱額外出現珍貴物資的機率 */ prize: number; text: string;
}
export const TIERS: Tier[] = [
  { name: '簡單', icon: '🟢', hp: 0.7, dmg: 0.6, xp: 0.7, drop: 0.8, rare: 0.5, rolls: -1, flat: 1.2, affix: 0.3, prize: 0, text: '敵人較弱，掉落與寶箱內容較少。' },
  { name: '普通', icon: '🟡', hp: 1, dmg: 1, xp: 1, drop: 1, rare: 1, rolls: 0, flat: 1, affix: 0.6, prize: 0, text: '標準的敵人與物資。' },
  { name: '困難', icon: '🟠', hp: 1.6, dmg: 1.35, xp: 1.4, drop: 1.3, rare: 2, rolls: 1, flat: 0.7, affix: 0.8, prize: 0.1, text: '敵人生命 +60%、傷害 +35%。寶箱多 1 份，稀有物資更常見，10% 出現珍貴物資。' },
  { name: '地獄', icon: '🔴', hp: 2.6, dmg: 1.8, xp: 2, drop: 1.7, rare: 4, rolls: 3, flat: 0.45, affix: 1, prize: 0.3, text: '敵人生命 ×2.6、傷害 +80%。寶箱多 3 份，武器必帶詞綴，30% 出現珍貴物資。' },
];
export const NORMAL = 1;
/** 珍貴物資：[物品, 權重, 最少, 最多] */
export const PRIZES: [ItemId, number, number, number][] = [['blueprint', 4, 1, 2], ['skill_book', 4, 1, 1], ['parts', 5, 4, 7], ['medkit', 4, 2, 3], ['token', 5, 15, 30], ['rift_shard', 2, 1, 1]];

/** 基地地下樓層沿用 1F 的選擇 */
export const rootOf = (z: ZoneId): ZoneId => ZONES[z].up ?? z;
/** 危險 2 以上的探索區域才有難度；避難所、村莊、松樹林與自己有難度設計的迷宮不適用 */
export const hasTier = (z: ZoneId) => z !== 'maze' && !ZONES[z].up && ZONES[z].danger >= 2;
/** 各難度需要的等級 */
export const tierLv = (z: ZoneId, t: number) => (t < 2 ? 1 : Math.max(t === 2 ? 6 : 12, (ZONES[z].lv ?? 1) + (t === 2 ? 2 : 6)));
const live = (s: SaveData, z: ZoneId): ZoneState | null => { const st = s.zones[rootOf(z)]; return st && s.time < st.resetAt ? st : null; };
/** 該區域目前的難度；舊存檔與不適用的區域都是普通 */
export const tierOf = (s: SaveData, z: ZoneId): number => (s.week === undefined && hasTier(rootOf(z)) ? s.zones[rootOf(z)]?.tier ?? NORMAL : NORMAL);
/** 危險度加成：愈危險的探索地圖，同一種敵人愈強。首領本來就強，幅度較小。選「簡單」時不加成 */
export interface Harsh { hp: number; dmg: number; speed: number; cd: number }
export const HARSH: Record<number, { foe: Harsh; boss: Harsh }> = {
  2: { foe: { hp: 1.2, dmg: 1.12, speed: 1.05, cd: 0.95 }, boss: { hp: 1, dmg: 1, speed: 1, cd: 1 } },
  3: { foe: { hp: 1.7, dmg: 1.45, speed: 1.12, cd: 0.9 }, boss: { hp: 1.1, dmg: 1.1, speed: 1.05, cd: 0.95 } },
  4: { foe: { hp: 2.1, dmg: 1.7, speed: 1.18, cd: 0.82 }, boss: { hp: 1.2, dmg: 1.15, speed: 1.1, cd: 0.88 } },
  5: { foe: { hp: 2.5, dmg: 1.9, speed: 1.25, cd: 0.75 }, boss: { hp: 1.35, dmg: 1.2, speed: 1.15, cd: 0.8 } },
};
/** 比走路快、比奔跑慢，跑得掉但走不掉 */
export const TOP_SPEED = 5.2;
/** 建議等級；沒列出的以地圖的開放等級為準 */
const ADVISE: Partial<Record<ZoneId, number>> = { quarry: 2, savanna: 5, hospital: 5, hospital_2f: 7, mine: 5, mine_b2: 8, mine_b3: 11, gas: 7, cave: 10, base: 12, base_b1: 13, base_b2: 14, island: 14, tunnel: 13 };
export const adviseLv = (z: ZoneId) => ADVISE[z] ?? ZONES[z].lv ?? 1;
/** 低於建議等級時，每差一級敵人的生命與傷害提高的比例與上限 */
export const UNDER = { each: 0.06, max: 0.6 };
export const underLv = (level: number, z: ZoneId) => (hasTier(rootOf(z)) && z !== 'realm' ? Math.min(UNDER.max, Math.max(0, adviseLv(z) - level) * UNDER.each) : 0);
/** 敵人在這張地圖的生命、傷害、移動與攻擊間隔倍率；經驗依實際生命計算。迷宮與異世界依樓層和傳送門等級另外計算 */
export function toughen(s: SaveData, z: ZoneId, t: EnemyType, id = ''): { hp: number; dmg: number; fast: number; cd: number } {
  const none = { hp: 1, dmg: 1, fast: 1, cd: 1 };
  if (s.week !== undefined || !hasTier(rootOf(z)) || z === 'realm' || isMeek(t) || id === 'plotboss' || id === 'festboss' || id === 'bloodlord') return none;
  const h = HARSH[ZONES[z].danger], under = 1 + underLv(s.player.level, z), v = ENEMIES[t].speed;
  if (!h || tierOf(s, z) < NORMAL) return { ...none, hp: under, dmg: under };
  const q = isBoss(t) ? h.boss : h.foe;
  return { hp: q.hp * under, dmg: q.dmg * under, fast: Math.max(1, Math.min(v * q.speed, TOP_SPEED) / v), cd: q.cd };
}
/** 已去過而尚未重生時，難度固定；minutes 為路程時間 */
export const tierLocked = (s: SaveData, z: ZoneId, minutes = 0): number | null => { const st = live(s, z); return st && s.time + minutes < st.resetAt ? st.tier ?? NORMAL : null; };
export const validTier = (x: unknown) => x === undefined || (Number.isInteger(x) && (x as number) >= 0 && (x as number) < TIERS.length);

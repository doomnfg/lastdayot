import { count1 } from './codex.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { canPay, pay } from './stock.ts';
import type { Cost } from './recipes.ts';
import { gainRep, usedToday, useToday, villageDay } from './village.ts';
import { hash, rng } from './worldgen.ts';
import { ZONES } from './zones.ts';
import type { EnemyType, ZoneId } from './zones.ts';

/** 護送任務：陪村民或商隊穿越地圖，路線與伏擊每次不同 */
export type EscortKind = 'family' | 'doctor' | 'caravan';
export interface EscortDef { name: string; icon: string; text: string; hp: number; speed: number; /** 馬車 */ cart?: true; token: number; rep: number; items: [ItemId, number][] }
export const ESCORTS: Record<EscortKind, EscortDef> = {
  family: { name: '返鄉的一家人', icon: '👨‍👩‍👧', text: '走得慢、不耐打，但只想平安回家', hp: 260, speed: 2, token: 30, rep: 20, items: [['canned', 4], ['bandage', 4]] },
  doctor: { name: '巡迴醫師', icon: '🧑‍⚕️', text: '趕著去看診，腳步很快', hp: 220, speed: 2.7, token: 28, rep: 16, items: [['medkit', 2], ['antidote', 1]] },
  caravan: { name: '河谷商隊', icon: '🐂', text: '整車貨物會引來更多敵人，報酬也最好', hp: 480, speed: 1.8, cart: true, token: 50, rep: 18, items: [['parts', 4], ['ammo_9mm', 30]] },
};
export const ESCORT_KINDS = Object.keys(ESCORTS) as EscortKind[];
/** 能護送的地區 */
export const ESCORT_ZONES: ZoneId[] = ['forest', 'quarry', 'savanna', 'gas', 'harbor', 'funpark'];
/** near：玩家離多近時隊伍才會前進；heal：一次包紮恢復的比例 */
export const ESCORT = { daily: 2, lv: 5, near: 13, lure: 6.5, heal: 0.25, cost: { bandage: 1 } as Cost, grow: 0.05, /** 剩餘生命達到時的加成 */ safe: 0.7, bonus: 1.5 };
export interface EscortRun { k: EscortKind; z: ZoneId; seed: number; /** 剩餘生命比例 0–1 */ hp: number }
/** 今天的兩個委託；依日期固定，地區不超過玩家等級 */
export function escortOffers(s: SaveData): { k: EscortKind; z: ZoneId; seed: number }[] {
  const day = villageDay(s), zones = ESCORT_ZONES.filter((z) => s.player.level >= (ZONES[z].lv ?? 1) && s.player.level >= ZONES[z].danger * 3 - 3);
  return Array.from({ length: ESCORT.daily }, (_, i) => { const seed = hash(`escort${day}:${i}`) >>> 1, R = rng(seed); return { k: ESCORT_KINDS[(day + i + Math.floor(R() * 2)) % ESCORT_KINDS.length], z: zones[Math.floor(R() * zones.length)], seed }; });
}
export const escortLock = (s: SaveData) => (s.player.level < ESCORT.lv ? `等級 ${ESCORT.lv} 開放` : null);
export function takeEscort(s: SaveData, i: number): string | null {
  const o = escortOffers(s)[i], lock = escortLock(s);
  if (lock) return lock;
  if (!o) return '沒有這個委託';
  if (s.escort) return '先完成手上的護送';
  if (usedToday(s, `escort:${i}`)) return '這個委託今天已經接過了';
  useToday(s, `escort:${i}`); s.escort = { ...o, hp: 1 };
  return null;
}
export const escortHp = (s: SaveData, k: EscortKind) => Math.round(ESCORTS[k].hp * (1 + s.player.level * ESCORT.grow));
/** 沿途的伏擊：at 為路程比例 */
export function ambushes(r: EscortRun, level: number): { at: number; foes: EnemyType[]; side: number }[] {
  const R = rng(r.seed ^ 0x5bd1), d = ZONES[r.z].danger, n = 3 + (ESCORTS[r.k].cart ? 1 : 0), human = R() < 0.4 && d >= 3;
  const pool: EnemyType[] = human ? ['raider', 'gunner', 'raider'] : d >= 4 ? ['runner', 'walker', 'crawler', 'bloater', 'brute'] : d >= 2 ? ['walker', 'runner', 'crawler', 'bloater'] : ['walker', 'walker', 'runner'];
  return Array.from({ length: n }, (_, i) => {
    const foes = Array.from({ length: 3 + Math.floor(d / 2) + Math.min(3, Math.floor(level / 10)) + (i === n - 1 ? 1 : 0) }, () => pool[Math.floor(R() * pool.length)]);
    return { at: (i + 0.6 + R() * 0.6) / (n + 0.6), foes, side: R() * Math.PI * 2 };
  });
}
export function bandageEscort(s: SaveData): string | null {
  if (!s.escort) return '沒有護送對象';
  if (s.escort.hp >= 1) return '對方沒有受傷';
  if (!canPay(s, ESCORT.cost) || !pay(s, ESCORT.cost)) return '需要 1 個繃帶';
  s.escort.hp = Math.min(1, s.escort.hp + ESCORT.heal);
  return null;
}
export interface EscortPrize { token: number; rep: number; xp: number; items: [ItemId, number][]; safe: boolean; rank?: string }
/** 平安抵達；清除任務並結算聲望，物品由呼叫端發放 */
export function finishEscort(s: SaveData): EscortPrize | null {
  const r = s.escort; if (!r) return null;
  const d = ESCORTS[r.k], safe = r.hp >= ESCORT.safe, m = (safe ? ESCORT.bonus : 1) * (0.8 + ZONES[r.z].danger * 0.15);
  delete s.escort; count1(s, 'escort');
  const rep = Math.round(d.rep * (safe ? 1.25 : 1)), rank = gainRep(s, rep);
  return { token: Math.round(d.token * m), rep, xp: Math.round((90 + ZONES[r.z].danger * 45) * (safe ? 1.25 : 1)), items: d.items, safe, rank };
}
export const validEscort = (x: unknown) => { const r = x as EscortRun; return typeof r === 'object' && r !== null && Object.hasOwn(ESCORTS, r.k) && ESCORT_ZONES.includes(r.z) && Number.isInteger(r.seed) && r.seed >= 0 && typeof r.hp === 'number' && r.hp > 0 && r.hp <= 1; };

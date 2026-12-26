import type { Worker } from './crew.ts';
import { moodFight } from './mood.ts';
import { PACT } from './beast.ts';

/** 守衛與同行夥伴的成長：打倒敵人得經驗，升級變強，並選擇兩項專長 */
export const CLV = { max: 10, dmg: 0.05, hp: 12, need: 25, perks: [4, 8] };
export type PerkId = 'sharp' | 'iron' | 'medic' | 'hunter' | 'quick';
export const PERKS: Record<PerkId, { name: string; icon: string; text: string }> = {
  sharp: { name: '神射手', icon: '🎯', text: '射程 +3，出手快 15%' },
  iron: { name: '鐵衛', icon: '🛡️', text: '血量 +40%，減傷 +12%' },
  medic: { name: '救護員', icon: '💊', text: '每 8 秒替附近的你與夥伴回復 4% 生命' },
  hunter: { name: '獵首者', icon: '👹', text: '對大型敵人與首領的傷害 +40%' },
  quick: { name: '不倒翁', icon: '🔁', text: '倒下後恢復的時間減半' },
};
export const PERK_IDS = Object.keys(PERKS) as PerkId[];
/** 升到某一級需要的累積經驗 */
export const crewNeed = (lv: number) => CLV.need * (lv - 1) ** 2;
export const crewLv = (w: Pick<Worker, 'xp'>) => { let lv = 1; while (lv < CLV.max && (w.xp ?? 0) >= crewNeed(lv + 1)) lv++; return lv; };
export const hasPerk = (w: Pick<Worker, 'perk'>, k: PerkId) => !!w.perk?.includes(k);
/** 還能選幾項專長 */
export const perkLeft = (w: Worker) => CLV.perks.filter((n) => crewLv(w) >= n).length - (w.perk?.length ?? 0);
export const crewMul = (w: Worker) => (1 + (crewLv(w) - 1) * CLV.dmg) * moodFight(w) * (w.pact ? 1 + PACT.dmg : 1);
/** 得到經驗；升級時回傳新等級，否則為 0 */
export function trainCrew(w: Worker, xp: number): number {
  const was = crewLv(w); w.xp = Math.min(crewNeed(CLV.max), Math.round((w.xp ?? 0) + xp));
  return crewLv(w) > was ? crewLv(w) : 0;
}
export function pickPerk(w: Worker, k: string): string | null {
  if (!Object.hasOwn(PERKS, k)) return '沒有這項專長';
  if (perkLeft(w) <= 0) return '等級還不夠';
  if (hasPerk(w, k as PerkId)) return '已經學會了';
  (w.perk ??= []).push(k as PerkId); return null;
}
export const validCrewLv = (w: Record<string, unknown>) => (w.xp === undefined || (Number.isInteger(w.xp) && (w.xp as number) >= 0 && (w.xp as number) <= crewNeed(CLV.max))) && (w.out === undefined || w.out === true)
  && (w.perk === undefined || (Array.isArray(w.perk) && w.perk.length <= CLV.perks.length && new Set(w.perk).size === w.perk.length && w.perk.every((k) => typeof k === 'string' && Object.hasOwn(PERKS, k))));

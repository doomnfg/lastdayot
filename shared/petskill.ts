import type { Pet } from './events.ts';
import type { SaveData } from './save.ts';
import { pay } from './stock.ts';

/** 寵物技能：升級得到技能點，自己決定要學什麼 */
export type PetSkill = 'pounce' | 'fetch' | 'saddle' | 'shield' | 'tough' | 'fierce';
export const PX = { stun: 1.4, pounce: 0.3, saddle: 6, shield: 0.12, tough: 0.4, fierce: 0.35, reach: 9 };
const pct = (n: number) => `${Math.round(n * 100)}%`;
export const PET_SKILLS: Record<PetSkill, { icon: string; name: string; text: string }> = {
  pounce: { icon: '🐾', name: '撲倒', text: `攻擊有 ${pct(PX.pounce)} 機率讓敵人倒地 ${PX.stun} 秒，首領減半` },
  fetch: { icon: '🌿', name: '撿東西', text: '沒有敵人時，自己去撿附近的樹枝、碎石與植物，放進馱袋' },
  saddle: { icon: '🎒', name: '加大馱袋', text: `馱袋增加 ${PX.saddle} 格` },
  shield: { icon: '🛡️', name: '護主', text: `跟在身邊時，你受到的傷害 −${pct(PX.shield)}` },
  tough: { icon: '❤️', name: '強健', text: `寵物生命 +${pct(PX.tough)}` },
  fierce: { icon: '🦷', name: '兇猛', text: `寵物攻擊 +${pct(PX.fierce)}` },
};
export const PET_SKILL_IDS = Object.keys(PET_SKILLS) as PetSkill[];
export const isPetSkill = (x: unknown): x is PetSkill => typeof x === 'string' && Object.hasOwn(PET_SKILLS, x);
/** 等級 2、5、8 各得一點 */
export const petPoints = (level: number) => Math.min(3, Math.floor((level + 1) / 3));
export const nextPoint = (level: number) => [2, 5, 8].find((n) => n > level);
export const petKnows = (p: Pick<Pet, 'sk'> | undefined, k: PetSkill) => !!p?.sk?.includes(k);
export const petFree = (p: Pet) => petPoints(p.level) - (p.sk?.length ?? 0);
export function learnPet(p: Pet, k: PetSkill): string | null {
  if (petKnows(p, k)) return '已經學會了';
  if (petFree(p) < 1) return '沒有技能點';
  p.sk = [...(p.sk ?? []), k];
  if (k === 'saddle') p.pack.push(...Array(PX.saddle).fill(null));
  return null;
}
export const RESET_COST = 20;
export function resetPet(s: SaveData, p: Pet): string | null {
  if (!p.sk?.length) return '還沒學任何技能';
  const cut = petKnows(p, 'saddle') ? PX.saddle : 0, items = p.pack.filter(Boolean);
  if (items.length > p.pack.length - cut) return '馱袋的東西太多，先拿出來';
  if (!pay(s, { token: RESET_COST })) return '金幣不足';
  if (cut) { const n = p.pack.length - cut; p.pack.splice(0, p.pack.length, ...items, ...Array(n - items.length).fill(null)); }
  delete p.sk;
  return null;
}
export const validPetSkills = (p: Pet) => p.sk === undefined || (Array.isArray(p.sk) && p.sk.length > 0 && p.sk.length <= petPoints(p.level) && new Set(p.sk).size === p.sk.length && p.sk.every(isPetSkill));

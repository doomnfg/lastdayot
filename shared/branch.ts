import { count, removeItem } from './inventory.ts';
import type { JobId, PowerId } from './job.ts';
import type { SaveData } from './save.ts';

/** 職業進階：等級 15 起二選一，附一項被動並解鎖第三個技能（V） */
export type BranchId = 'berserker' | 'guardian' | 'sniper' | 'shade' | 'surgeon' | 'toxin' | 'bomber' | 'mech';
export interface BranchDef { job: JobId; name: string; icon: string; desc: string; /** 被動加成的種類與數值 */ stat: string; unit: number; passive: string; power: PowerId }
export const BRANCHES: Record<BranchId, BranchDef> = {
  berserker: { job: 'warrior', name: '狂戰士', icon: '🌀', desc: '衝進屍群中央旋轉揮砍。', stat: 'melee', unit: 0.12, passive: '近戰傷害 +12%', power: 'whirl' },
  guardian: { job: 'warrior', name: '守護者', icon: '🛡️', desc: '硬扛攻擊，讓敵人自食其果。', stat: 'guard', unit: 0.08, passive: '受到的傷害 −8%', power: 'bastion' },
  sniper: { job: 'hunter', name: '狙擊手', icon: '🎯', desc: '一發貫穿整排敵人。', stat: 'ranged', unit: 0.12, passive: '弓與槍械傷害 +12%', power: 'snipe' },
  shade: { job: 'hunter', name: '影獵者', icon: '🌑', desc: '消失在敵人眼前，再從背後出手。', stat: 'stealth', unit: 0.15, passive: '潛行時被發現的距離 −15%', power: 'vanish' },
  surgeon: { job: 'medic', name: '戰地醫師', icon: '🚑', desc: '把瀕死的自己拉回來。', stat: 'heal', unit: 0.3, passive: '醫療品效果 +30%', power: 'rescue' },
  toxin: { job: 'medic', name: '毒理學家', icon: '☣️', desc: '用毒霧封住通道。', stat: 'regen', unit: 0.8, passive: '自然恢復速度 +80%', power: 'gas' },
  bomber: { job: 'engineer', name: '爆破專家', icon: '💣', desc: '呼叫砲擊轟平一塊區域。', stat: 'ranged', unit: 0.1, passive: '弓與槍械傷害 +10%', power: 'barrage' },
  mech: { job: 'engineer', name: '機甲師', icon: '🛰️', desc: '戰鬥無人機隨身護衛。', stat: 'hands', unit: 0.2, passive: '製作時間 −20%', power: 'drone' },
};
export const BRANCH_LV = 15;
export const BRANCH_COST = 80;
export const isBranch = (x: unknown): x is BranchId => typeof x === 'string' && Object.hasOwn(BRANCHES, x);
export const branchesOf = (j: JobId) => (Object.keys(BRANCHES) as BranchId[]).filter((id) => BRANCHES[id].job === j);
export const branchBonus = (s: SaveData, stat: string) => { const b = s.branch && BRANCHES[s.branch]; return b?.stat === stat ? b.unit : 0; };
export const branchCost = (s: SaveData) => (s.branch ? BRANCH_COST : 0);
/** 第一次免費；之後改選要付代幣。轉職會清除分支 */
export function chooseBranch(s: SaveData, id: BranchId): string | null {
  if (s.player.level < BRANCH_LV) return `等級 ${BRANCH_LV} 才能進階`;
  if (BRANCHES[id].job !== s.job) return '與目前的職業不符';
  if (s.branch === id) return '已經是這個分支';
  const cost = branchCost(s);
  if (count(s.inv, 'token') < cost) return `改選分支需要 ${cost} 代幣`;
  if (cost) removeItem(s.inv, 'token', cost);
  s.branch = id;
  return null;
}

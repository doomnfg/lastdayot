import { count, removeItem } from './inventory.ts';
import { JOBS4 } from './job.ts';
import { clearTree, TREE, treeBonus } from './jobtree.ts';
import type { JobId, PowerId } from './job.ts';
import { lordsOf } from './shadow.ts';
import type { SaveData } from './save.ts';

/** 職業進階：等級 15 起擇一（戰士與獵人有三種），附一項被動並解鎖第三個技能（V） */
export type BranchId = 'monk' | 'assassin' | 'berserker' | 'guardian' | 'sniper' | 'shade' | 'surgeon' | 'toxin' | 'bomber' | 'mech' | 'elementalist' | 'chrono' | 'monarch' | 'swordlord' | 'overking' | 'dragonking';
export interface BranchDef { job: JobId; name: string; icon: string; desc: string; /** 被動加成的種類與數值 */ stat: string; unit: number; passive: string; /** 專屬特性 */ trait?: string; power: PowerId; /** 進階需要的等級，省略為 BRANCH_LV */ lv?: number }
/** 狂戰士：生命剩 low 以下時加成最高；武鬥家：徒手每級加的傷害與出拳加速；狙擊手：far 公尺外的加成；暗殺者：擊倒後隱身的秒數與間隔 */
export const TRAIT = { rage: 0.5, low: 0.3, fist: 1.6, haste: 0.2, far: 8, long: 0.3, fade: 2.5, wait: 8 };
/** 狂戰士的怒火：生命愈低愈強，hp 為目前生命比例 */
export const rageOf = (s: SaveData, hp: number) => (s.branch === 'berserker' ? TRAIT.rage * Math.min(1, Math.max(0, (1 - hp) / (1 - TRAIT.low))) : 0);
export const BRANCHES: Record<BranchId, BranchDef> = {
  berserker: { job: 'warrior', name: '狂戰士', icon: '🌀', desc: '衝進屍群中央旋轉揮砍。', stat: 'melee', unit: 0.12, passive: '近戰傷害 +12%', trait: '怒火：生命愈低近戰愈痛，剩三成時再 +50%', power: 'whirl' },
  monk: { job: 'warrior', name: '武鬥家', icon: '👊', desc: '不需要武器，拳頭就是最好的武器。', stat: 'guard', unit: 0.05, passive: '受到的傷害 −5%', trait: '拳意：徒手傷害隨等級提高，出拳快 20%', power: 'flurry' },
  guardian: { job: 'warrior', name: '守護者', icon: '🛡️', desc: '硬扛攻擊，讓敵人自食其果。', stat: 'guard', unit: 0.08, passive: '受到的傷害 −8%', power: 'bastion' },
  sniper: { job: 'hunter', name: '狙擊手', icon: '🎯', desc: '一發貫穿整排敵人。', stat: 'ranged', unit: 0.12, passive: '弓與槍械傷害 +12%', trait: '遠距：射中 8 公尺外的敵人傷害 +30%', power: 'snipe' },
  assassin: { job: 'hunter', name: '暗殺者', icon: '🥷', desc: '一閃到背後，一刀了結。', stat: 'assassin', unit: 0.5, passive: '背刺傷害 +50%', trait: '夜行：打倒敵人後隱身 2.5 秒，每 8 秒一次', power: 'shadow' },
  shade: { job: 'hunter', name: '影獵者', icon: '🌑', desc: '消失在敵人眼前，再從背後出手。', stat: 'stealth', unit: 0.15, passive: '潛行時被發現的距離 −15%', power: 'vanish' },
  surgeon: { job: 'medic', name: '戰地醫師', icon: '🚑', desc: '把瀕死的自己拉回來。', stat: 'heal', unit: 0.3, passive: '醫療品效果 +30%', power: 'rescue' },
  toxin: { job: 'medic', name: '毒理學家', icon: '☣️', desc: '用毒霧封住通道。', stat: 'regen', unit: 0.8, passive: '自然恢復速度 +80%', power: 'gas' },
  bomber: { job: 'engineer', name: '爆破專家', icon: '💣', desc: '呼叫砲擊轟平一塊區域。', stat: 'ranged', unit: 0.1, passive: '弓與槍械傷害 +10%', power: 'barrage' },
  mech: { job: 'engineer', name: '機甲師', icon: '🛰️', desc: '戰鬥無人機隨身護衛。', stat: 'hands', unit: 0.2, passive: '製作時間 −20%', power: 'drone' },
  elementalist: { job: 'mage', name: '元素使', icon: '☄️', desc: '把天上的星星叫下來，砸在敵人頭上。', stat: 'art', unit: 0.12, passive: '職業技能傷害 +12%', trait: '元素共鳴：打中敵人的弱點屬性時，傷害再 +20%', power: 'meteor' },
  chrono: { job: 'mage', name: '時空法師', icon: '⏳', desc: '讓敵人停在原地，自己走到最好的位置。', stat: 'swift', unit: 0.08, passive: '移動速度 +8%', trait: '時間加速：職業技能冷卻 −10%，施放後 2 秒內移動速度 +50%', power: 'stasis' },
  monarch: { job: 'necro', name: '暗影君王', icon: '👑', desc: '倒下的敵人，都將成為我的士兵。', stat: 'summon', unit: 0.2, passive: '召喚物傷害 +20%', trait: '影子抽取：打倒的敵人有 35% 機率加入影子軍團（大型 60%），最多 10 名。首領打倒就必定收服成影子將軍，以前打倒過的也算，最多挑 3 名出戰', power: 'arise', lv: 30 },
  swordlord: { job: 'immortal', name: '萬劍天君', icon: '⚜️', desc: '天下的劍，都聽我號令。', stat: 'art', unit: 0.2, passive: '職業技能傷害 +20%', trait: '劍意：每打倒一個敵人，身邊就多一把飛劍追擊下一個。傳承：每打倒過一種首領，職業技能傷害再 +1%', power: 'myriad', lv: 30 },
  overking: { job: 'warlord', name: '霸王', icon: '🐎', desc: '旗幟所指，千軍萬馬踏平一切。', stat: 'art', unit: 0.2, passive: '職業技能傷害 +20%', trait: '軍魂：兵魂多 2 名，在場時受到的傷害 −20%。傳承：每打倒過一種首領，職業技能傷害再 +1%', power: 'legion', lv: 30 },
  dragonking: { job: 'dragoon', name: '龍皇', icon: '🐲', desc: '褪去凡軀，化身為龍。', stat: 'art', unit: 0.2, passive: '職業技能傷害 +20%', trait: '冰火同爐：龍息打中被冰封或減速的敵人，傷害 ×1.5。傳承：每打倒過一種首領，職業技能傷害再 +1%', power: 'ascend', lv: 30 },
};
/** 神秘職業進階的特性：霸王多召喚的兵魂與減傷、龍皇的冰火倍率、傳承每種首領的加成、天君身邊最多幾把飛劍 */
export const RISE = { souls: 2, ward: 0.2, melt: 1.5, heir: 0.01, blades: 14 };
export const isHeir = (s: SaveData) => s.branch === 'swordlord' || s.branch === 'overking' || s.branch === 'dragonking';
/** 進階後的職業技能傷害加成；召喚類看暗影君王，其餘看三種傳承職業 */
export const artOf = (s: SaveData, power: PowerId) => (power === 'arise' || power === 'bones' ? branchBonus(s, 'summon') : s.job === 'mage' ? ([...JOBS4.mage.powers, 'meteor', 'stasis'].includes(power) ? treeBonus(s, 'mage') + branchBonus(s, 'art') : 0) : isHeir(s) && ([...JOBS4[s.job!].powers, BRANCHES[s.branch!].power] as PowerId[]).includes(power) ? branchBonus(s, 'art') + RISE.heir * lordsOf(s).length : 0);
export const BRANCH_LV = 15;
export const BRANCH_COST = 80;
export const branchLv = (id: BranchId) => BRANCHES[id].lv ?? BRANCH_LV;
export const isBranch = (x: unknown): x is BranchId => typeof x === 'string' && Object.hasOwn(BRANCHES, x);
export const branchesOf = (j: JobId) => (Object.keys(BRANCHES) as BranchId[]).filter((id) => BRANCHES[id].job === j);
export const branchBonus = (s: SaveData, stat: string) => { const b = s.branch && BRANCHES[s.branch]; return b?.stat === stat ? b.unit * (1 + TREE.branch * (s.jtree?.b ?? 0)) : 0; };
export const branchCost = (s: SaveData) => (s.branch ? BRANCH_COST : 0);
/** 第一次免費；之後改選要付代幣。轉職會清除分支 */
export function chooseBranch(s: SaveData, id: BranchId): string | null {
  if (BRANCHES[id].job !== s.job) return '與目前的職業不符';
  if (s.player.level < branchLv(id)) return `等級 ${branchLv(id)} 才能進階`;
  if (s.branch === id) return '已經是這個分支';
  const cost = branchCost(s);
  if (count(s.inv, 'token') < cost) return `改選分支需要 ${cost} 代幣`;
  if (cost) removeItem(s.inv, 'token', cost);
  if (s.branch) clearTree(s);
  s.branch = id;
  if (id === 'monarch' && !s.shades?.length) s.shades = ['skeleton', 'skeleton', 'ghoul'];
  return null;
}

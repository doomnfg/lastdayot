import { BRANCHES } from './branch.ts';
import { taught } from './elders.ts';
import { count, removeItem } from './inventory.ts';
import { JOBS4, POWERS, XTRA } from './job.ts';
import type { JobId, PowerId } from './job.ts';
import { rankOf, STEPS } from './mastery.ts';
import type { Mastery } from './mastery.ts';
import type { SaveData } from './save.ts';

/** 職業技能樹裡不屬於單一技能的節點：職業本領、進階本領與奧義 */
export interface JobTree { r?: number; b?: number; k?: 1 }
export type NodeKind = 'p' | 'c' | 'x' | 'f' | 'r' | 'b' | 'k';
/** 威力與冷卻的上限、變招需要該技能先投入的點數、本領上限、奧義需要全樹投入的點數、重置代幣 */
export const TREE = { cap: 5, twist: 3, root: 3, key: 8, cost: 20, branch: 0.25 };
const pct = (n: number) => `${Math.round(n * 100)}%`;

/** 變招：改變技能的打法 */
export type TwistKind = 'quake' | 'fire' | 'heal' | 'shield' | 'haste' | 'stamina' | 'rush' | 'pull' | 'thunder' | 'frost';
export const TV = { quakeR: 3.6, quakeSec: 0.4, fireR: 3, fireSec: 4, fireTick: 0.5, heal: 0.08, shield: 0.25, shieldSec: 4, haste: 0.3, hasteSec: 5, stamina: 40, rush: 3, pullR: 7, pullSec: 0.45, bolts: 3, boltR: 9, boltHit: 1.8, boltGap: 0.35, frostR: 3.6, frostSec: 5, frostTick: 0.5, frostSlow: 2 };
export const twistDmg = { quake: (lv: number) => 30 + lv * 4, fire: (lv: number) => 6 + Math.round(lv * 1.2), pull: (lv: number) => 18 + lv * 2, thunder: (lv: number) => 26 + lv * 3, frost: (lv: number) => 4 + Math.round(lv * 0.8) };
const TEXT: Record<TwistKind, (lv: number) => string> = {
  quake: (lv) => `施放後震波擴散，對 ${TV.quakeR} 公尺內造成 ${twistDmg.quake(lv)} 傷害並擊退`,
  fire: (lv) => `目標處留下 ${TV.fireSec} 秒的火海，每 ${TV.fireTick} 秒 ${twistDmg.fire(lv)} 傷害`,
  heal: () => `施放時恢復 ${pct(TV.heal)} 生命上限`,
  shield: () => `施放後 ${TV.shieldSec} 秒內受到的傷害 −${pct(TV.shield)}`,
  haste: () => `施放後 ${TV.hasteSec} 秒內移動速度 +${pct(TV.haste)}`,
  stamina: () => `施放時恢復 ${TV.stamina} 體力`,
  rush: () => `施放時其他職業技能的冷卻縮短 ${TV.rush} 秒`,
  pull: (lv) => `把 ${TV.pullR} 公尺內的敵人拉到面前，造成 ${twistDmg.pull(lv)} 傷害；首領不會被拉動`,
  thunder: (lv) => `降下 ${TV.bolts} 道落雷追擊附近的敵人，每道 ${twistDmg.thunder(lv)} 傷害並短暫麻痺`,
  frost: (lv) => `目標處留下 ${TV.frostSec} 秒的寒霜圈，每 ${TV.frostTick} 秒 ${twistDmg.frost(lv)} 傷害並減速`,
};
export const TWISTS: Record<PowerId, [name: string, kind: TwistKind]> = {
  dash: ['衝擊餘波', 'quake'], roar: ['戰意沸騰', 'heal'], trap: ['連環布置', 'rush'], volley: ['火箭雨', 'fire'], aid: ['護身繃帶', 'shield'], field: ['輕裝上陣', 'haste'], turret: ['掩體陣地', 'shield'], pulse: ['超載充能', 'rush'],
  whirl: ['越戰越勇', 'stamina'], bastion: ['盾牆震波', 'quake'], snipe: ['射後走位', 'haste'], vanish: ['屏息凝神', 'stamina'], rescue: ['提前搶救', 'heal'], gas: ['可燃毒霧', 'fire'], barrage: ['燃燒彈頭', 'fire'], drone: ['協同推進', 'haste'],
  swords: ['劍氣外放', 'quake'], array: ['護體劍陣', 'shield'], crush: ['回馬橫掃', 'quake'], souls: ['軍魂護主', 'heal'], bones: ['鬼火燎原', 'fire'], siphon: ['血肉之甲', 'shield'], breath: ['餘燼不滅', 'fire'], freeze: ['碎冰爆裂', 'quake'],
  orbs: ['雷霆召喚', 'thunder'], nova: ['寒霜餘韻', 'frost'], meteor: ['隕星引力', 'pull'], stasis: ['時光回溯', 'heal'],
  flurry: ['氣息綿長', 'stamina'], shadow: ['影遁', 'shield'], arise: ['君王疾行', 'haste'], myriad: ['萬劍護身', 'shield'], legion: ['鐵蹄震地', 'quake'], ascend: ['龍血復甦', 'heal'],
};
/** 神秘職業前輩教的第二種變招 */
export const TWISTS2: Partial<Record<PowerId, [name: string, kind: TwistKind]>> = {
  swords: ['引劍聚敵', 'pull'], array: ['天雷劍陣', 'thunder'], myriad: ['寒霜劍雨', 'frost'], crush: ['戰吼牽引', 'pull'], souls: ['雷鼓助陣', 'thunder'], legion: ['鐵騎踏火', 'fire'],
  bones: ['亡者之握', 'pull'], siphon: ['寒魂領域', 'frost'], arise: ['冥雷降臨', 'thunder'], breath: ['冰火交融', 'frost'], freeze: ['龍吟雷動', 'thunder'], ascend: ['龍捲吸引', 'pull'],
};
export const twistText = (id: PowerId, lv: number, second = false) => TEXT[(second && TWISTS2[id] || TWISTS[id])[1]](lv);
/** 目前採用的變招 */
export const twistOf = (s: Pick<SaveData, 'mastery'>, id: PowerId) => (s.mastery?.[id]?.f === 2 && TWISTS2[id]) || TWISTS[id];
/** 在兩種變招之間切換，不花點數 */
export function swapTwist(s: SaveData, id: PowerId, no: 1 | 2): string | null {
  const m = s.mastery?.[id];
  if (!m?.f) return '先投入 1 點學會變招';
  if (no === 2 && !(TWISTS2[id] && taught(s, id))) return '還沒有向前輩學會';
  m.f = no; return null;
}

/** 職業本領：每級的加成種類與數值 */
export const ROOTS: Record<JobId, { name: string; stat: string; unit: number; text: string }> = {
  warrior: { name: '百戰之軀', stat: 'melee', unit: 0.04, text: '近戰傷害' }, hunter: { name: '獵人直覺', stat: 'ranged', unit: 0.04, text: '弓與槍械傷害' },
  medic: { name: '醫者本分', stat: 'heal', unit: 0.08, text: '醫療品效果' }, engineer: { name: '巧匠之手', stat: 'hands', unit: 0.05, text: '製作速度' },
  mage: { name: '魔力共鳴', stat: 'mage', unit: 0.04, text: '法杖與職業技能傷害' },
  immortal: { name: '御風而行', stat: 'swift', unit: 0.03, text: '移動速度' }, warlord: { name: '武神之力', stat: 'melee', unit: 0.05, text: '近戰傷害' },
  necro: { name: '死氣循環', stat: 'regen', unit: 0.3, text: '自然恢復速度' }, dragoon: { name: '龍鱗', stat: 'guard', unit: 0.02, text: '減傷' },
};
export const KV = { cool: 1, prey: 0.3, cast: 0.06, spare: 0.25, ward: 0.2, wardSec: 4, war: 0.3, warSec: 5, reap: 0.03, blood: 0.25, bloodAt: 0.7, surge: 0.6 };
/** 奧義：每個職業一個，改變整套打法 */
export const KEYS: Record<JobId, { name: string; icon: string; text: string }> = {
  warrior: { name: '越戰越狂', icon: '🔥', text: `每打倒一個敵人，所有職業技能冷卻縮短 ${KV.cool} 秒` },
  hunter: { name: '獵物標記', icon: '🎯', text: `對變慢或暈眩的敵人傷害 +${pct(KV.prey)}` },
  medic: { name: '妙手回春', icon: '💞', text: `每次施放職業技能，恢復 ${pct(KV.cast)} 生命上限` },
  engineer: { name: '備用零件', icon: '⚙️', text: `施放職業技能時 ${pct(KV.spare)} 機率不進入冷卻` },
  mage: { name: '元素過載', icon: '🌈', text: `連續用出火、冰、雷三種飛彈後，下一次職業技能傷害 +${pct(KV.surge)}` },
  immortal: { name: '護體劍氣', icon: '🌌', text: `施放職業技能後 ${KV.wardSec} 秒內受到的傷害 −${pct(KV.ward)}` },
  warlord: { name: '戰神降臨', icon: '⚡', text: `施放職業技能後 ${KV.warSec} 秒內近戰傷害 +${pct(KV.war)}` },
  necro: { name: '死亡盛宴', icon: '🍷', text: `每打倒一個敵人，恢復 ${pct(KV.reap)} 生命上限` },
  dragoon: { name: '龍血沸騰', icon: '🐲', text: `生命高於 ${pct(KV.bloodAt)} 時，職業技能傷害 +${pct(KV.blood)}` },
};
type Who = Pick<SaveData, 'job' | 'branch' | 'mastery' | 'jtree' | 'elder'>;
export const powersOf = (s: Pick<SaveData, 'job' | 'branch'>): PowerId[] => (s.job ? [...JOBS4[s.job].powers, ...(s.branch ? [BRANCHES[s.branch].power] : [])] : []);
const usedOf = (m?: Mastery) => (m ? m.p + m.c + (m.x ?? 0) + (m.f ? 1 : 0) : 0);
/** 目前職業所有技能的熟練度等級加總，就是整棵樹可用的點數 */
export const treePool = (s: Who) => powersOf(s).reduce((a, id) => a + (s.mastery?.[id] ? rankOf(s.mastery[id]!) : 0), 0);
export const POOL_MAX = (s: Who) => powersOf(s).length * STEPS.length;
export const treeUsed = (s: Who) => powersOf(s).reduce((a, id) => a + usedOf(s.mastery?.[id]), 0) + (s.jtree?.r ?? 0) + (s.jtree?.b ?? 0) + (s.jtree?.k ?? 0);
export const treeLeft = (s: Who) => treePool(s) - treeUsed(s);
export const hasTwist = (s: SaveData, id: PowerId) => !!s.mastery?.[id]?.f && powersOf(s).includes(id);
export const hasKey = (s: SaveData, job: JobId) => s.job === job && !!s.jtree?.k;
/** 職業本領的加成 */
export const treeBonus = (s: SaveData, stat: string) => { const r = s.job && ROOTS[s.job]; return r && r.stat === stat ? r.unit * (s.jtree?.r ?? 0) : 0; };
export const nodeRank = (s: SaveData, k: NodeKind, id?: PowerId) => (k === 'f' ? (s.mastery?.[id!]?.f ? 1 : 0) : k === 'r' || k === 'b' || k === 'k' ? s.jtree?.[k] ?? 0 : s.mastery?.[id!]?.[k] ?? 0);
export const nodeMax = (k: NodeKind, id?: PowerId) => (k === 'x' ? XTRA[id!].max : k === 'f' || k === 'k' ? 1 : k === 'r' || k === 'b' ? TREE.root : TREE.cap);
/** 還不能點的原因（不含點數不足） */
export function nodeLock(s: SaveData, k: NodeKind, id?: PowerId): string | null {
  if (!s.job) return '先選擇職業';
  if (k === 'b') return s.branch ? null : '進階後開放';
  if (k === 'k') return treeUsed(s) < TREE.key ? `職業樹投入 ${TREE.key} 點開放（目前 ${treeUsed(s)}）` : null;
  if (k === 'r') return null;
  if (!id || !powersOf(s).includes(id)) return '不是目前職業的技能';
  if (k !== 'f') return null;
  const m = s.mastery?.[id], n = m ? usedOf(m) - (m.f ? 1 : 0) : 0;
  return n < TREE.twist ? `${POWERS[id].name}投入 ${TREE.twist} 點開放（目前 ${n}）` : null;
}
export function growNode(s: SaveData, k: NodeKind, id?: PowerId): string | null {
  const why = nodeLock(s, k, id);
  if (why) return why;
  if (nodeRank(s, k, id) >= nodeMax(k, id)) return '已達上限';
  if (treeLeft(s) < 1) return '職業點數不足，多施放職業技能提升熟練度';
  if (k === 'r' || k === 'b') (s.jtree ??= {})[k] = (s.jtree![k] ?? 0) + 1;
  else if (k === 'k') (s.jtree ??= {}).k = 1;
  else { const m = ((s.mastery ??= {})[id!] ??= { n: 0, p: 0, c: 0 }); if (k === 'f') m.f = 1; else m[k] = (m[k] ?? 0) + 1; }
  return null;
}
/** 清空分配、保留熟練度；轉職與改選進階時呼叫 */
export function clearTree(s: Pick<SaveData, 'mastery' | 'jtree'>) {
  delete s.jtree;
  for (const m of Object.values(s.mastery ?? {})) if (m) { m.p = m.c = 0; delete m.x; delete m.f; }
}
export function resetTree(s: SaveData): string | null {
  if (!treeUsed(s)) return '還沒有分配過職業點數';
  if (count(s.inv, 'token') < TREE.cost) return `重置需要 ${TREE.cost} 代幣`;
  removeItem(s.inv, 'token', TREE.cost); clearTree(s);
  return null;
}
/** 舊存檔：清掉其他職業技能上的強化，熟練度保留 */
export function tidyTree(s: Pick<SaveData, 'job' | 'branch' | 'mastery'>) {
  const mine = powersOf(s);
  for (const [id, m] of Object.entries(s.mastery ?? {})) if (m && !mine.includes(id as PowerId)) { m.p = m.c = 0; delete m.x; delete m.f; }
}
export function validTree(s: Who): boolean {
  const t = s.jtree, int = (n: unknown, hi: number) => n === undefined || (Number.isInteger(n) && (n as number) >= 1 && (n as number) <= hi);
  if (t !== undefined && (typeof t !== 'object' || t === null || !s.job || !int(t.r, TREE.root) || !int(t.b, TREE.root) || !int(t.k, 1) || (!!t.b && !s.branch))) return false;
  const mine = powersOf(s);
  for (const [id, m] of Object.entries(s.mastery ?? {})) if (!mine.includes(id as PowerId) && usedOf(m) > rankOf(m!)) return false;
  if (Object.entries(s.mastery ?? {}).some(([id, m]) => m?.f === 2 && !(TWISTS2[id as PowerId] && taught(s, id as PowerId)))) return false;
  return treeUsed(s) <= treePool(s) && (!t?.k || treeUsed(s) - 1 >= TREE.key) && mine.every((id) => !s.mastery?.[id]?.f || usedOf(s.mastery[id]) - 1 >= TREE.twist);
}

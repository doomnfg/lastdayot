import { rank, SKILL_IDS, SKILLS } from './skills.ts';
import type { SkillDef, SkillId } from './skills.ts';
import type { SaveData } from './save.ts';

/** 終極技能：四個分支的末端各二選一；達到點數後花技能點學，之後可以免費改選 */
export type UltGroup = SkillDef['group'];
export type Ults = Partial<Record<UltGroup, 0 | 1>>;
export const ULT = { need: 12, cost: 3 };
/** 第二組終極技能：後期再選一個 */
export const ULT2 = { need: 25, cost: 4 };
/** 終極技能的數值，說明與實際效果共用 */
export const UV = { quake: 5, quakeDmg: 0.6, quakeR: 3.2, burst: 6, burstDmg: 0.6, burstR: 2.8, fell: 0.18, luck: 0.25, coin: 0.1, iron: 20, rest: 6, heal: 0.02, twin: 0.12, ration: 8, guard: 0.25,
  streak: 0.04, streakMax: 6, streakSec: 8, big: 0.12, limb: 2, gift: 0.08, full: 0.25, fullN: [2, 5], undying: 0.3, undyingCd: 240, light: 0.35, evade: 0.04, fine: 0.3, powder: 0.5 };
const pct = (n: number) => `${Math.round(n * 100)}%`;
export interface UltDef { name: string; icon: string; text: string }
export const ULTS: Record<UltGroup, [UltDef, UltDef]> = {
  戰鬥: [{ name: '破軍', icon: '💥', text: `每第 ${UV.quake} 次近戰命中，震波對周圍 ${UV.quakeR} 公尺造成該擊 ${pct(UV.quakeDmg)} 傷害並擊退` }, { name: '穿雲', icon: '🌠', text: `每第 ${UV.burst} 次射擊命中會爆炸，對 ${UV.burstR} 公尺內造成該擊 ${pct(UV.burstDmg)} 傷害` }],
  採集: [{ name: '一擊到底', icon: '🪓', text: `採集時 ${pct(UV.fell)} 機率一次採完整個資源點，材料全拿` }, { name: '尋寶直覺', icon: '🧭', text: `開新箱子時多一份物資的機率 +${pct(UV.luck)}，擊倒感染者多得金幣的機率 +${pct(UV.coin)}` }],
  生存: [{ name: '鐵骨', icon: '🛡️', text: `每 ${UV.iron} 秒完全擋下一次傷害` }, { name: '生生不息', icon: '🌱', text: `${UV.rest} 秒沒有受傷後，每秒恢復 ${pct(UV.heal)} 生命上限` }],
  製作: [{ name: '大師之手', icon: '✨', text: `手作與工作台製作時，${pct(UV.twin)} 機率多做出一份` }, { name: '戰地補給', icon: '🎒', text: `使用醫療品後 ${UV.ration} 秒內受到的傷害 −${pct(UV.guard)}` }],
};
export const ULTS2: Record<UltGroup, [UltDef, UltDef]> = {
  戰鬥: [{ name: '斬將', icon: '🩸', text: `每擊倒一個敵人，${UV.streakSec} 秒內傷害 +${pct(UV.streak)}，最多疊 ${UV.streakMax} 層` }, { name: '破勢', icon: '🔨', text: `對大型敵人與首領傷害 +${pct(UV.big)}，累積的部位傷勢加倍，更快打壞角、翅膀與武器` }],
  採集: [{ name: '大地饋贈', icon: '🌏', text: `採完一個資源點時，${pct(UV.gift)} 機率多得金屬錠或零件` }, { name: '滿載而歸', icon: '🧺', text: `開新箱子時 ${pct(UV.full)} 機率多得 ${UV.fullN[0]}–${UV.fullN[1]} 枚金幣` }],
  生存: [{ name: '不死身', icon: '💫', text: `受到致命傷害時不會倒下，並恢復到 ${pct(UV.undying)} 生命，每 ${UV.undyingCd} 秒一次` }, { name: '疾風身法', icon: '🌪️', text: `翻滾消耗的體力 −${pct(UV.light)}，驚險閃避時恢復 ${pct(UV.evade)} 生命上限` }],
  製作: [{ name: '精工', icon: '⚒️', text: `做出的武器與防具有 ${pct(UV.fine)} 機率自帶強化 +1` }, { name: '火藥行家', icon: '🧨', text: `製作子彈、箭矢與炸彈時，數量 +${pct(UV.powder)}` }],
};
/** 選項編號：0、1 為第一組，2、3 為第二組 */
export type UltNo = 0 | 1 | 2 | 3;
export const ultDef = (k: UltGroup, n: UltNo): UltDef => (n < 2 ? ULTS : ULTS2)[k][n % 2];
export const ultRule = (n: UltNo) => (n < 2 ? ULT : ULT2);
type UltSave = Pick<SaveData, 'ults' | 'ults2'>;
/** 這一組目前選的編號 */
export const ultNow = (s: UltSave, k: UltGroup, second = false): UltNo | undefined => { const i = (second ? s.ults2 : s.ults)?.[k]; return i === undefined ? undefined : (i + (second ? 2 : 0)) as UltNo; };
export const GROUPS = Object.keys(ULTS) as UltGroup[];
/** 某個分支已投入的點數 */
export const spentIn = (s: SaveData, k: UltGroup) => SKILL_IDS.reduce((a, i) => a + (SKILLS[i].group === k ? rank(s, i) : 0), 0);
export const hasUlt = (s: UltSave, k: UltGroup, n: UltNo) => ultNow(s, k, n > 1) === n;
/** 不能選的原因；已學過同分支的另一個時可以免費改選 */
export function ultLock(s: SaveData, k: UltGroup, points: number, no: UltNo = 0): string | null {
  if (ultNow(s, k, no > 1) !== undefined) return null;
  const n = spentIn(s, k), { need, cost } = ultRule(no);
  if (n < need) return `${k}分支投入 ${need} 點開放（目前 ${n}）`;
  return points < cost ? `需要 ${cost} 技能點` : null;
}
export function pickUlt(s: SaveData, k: UltGroup, n: UltNo, points: number): string | null {
  if (hasUlt(s, k, n)) return '已經選了這個終極技能';
  const why = ultLock(s, k, points, n);
  if (why) return why;
  if (n < 2) (s.ults ??= {})[k] = n as 0 | 1; else (s.ults2 ??= {})[k] = (n - 2) as 0 | 1;
  return null;
}
export const ultCost = (u?: Ults, u2?: Ults) => ULT.cost * Object.keys(u ?? {}).length + ULT2.cost * Object.keys(u2 ?? {}).length;
export const ultBonus = (s: SaveData, stat: string) => (stat === 'scavenge' && hasUlt(s, '採集', 1) ? UV.luck : stat === 'fortune' && hasUlt(s, '採集', 1) ? UV.coin : 0);
export function validUlts(u: unknown, skills: Partial<Record<SkillId, number>>, need = ULT.need): boolean {
  if (u === undefined) return true;
  if (typeof u !== 'object' || u === null || Array.isArray(u)) return false;
  return Object.entries(u).every(([k, i]) => Object.hasOwn(ULTS, k) && (i === 0 || i === 1) && SKILL_IDS.reduce((a, x) => a + (SKILLS[x].group === k ? skills[x] ?? 0 : 0), 0) >= need);
}

/** 組合技：兩個分支的技能都到位就自動生效，不花點數 */
export type ComboId = 'blood' | 'ghost' | 'skirmish' | 'forage' | 'fieldmed' | 'pack';
export const CV = { leech: 0.03, cap: 0.03, dash: 0.3, dashSec: 3, shot: 0.3, shotSec: 2.5, regen: 0.01, regenSec: 8, pet: 1, petSec: 6 };
export const COMBOS: Record<ComboId, { name: string; icon: string; need: Partial<Record<SkillId, number>>; text: string }> = {
  blood: { name: '血戰', icon: '🩸', need: { melee: 10, vitality: 10 }, text: `近戰傷害的 ${pct(CV.leech)} 轉為生命，每擊最多 ${pct(CV.cap)} 生命上限` },
  ghost: { name: '影步', icon: '🌫️', need: { stealth: 5, swift: 5 }, text: `背刺後 ${CV.dashSec} 秒內移動速度 +${pct(CV.dash)}` },
  skirmish: { name: '游獵', icon: '🏇', need: { ranged: 5, runner: 3 }, text: `翻滾後 ${CV.shotSec} 秒內射擊傷害 +${pct(CV.shot)}` },
  forage: { name: '靠山吃山', icon: '🏞️', need: { harvest: 5, stomach: 5 }, text: '每採完一個資源點，恢復 2 點食物與水分' },
  fieldmed: { name: '軍醫', icon: '⛑️', need: { medic: 3, mend: 3 }, text: `使用醫療品後 ${CV.regenSec} 秒內每秒再恢復 ${pct(CV.regen)} 生命上限` },
  pack: { name: '獵隊', icon: '🐺', need: { beast: 5, assassin: 3 }, text: `背刺後 ${CV.petSec} 秒內寵物傷害加倍` },
};
export const COMBO_IDS = Object.keys(COMBOS) as ComboId[];
export const hasCombo = (s: SaveData, id: ComboId) => (Object.entries(COMBOS[id].need) as [SkillId, number][]).every(([k, n]) => rank(s, k) >= n);

/** 有感效果：技能到指定等級後的額外變化 */
export const PV = { shock: 2.6, breath: 8, slowAt: 8, slowSec: 1.5, fear: 1, fearR: 4, save: 0.3, stab: 30, sneak: 0.35, triple: 0.1, deft: 0.2, deftSec: 3, low: 0.25, second: 0.2, secondCd: 60, roll: 0.2, rollSec: 2, run: 0.1, vigor: 0.1, vigorAt: 0.7 };
export const PEAKS: Partial<Record<SkillId, [need: number, text: string]>> = {
  melee: [10, `近戰擊倒敵人時恢復 ${PV.breath} 體力`],
  ranged: [10, `射中 ${PV.slowAt} 公尺外的敵人會讓牠變慢 ${PV.slowSec} 秒`],
  stealth: [5, `潛行時移動速度 +${pct(PV.sneak)}`],
  heavy: [1, `重擊會震退 ${PV.shock} 公尺內的其他敵人`],
  execute: [3, `處決擊倒敵人時，${PV.fearR} 公尺內的一般敵人嚇得停住 ${PV.fear} 秒`],
  salvo: [5, `省下彈藥的那一發傷害 +${pct(PV.save)}`],
  assassin: [5, `背刺成功恢復 ${PV.stab} 體力`],
  harvest: [10, `另有 ${pct(PV.triple)} 機率獲得三倍資源`],
  deft: [5, `採完一個資源點後 ${PV.deftSec} 秒內移動速度 +${pct(PV.deft)}`],
  vitality: [10, `生命低於 ${pct(PV.low)} 時立即恢復 ${pct(PV.second)}，每 ${PV.secondCd} 秒一次`],
  swift: [5, `翻滾後 ${PV.rollSec} 秒內移動速度 +${pct(PV.roll)}`],
  runner: [5, `奔跑時受到的傷害 −${pct(PV.run)}`],
  vigor: [10, `體力在 ${pct(PV.vigorAt)} 以上時近戰傷害 +${pct(PV.vigor)}`],
};
export const atPeak = (s: SaveData, id: SkillId) => rank(s, id) >= (PEAKS[id]?.[0] ?? Infinity);

import { addItem, count, removeItem } from './inventory.ts';
import { clearTree } from './jobtree.ts';
import { maxHp } from './rules.ts';
import type { SaveData } from './save.ts';
import { worldOf } from './world.ts';

/** 職業：一般職業擇一（魔法世界主線多一種），各有兩個主動技能（Z、X）。數值隨等級提高 */
/** 神秘職業：只能在異世界完成隱藏任務解鎖；等級 30 可以各自進階一次 */
export type MysteryId = 'immortal' | 'warlord' | 'necro' | 'dragoon';
export type JobId = 'warrior' | 'hunter' | 'medic' | 'engineer' | 'mage' | MysteryId;
export type PowerId = 'dash' | 'roar' | 'trap' | 'volley' | 'aid' | 'field' | 'turret' | 'pulse'
  | 'whirl' | 'bastion' | 'snipe' | 'vanish' | 'rescue' | 'gas' | 'barrage' | 'drone'
  | 'orbs' | 'nova' | 'meteor' | 'stasis'
  | 'swords' | 'array' | 'crush' | 'souls' | 'bones' | 'siphon' | 'breath' | 'freeze' | 'flurry' | 'shadow' | 'arise' | 'myriad' | 'legion' | 'ascend';
export interface PowerDef { name: string; icon: string; /** 冷卻秒數 */ cd: number; /** 說明；k 為熟練度的威力倍率，e 為特化增加的量 */ text: (lv: number, k?: number, e?: number) => string; /** 熟練度提高的項目 */ gain: string }
export interface JobDef { name: string; icon: string; desc: string; powers: [PowerId, PowerId] }
export const JOB_IDS: JobId[] = ['warrior', 'hunter', 'medic', 'engineer', 'mage'];
export const MYSTERY_IDS: MysteryId[] = ['immortal', 'warlord', 'necro', 'dragoon'];
export const isMystery = (x: unknown): x is MysteryId => MYSTERY_IDS.includes(x as MysteryId);
export const JOB_LV = 3;
export const JOB_COST = 50;

/** 技能傷害；等級愈高愈強 */
export const DMG = {
  dash: (lv: number) => 30 + lv * 4, trap: (lv: number) => 40 + lv * 5, volley: (lv: number) => Math.round(18 + lv * 2.5),
  turret: (lv: number) => Math.round(12 + lv * 1.5), pulse: (lv: number) => 25 + lv * 4,
  whirl: (lv: number) => 14 + lv * 2, snipe: (lv: number) => 110 + lv * 9, gas: (lv: number) => 10 + lv * 2, barrage: (lv: number) => 50 + lv * 6, drone: (lv: number) => 10 + lv * 2,
  swords: (lv: number) => 26 + lv * 4, array: (lv: number) => 13 + lv * 2, crush: (lv: number) => 70 + lv * 8, souls: (lv: number) => 18 + lv * 3,
  bones: (lv: number) => 12 + lv * 2, siphon: (lv: number) => 12 + lv * 2, breath: (lv: number) => 16 + lv * 2.5, freeze: (lv: number) => 45 + lv * 6,
  flurry: (lv: number) => 12 + lv * 2, shadow: (lv: number) => 90 + lv * 9, arise: (lv: number) => Math.round(10 + lv * 1.8),
  orbs: (lv: number) => Math.round(20 + lv * 2.8), nova: (lv: number) => 40 + lv * 5, meteor: (lv: number) => 105 + lv * 10,
  myriad: (lv: number) => 30 + lv * 5, legion: (lv: number) => 100 + lv * 14, ascend: (lv: number) => 24 + lv * 4,
};
export const DASH = { range: 6, stun: 1.5 }, ROAR = { sec: 8, melee: 0.4, guard: 0.25, slow: 6 }, TRAP = { max: 3, sec: 60, stun: 4 }, VOLLEY = { n: 7, range: 12 };
export const AID = { heal: 0.35 }, FIELD = { sec: 10, r: 4, heal: 0.04 }, TURRET = { sec: 25, range: 10, cd: 0.5 }, PULSE = { r: 6, stun: 3 };
export const WHIRL = { sec: 3, r: 2.6, tick: 0.3 }, BASTION = { sec: 6, guard: 0.8, reflect: 1 }, SNIPE = { range: 22 }, VANISH = { sec: 7 };
export const RESCUE = { sec: 12, hp: 0.5, end: 0.2 }, GAS = { sec: 8, r: 3.6, range: 9 }, BARRAGE = { n: 4, r: 3, range: 12, gap: 0.45 }, DRONE = { sec: 30, range: 9, cd: 0.4 };
export const SWORDS = { n: 6, range: 14 }, ARRAY = { sec: 6, r: 4.2, range: 11, tick: 0.4 }, CRUSH = { r: 5.5, half: 1.15, stun: 1.2 }, SOULS = { n: 3, sec: 20, cd: 0.7 };
export const BONES = { n: 4, sec: 28, cd: 0.8, r: 2.6, boom: 3 }, SIPHON = { sec: 4, r: 7, tick: 0.4, heal: 0.3, max: 3 }, BREATH = { sec: 2, r: 8, tick: 0.2, half: 0.55 }, FREEZE = { r: 6.5, sec: 3.5 };
/** 百裂拳：秒數、間隔、範圍、最多打幾個、最後一拳的倍率；影襲：距離與擊倒時退回的冷卻 */
export const FLURRY = { sec: 2, tick: 0.15, r: 2.8, max: 3, end: 5 }, SHADOW = { range: 11, refund: 3 };
/** 起來吧：召喚的影子數、秒數與出手間隔 */
export const ARISE = { n: 4, sec: 30, cd: 0.9 };
/** 萬劍歸宗：秒數、間隔、範圍、每劍半徑、最後巨劍的倍率與半徑 */
export const MYRIAD = { sec: 5, tick: 0.25, range: 10, r: 2, end: 8, big: 5.5 };
/** 千軍萬馬：波數、每波騎兵數、距離、速度與間隔 */
export const LEGION = { n: 4, wide: 3, range: 16, speed: 15, gap: 0.4, stun: 0.8 };
/** 化身為龍：秒數、吐息間隔、範圍、半徑與減傷 */
export const ASCEND = { sec: 12, tick: 0.4, range: 10, r: 1.9, guard: 0.3 };
/** 元素飛彈：發數、射程；雷屬性再連鎖幾個敵人、距離與傷害比例 */
export const ORBS = { n: 3, range: 13, chain: 2, chainR: 4.5, chainDmg: 0.5 };
/** 奧術新星：半徑、推開的距離、護盾秒數與減傷 */
export const NOVA = { r: 5, push: 2.4, sec: 4, guard: 0.35 };
/** 隕石術：射程、半徑、落下秒數、火海秒數、間隔與每次的傷害比例 */
export const METEOR = { range: 12, r: 4, wait: 1.1, sec: 4, tick: 0.5, burn: 0.08 };
/** 時間停止：半徑、秒數、首領變慢的秒數 */
export const STASIS = { r: 7, sec: 3, slow: 6 };
/** 魔法術士：法杖不消耗魔晶的機率、轉職送的魔晶、元素使的弱點加成、時空法師的冷卻與加速 */
export const MAGE = { save: 0.25, gift: 30, weak: 0.2, cool: 0.1, dash: 0.5, dashSec: 2 };
/** 急救特化：之後幾秒內慢慢恢復 */
export const MEND = 5;
const pct = (n: number) => `${Math.round(n * 100)}%`, pct1 = (n: number) => `${Math.round(n * 1000) / 10}%`, sec = (n: number) => Math.round(n * 10) / 10;
export const POWERS: Record<PowerId, PowerDef> = {
  dash: { name: '衝鋒', icon: '💨', gain: '傷害', cd: 8, text: (lv, k = 1, e = 0) => `向前衝 ${DASH.range + e} 公尺，對撞到的敵人造成 ${Math.round(DMG.dash(lv) * k)} 傷害並暈眩 ${DASH.stun} 秒` },
  roar: { name: '戰吼', icon: '📣', gain: '近戰加成', cd: 30, text: (_, k = 1, e = 0) => `${ROAR.sec + e} 秒內近戰傷害 +${pct(ROAR.melee * k)}、受到的傷害 −${pct(ROAR.guard)}，並讓 ${ROAR.slow} 公尺內的敵人變慢` },
  trap: { name: '捕獸夾', icon: '🪤', gain: '傷害', cd: 10, text: (lv, k = 1, e = 0) => `在腳下放置陷阱，第一隻踩到的敵人受到 ${Math.round(DMG.trap(lv) * k)} 傷害並暈眩 ${TRAP.stun} 秒，最多 ${TRAP.max + e} 個` },
  volley: { name: '箭雨', icon: '🏹', gain: '傷害', cd: 16, text: (lv, k = 1, e = 0) => `朝前方射出 ${VOLLEY.n + e} 支箭，每支 ${Math.round(DMG.volley(lv) * k)} 傷害並減速，不消耗箭矢` },
  aid: { name: '急救', icon: '💉', gain: '恢復量', cd: 25, text: (_, k = 1, e = 0) => `立即恢復 ${pct(AID.heal * k)} 生命上限${e ? `，之後 ${MEND} 秒內再恢復 ${pct(e)}` : ''}` },
  field: { name: '治療領域', icon: '💚', gain: '恢復量', cd: 45, text: (_, k = 1, e = 0) => `${FIELD.sec} 秒、半徑 ${sec(FIELD.r + e)} 公尺的治療圈，站在裡面每秒恢復 ${pct1(FIELD.heal * k)} 生命，敵人進入會變慢` },
  turret: { name: '臨時砲塔', icon: '🔫', gain: '傷害', cd: 35, text: (lv, k = 1, e = 0) => `架設${e ? ` ${1 + e} 座` : ''}砲塔 ${TURRET.sec} 秒，自動射擊附近敵人，每發 ${Math.round(DMG.turret(lv) * k)} 傷害，不需子彈` },
  pulse: { name: '電磁脈衝', icon: '⚡', gain: '傷害', cd: 22, text: (lv, k = 1, e = 0) => `對 ${sec(PULSE.r + e)} 公尺內的敵人造成 ${Math.round(DMG.pulse(lv) * k)} 傷害並暈眩 ${PULSE.stun} 秒` },
  whirl: { name: '旋風斬', icon: '🌀', gain: '傷害', cd: 20, text: (lv, k = 1, e = 0) => `旋轉揮砍 ${WHIRL.sec} 秒，可以移動，每 ${WHIRL.tick} 秒對 ${sec(WHIRL.r + e)} 公尺內的敵人造成 ${Math.round(DMG.whirl(lv) * k)} 傷害` },
  bastion: { name: '不動堡壘', icon: '🛡️', gain: '持續時間', cd: 40, text: (_, k = 1, e = 0) => `${sec(BASTION.sec * k)} 秒內受到的傷害 −${pct(BASTION.guard)}，並把近身攻擊原本傷害的 ${pct(BASTION.reflect + e)} 反彈` },
  snipe: { name: '貫穿狙擊', icon: '🎯', gain: '傷害', cd: 18, text: (lv, k = 1, e = 0) => `射出貫穿彈，對 ${SNIPE.range} 公尺直線上的所有敵人造成 ${Math.round(DMG.snipe(lv) * k)} 傷害${e ? `，再追加 ${e} 發 25% 傷害的子彈` : ''}，不消耗彈藥` },
  vanish: { name: '隱身', icon: '🌑', gain: '持續時間', cd: 35, text: (_, k = 1, e = 0) => `隱身 ${sec(VANISH.sec * k)} 秒，敵人會跟丟你；期間第一次攻擊視為背刺，造成三倍傷害並現身${e ? `；施放時恢復 ${pct(e)} 生命` : ''}` },
  rescue: { name: '起死回生', icon: '🚑', gain: '恢復量', cd: 75, text: (_, k = 1, e = 0) => `${RESCUE.sec + e} 秒內倒下時立即以 ${pct(RESCUE.hp * k)} 生命站起來；沒有用到時恢復 ${pct(RESCUE.end * k)} 生命` },
  gas: { name: '毒霧彈', icon: '☣️', gain: '傷害', cd: 24, text: (lv, k = 1, e = 0) => `投擲毒霧 ${GAS.sec} 秒，${sec(GAS.r + e)} 公尺內的敵人每秒受到 ${Math.round(DMG.gas(lv) * k)} 傷害並減速` },
  barrage: { name: '砲擊支援', icon: '💣', gain: '傷害', cd: 38, text: (lv, k = 1, e = 0) => `對目標區域落下 ${BARRAGE.n + e} 發砲彈，每發對 ${BARRAGE.r} 公尺內造成 ${Math.round(DMG.barrage(lv) * k)} 傷害` },
  drone: { name: '戰鬥無人機', icon: '🛰️', gain: '傷害', cd: 50, text: (lv, k = 1, e = 0) => `${e ? `${1 + e} 架` : ''}無人機跟隨 ${DRONE.sec} 秒，自動射擊附近敵人，每發 ${Math.round(DMG.drone(lv) * k)} 傷害` },
  swords: { name: '御劍追擊', icon: '🗡️', gain: '傷害', cd: 12, text: (lv, k = 1, e = 0) => `放出 ${SWORDS.n + e} 把飛劍，自動追擊 ${SWORDS.range} 公尺內的敵人，每把 ${Math.round(DMG.swords(lv) * k)} 傷害` },
  array: { name: '劍陣', icon: '🔯', gain: '傷害', cd: 28, text: (lv, k = 1, e = 0) => `在目標處布下 ${ARRAY.sec} 秒的劍陣，每 ${ARRAY.tick} 秒對 ${sec(ARRAY.r + e)} 公尺內造成 ${Math.round(DMG.array(lv) * k)} 傷害並減速` },
  crush: { name: '破陣橫掃', icon: '🌊', gain: '傷害', cd: 10, text: (lv, k = 1, e = 0) => `橫掃前方 ${sec(CRUSH.r + e)} 公尺的大扇形，造成 ${Math.round(DMG.crush(lv) * k)} 傷害、擊退並暈眩 ${CRUSH.stun} 秒` },
  souls: { name: '召喚兵魂', icon: '🏴', gain: '傷害', cd: 45, text: (lv, k = 1, e = 0) => `召喚 ${SOULS.n + e} 名兵魂作戰 ${SOULS.sec} 秒，每刀 ${Math.round(DMG.souls(lv) * k)} 傷害，不會受傷` },
  bones: { name: '召喚骷髏', icon: '🦴', gain: '傷害', cd: 40, text: (lv, k = 1, e = 0) => `召喚 ${BONES.n + e} 具骷髏作戰 ${BONES.sec} 秒，每擊 ${Math.round(DMG.bones(lv) * k)} 傷害；時間到時爆裂，對 ${BONES.r} 公尺內造成 ${BONES.boom} 倍傷害` },
  siphon: { name: '吸取生命', icon: '🩸', gain: '傷害', cd: 20, text: (lv, k = 1, e = 0) => `${SIPHON.sec} 秒內每 ${SIPHON.tick} 秒吸取 ${SIPHON.r} 公尺內最近 ${SIPHON.max + e} 個敵人，各 ${Math.round(DMG.siphon(lv) * k)} 傷害，其中 ${pct(SIPHON.heal)} 轉為生命` },
  breath: { name: '龍息', icon: '🐉', gain: '傷害', cd: 15, text: (lv, k = 1, e = 0) => `向前方噴火 ${BREATH.sec} 秒，可以移動與轉向，每 ${BREATH.tick} 秒對 ${sec(BREATH.r + e)} 公尺扇形內造成 ${Math.round(DMG.breath(lv) * k)} 傷害並點燃` },
  flurry: { name: '百裂拳', icon: '👊', gain: '傷害', cd: 14, text: (lv, k = 1, e = 0) => `${FLURRY.sec} 秒內連打前方最多 ${FLURRY.max + e} 個敵人，每拳 ${Math.round(DMG.flurry(lv) * k)} 傷害，可以移動；最後一拳 ${FLURRY.end} 倍傷害並擊退暈眩` },
  shadow: { name: '影襲', icon: '🥷', gain: '傷害', cd: 14, text: (lv, k = 1, e = 0) => `閃到 ${sec(SHADOW.range + e)} 公尺內敵人的背後，造成 ${Math.round(DMG.shadow(lv) * k)} 傷害，背刺加成也有效；擊倒目標時冷卻只剩 ${SHADOW.refund} 秒` },
  arise: { name: '起來吧', icon: '👤', gain: '傷害', cd: 50, text: (lv, k = 1, e = 0) => `召喚出戰的將軍與最強的影子兵，共 ${ARISE.n + e} 名，作戰 ${ARISE.sec} 秒，每擊 ${Math.round(DMG.arise(lv) * k)} 傷害，精銳 1.25 倍、將軍 1.5 倍起並會震擊周圍；期間再按一次可和最遠的影子交換位置（一次）` },
  myriad: { name: '萬劍歸宗', icon: '⚜️', gain: '傷害', cd: 55, text: (lv, k = 1, e = 0) => `${sec(MYRIAD.sec + e)} 秒內天降飛劍，每 ${MYRIAD.tick} 秒一把落在 ${MYRIAD.range} 公尺內的敵人身上，每把 ${Math.round(DMG.myriad(lv) * k)} 範圍傷害；最後落下一把巨劍，${MYRIAD.end} 倍傷害。可以移動` },
  legion: { name: '千軍萬馬', icon: '🐎', gain: '傷害', cd: 40, text: (lv, k = 1, e = 0) => `召來 ${LEGION.n + e} 波騎兵往前方衝鋒 ${LEGION.range} 公尺，每波對沿途敵人造成 ${Math.round(DMG.legion(lv) * k)} 傷害、擊退並暈眩` },
  ascend: { name: '化身為龍', icon: '🐲', gain: '傷害', cd: 60, text: (lv, k = 1, e = 0) => `化龍 ${ASCEND.sec + e} 秒：每 ${ASCEND.tick} 秒輪流吐出火球與冰球，各 ${Math.round(DMG.ascend(lv) * k)} 範圍傷害；期間受到的傷害 −${pct(ASCEND.guard)}，龍息與冰封的冷卻加倍恢復` },
  orbs: { name: '元素飛彈', icon: '🔮', gain: '傷害', cd: 9, text: (lv, k = 1, e = 0) => `放出 ${ORBS.n + e} 發追蹤飛彈，每發 ${Math.round(DMG.orbs(lv) * k)} 傷害。每次施放依序輪替：火（燃燒）→ 冰（減速）→ 雷（再連鎖 ${ORBS.chain} 個敵人）` },
  nova: { name: '奧術新星', icon: '💠', gain: '傷害', cd: 24, text: (lv, k = 1, e = 0) => `以自己為中心爆發，對 ${sec(NOVA.r + e)} 公尺內造成 ${Math.round(DMG.nova(lv) * k)} 傷害並推開敵人，得到 ${NOVA.sec} 秒護盾，受到的傷害 −${pct(NOVA.guard)}` },
  meteor: { name: '隕石術', icon: '☄️', gain: '傷害', cd: 32, text: (lv, k = 1, e = 0) => `指定區域 ${METEOR.wait} 秒後落下大隕石，對 ${sec(METEOR.r + e)} 公尺內造成 ${Math.round(DMG.meteor(lv) * k)} 火焰傷害，並留下 ${METEOR.sec} 秒的火海` },
  stasis: { name: '時間停止', icon: '⏳', gain: '持續時間', cd: 40, text: (_, k = 1, e = 0) => `${sec(STASIS.r + e)} 公尺內的敵人停住 ${sec(STASIS.sec * k)} 秒；首領停住 0.6 秒，之後 ${sec(STASIS.slow * k)} 秒大幅變慢` },
  freeze: { name: '冰封', icon: '🧊', gain: '傷害', cd: 24, text: (lv, k = 1, e = 0) => `凍結 ${sec(FREEZE.r + e)} 公尺內的敵人 ${FREEZE.sec} 秒（首領減半），並造成 ${Math.round(DMG.freeze(lv) * k)} 傷害` },
};
/** 特化：熟練度強化的第三個選項，每個技能不同；unit 為每次增加的量，max 為最多選幾次 */
export const XTRA: Record<PowerId, { name: string; unit: number; max: number; pct?: true }> = {
  dash: { name: '衝刺距離（公尺）', unit: 1, max: 3 }, roar: { name: '持續秒數', unit: 1, max: 3 }, trap: { name: '陷阱上限', unit: 1, max: 3 }, volley: { name: '箭矢數量', unit: 1, max: 3 },
  aid: { name: '後續恢復', unit: 0.04, max: 3, pct: true }, field: { name: '範圍（公尺）', unit: 0.5, max: 3 }, turret: { name: '砲塔數量', unit: 1, max: 1 }, pulse: { name: '範圍（公尺）', unit: 0.6, max: 3 },
  whirl: { name: '範圍（公尺）', unit: 0.3, max: 3 }, bastion: { name: '反彈傷害', unit: 0.25, max: 3, pct: true }, snipe: { name: '追加子彈', unit: 1, max: 2 }, vanish: { name: '施放時恢復生命', unit: 0.05, max: 3, pct: true },
  rescue: { name: '守護秒數', unit: 2, max: 3 }, gas: { name: '範圍（公尺）', unit: 0.4, max: 3 }, barrage: { name: '砲彈數量', unit: 1, max: 2 }, drone: { name: '無人機數量', unit: 1, max: 1 },
  swords: { name: '飛劍數量', unit: 1, max: 3 }, array: { name: '範圍（公尺）', unit: 0.4, max: 3 }, crush: { name: '範圍（公尺）', unit: 0.5, max: 3 }, souls: { name: '兵魂數量', unit: 1, max: 2 },
  bones: { name: '骷髏數量', unit: 1, max: 3 }, siphon: { name: '目標數量', unit: 1, max: 3 }, breath: { name: '範圍（公尺）', unit: 0.8, max: 3 }, freeze: { name: '範圍（公尺）', unit: 0.6, max: 3 },
  flurry: { name: '目標數量', unit: 1, max: 2 }, shadow: { name: '距離（公尺）', unit: 1.5, max: 3 }, arise: { name: '影子數量', unit: 1, max: 3 },
  orbs: { name: '飛彈數量', unit: 1, max: 3 }, nova: { name: '範圍（公尺）', unit: 0.5, max: 3 }, meteor: { name: '範圍（公尺）', unit: 0.4, max: 3 }, stasis: { name: '範圍（公尺）', unit: 0.7, max: 3 },
  myriad: { name: '持續秒數', unit: 0.5, max: 3 }, legion: { name: '騎兵波數', unit: 1, max: 2 }, ascend: { name: '持續秒數', unit: 1.5, max: 3 },
};
export const JOBS4: Record<JobId, JobDef> = {
  warrior: { name: '戰士', icon: '⚔️', desc: '貼身作戰，衝進屍群打亂陣形。', powers: ['dash', 'roar'] },
  hunter: { name: '獵人', icon: '🏹', desc: '先布置陷阱，再從遠處收割。', powers: ['trap', 'volley'] },
  medic: { name: '醫護', icon: '💉', desc: '靠恢復能力打持久戰。', powers: ['aid', 'field'] },
  engineer: { name: '工匠', icon: '🔧', desc: '用機械守住陣地、癱瘓敵人。', powers: ['turret', 'pulse'] },
  mage: { name: '魔法術士', icon: '🔮', desc: '讀懂了這個世界的魔力，火、冰、雷輪番上陣。', powers: ['orbs', 'nova'] },
  immortal: { name: '劍仙', icon: '🗡️', desc: '人未動，劍先至。飛劍自己會找到敵人。', powers: ['swords', 'array'] },
  warlord: { name: '武神', icon: '🏴', desc: '一人成軍，橫掃之後還有兵魂跟上。', powers: ['crush', 'souls'] },
  necro: { name: '死靈法師', icon: '💀', desc: '讓死者替你作戰，再把敵人的命變成自己的。', powers: ['bones', 'siphon'] },
  dragoon: { name: '龍騎士', icon: '🐉', desc: '一手龍火、一手寒冰，正面燒穿整群敵人。', powers: ['breath', 'freeze'] },
};
export const isJob = (x: unknown): x is JobId => typeof x === 'string' && Object.hasOwn(JOBS4, x);
/** 現在能不能選這個職業（不含等級與代幣）；已經是該職業的不受影響 */
export const jobLock = (s: SaveData, id: JobId): string | null => (id === 'mage' && worldOf(s) !== 'magic' ? '魔法術士：魔法世界主線限定' : isMystery(id) && !s.realm?.jobs.includes(id) ? '要先在異世界完成隱藏任務' : null);
export const jobCost = (s: SaveData) => (s.job ? JOB_COST : 0);
/** 第一次免費，之後轉職要付代幣；gift：剛在異世界解鎖，當場轉職免費 */
export function chooseJob(s: SaveData, id: JobId, gift = false): string | null {
  if (s.player.level < JOB_LV) return `等級 ${JOB_LV} 才能選擇職業`;
  if (s.job === id) return '已經是這個職業';
  const lock = jobLock(s, id); if (lock) return lock;
  const cost = gift && isMystery(id) ? 0 : jobCost(s);
  if (count(s.inv, 'token') < cost) return `轉職需要 ${cost} 代幣`;
  if (cost) removeItem(s.inv, 'token', cost);
  s.job = id;
  delete s.branch;
  clearTree(s);
  if (id === 'mage' && count(s.inv, 'mana_crystal') < MAGE.gift) addItem(s.inv, 'mana_crystal', MAGE.gift);
  return null;
}
/** 急救；滿血時不浪費冷卻 */
export function firstAid(s: SaveData, k = 1): number {
  const max = maxHp(s), n = Math.min(max - s.player.hp, max * AID.heal * k);
  s.player.hp += n;
  return Math.round(n);
}

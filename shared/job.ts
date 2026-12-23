import { count, removeItem } from './inventory.ts';
import { maxHp } from './rules.ts';
import type { SaveData } from './save.ts';

/** 職業：四選一，各有兩個主動技能（Z、X）。數值隨等級提高 */
export type JobId = 'warrior' | 'hunter' | 'medic' | 'engineer';
export type PowerId = 'dash' | 'roar' | 'trap' | 'volley' | 'aid' | 'field' | 'turret' | 'pulse'
  | 'whirl' | 'bastion' | 'snipe' | 'vanish' | 'rescue' | 'gas' | 'barrage' | 'drone';
export interface PowerDef { name: string; icon: string; /** 冷卻秒數 */ cd: number; /** 說明；k 為熟練度的威力倍率 */ text: (lv: number, k?: number) => string; /** 熟練度提高的項目 */ gain: string }
export interface JobDef { name: string; icon: string; desc: string; powers: [PowerId, PowerId] }
export const JOB_IDS: JobId[] = ['warrior', 'hunter', 'medic', 'engineer'];
export const JOB_LV = 3;
export const JOB_COST = 50;

/** 技能傷害；等級愈高愈強 */
export const DMG = {
  dash: (lv: number) => 30 + lv * 4, trap: (lv: number) => 40 + lv * 5, volley: (lv: number) => Math.round(18 + lv * 2.5),
  turret: (lv: number) => Math.round(12 + lv * 1.5), pulse: (lv: number) => 25 + lv * 4,
  whirl: (lv: number) => 14 + lv * 2, snipe: (lv: number) => 110 + lv * 9, gas: (lv: number) => 10 + lv * 2, barrage: (lv: number) => 50 + lv * 6, drone: (lv: number) => 10 + lv * 2,
};
export const DASH = { range: 6, stun: 1.5 }, ROAR = { sec: 8, melee: 0.4, guard: 0.25, slow: 6 }, TRAP = { max: 3, sec: 60, stun: 4 }, VOLLEY = { n: 7, range: 12 };
export const AID = { heal: 0.35 }, FIELD = { sec: 10, r: 4, heal: 0.04 }, TURRET = { sec: 25, range: 10, cd: 0.5 }, PULSE = { r: 6, stun: 3 };
export const WHIRL = { sec: 3, r: 2.6, tick: 0.3 }, BASTION = { sec: 6, guard: 0.8, reflect: 1 }, SNIPE = { range: 22 }, VANISH = { sec: 7 };
export const RESCUE = { sec: 12, hp: 0.5, end: 0.2 }, GAS = { sec: 8, r: 3.6, range: 9 }, BARRAGE = { n: 4, r: 3, range: 12, gap: 0.45 }, DRONE = { sec: 30, range: 9, cd: 0.4 };
const pct = (n: number) => `${Math.round(n * 100)}%`, pct1 = (n: number) => `${Math.round(n * 1000) / 10}%`, sec = (n: number) => Math.round(n * 10) / 10;
export const POWERS: Record<PowerId, PowerDef> = {
  dash: { name: '衝鋒', icon: '💨', gain: '傷害', cd: 8, text: (lv, k = 1) => `向前衝 ${DASH.range} 公尺，對撞到的敵人造成 ${Math.round(DMG.dash(lv) * k)} 傷害並暈眩 ${DASH.stun} 秒` },
  roar: { name: '戰吼', icon: '📣', gain: '近戰加成', cd: 30, text: (_, k = 1) => `${ROAR.sec} 秒內近戰傷害 +${pct(ROAR.melee * k)}、受到的傷害 −${pct(ROAR.guard)}，並讓 ${ROAR.slow} 公尺內的敵人變慢` },
  trap: { name: '捕獸夾', icon: '🪤', gain: '傷害', cd: 10, text: (lv, k = 1) => `在腳下放置陷阱，第一隻踩到的敵人受到 ${Math.round(DMG.trap(lv) * k)} 傷害並暈眩 ${TRAP.stun} 秒，最多 ${TRAP.max} 個` },
  volley: { name: '箭雨', icon: '🏹', gain: '傷害', cd: 16, text: (lv, k = 1) => `朝前方射出 ${VOLLEY.n} 支箭，每支 ${Math.round(DMG.volley(lv) * k)} 傷害並減速，不消耗箭矢` },
  aid: { name: '急救', icon: '💉', gain: '恢復量', cd: 25, text: (_, k = 1) => `立即恢復 ${pct(AID.heal * k)} 生命上限` },
  field: { name: '治療領域', icon: '💚', gain: '恢復量', cd: 45, text: (_, k = 1) => `${FIELD.sec} 秒的治療圈，站在裡面每秒恢復 ${pct1(FIELD.heal * k)} 生命，敵人進入會變慢` },
  turret: { name: '臨時砲塔', icon: '🔫', gain: '傷害', cd: 35, text: (lv, k = 1) => `架設砲塔 ${TURRET.sec} 秒，自動射擊附近敵人，每發 ${Math.round(DMG.turret(lv) * k)} 傷害，不需子彈` },
  pulse: { name: '電磁脈衝', icon: '⚡', gain: '傷害', cd: 22, text: (lv, k = 1) => `對 ${PULSE.r} 公尺內的敵人造成 ${Math.round(DMG.pulse(lv) * k)} 傷害並暈眩 ${PULSE.stun} 秒` },
  whirl: { name: '旋風斬', icon: '🌀', gain: '傷害', cd: 20, text: (lv, k = 1) => `旋轉揮砍 ${WHIRL.sec} 秒，可以移動，每 ${WHIRL.tick} 秒對周圍敵人造成 ${Math.round(DMG.whirl(lv) * k)} 傷害` },
  bastion: { name: '不動堡壘', icon: '🛡️', gain: '持續時間', cd: 40, text: (_, k = 1) => `${sec(BASTION.sec * k)} 秒內受到的傷害 −${pct(BASTION.guard)}，並把近身攻擊原本的傷害全數反彈` },
  snipe: { name: '貫穿狙擊', icon: '🎯', gain: '傷害', cd: 18, text: (lv, k = 1) => `射出貫穿彈，對 ${SNIPE.range} 公尺直線上的所有敵人造成 ${Math.round(DMG.snipe(lv) * k)} 傷害，不消耗彈藥` },
  vanish: { name: '隱身', icon: '🌑', gain: '持續時間', cd: 35, text: (_, k = 1) => `隱身 ${sec(VANISH.sec * k)} 秒，敵人會跟丟你；期間第一次攻擊視為背刺，造成三倍傷害並現身` },
  rescue: { name: '起死回生', icon: '🚑', gain: '恢復量', cd: 75, text: (_, k = 1) => `${RESCUE.sec} 秒內倒下時立即以 ${pct(RESCUE.hp * k)} 生命站起來；沒有用到時恢復 ${pct(RESCUE.end * k)} 生命` },
  gas: { name: '毒霧彈', icon: '☣️', gain: '傷害', cd: 24, text: (lv, k = 1) => `投擲毒霧 ${GAS.sec} 秒，範圍內的敵人每秒受到 ${Math.round(DMG.gas(lv) * k)} 傷害並減速` },
  barrage: { name: '砲擊支援', icon: '💣', gain: '傷害', cd: 38, text: (lv, k = 1) => `對目標區域落下 ${BARRAGE.n} 發砲彈，每發對 ${BARRAGE.r} 公尺內造成 ${Math.round(DMG.barrage(lv) * k)} 傷害` },
  drone: { name: '戰鬥無人機', icon: '🛰️', gain: '傷害', cd: 50, text: (lv, k = 1) => `無人機跟隨 ${DRONE.sec} 秒，自動射擊附近敵人，每發 ${Math.round(DMG.drone(lv) * k)} 傷害` },
};
export const JOBS4: Record<JobId, JobDef> = {
  warrior: { name: '戰士', icon: '⚔️', desc: '貼身作戰，衝進屍群打亂陣形。', powers: ['dash', 'roar'] },
  hunter: { name: '獵人', icon: '🏹', desc: '先布置陷阱，再從遠處收割。', powers: ['trap', 'volley'] },
  medic: { name: '醫護', icon: '💉', desc: '靠恢復能力打持久戰。', powers: ['aid', 'field'] },
  engineer: { name: '工匠', icon: '🔧', desc: '用機械守住陣地、癱瘓敵人。', powers: ['turret', 'pulse'] },
};
export const isJob = (x: unknown): x is JobId => typeof x === 'string' && Object.hasOwn(JOBS4, x);
export const jobCost = (s: SaveData) => (s.job ? JOB_COST : 0);
/** 第一次免費，之後轉職要付代幣 */
export function chooseJob(s: SaveData, id: JobId): string | null {
  if (s.player.level < JOB_LV) return `等級 ${JOB_LV} 才能選擇職業`;
  if (s.job === id) return '已經是這個職業';
  const cost = jobCost(s);
  if (count(s.inv, 'token') < cost) return `轉職需要 ${cost} 代幣`;
  if (cost) removeItem(s.inv, 'token', cost);
  s.job = id;
  delete s.branch;
  return null;
}
/** 急救；滿血時不浪費冷卻 */
export function firstAid(s: SaveData, k = 1): number {
  const max = maxHp(s), n = Math.min(max - s.player.hp, max * AID.heal * k);
  s.player.hp += n;
  return Math.round(n);
}

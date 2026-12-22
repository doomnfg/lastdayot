import { count, removeItem } from './inventory.ts';
import { maxHp } from './rules.ts';
import type { SaveData } from './save.ts';

/** 職業：四選一，各有兩個主動技能（Z、X）。數值隨等級提高 */
export type JobId = 'warrior' | 'hunter' | 'medic' | 'engineer';
export type PowerId = 'dash' | 'roar' | 'trap' | 'volley' | 'aid' | 'field' | 'turret' | 'pulse';
export interface PowerDef { name: string; icon: string; /** 冷卻秒數 */ cd: number; text: (lv: number) => string }
export interface JobDef { name: string; icon: string; desc: string; powers: [PowerId, PowerId] }
export const JOB_IDS: JobId[] = ['warrior', 'hunter', 'medic', 'engineer'];
export const JOB_LV = 3;
export const JOB_COST = 50;

/** 技能傷害；等級愈高愈強 */
export const DMG = {
  dash: (lv: number) => 30 + lv * 4, trap: (lv: number) => 40 + lv * 5, volley: (lv: number) => Math.round(18 + lv * 2.5),
  turret: (lv: number) => Math.round(12 + lv * 1.5), pulse: (lv: number) => 25 + lv * 4,
};
export const DASH = { range: 6, stun: 1.5 }, ROAR = { sec: 8, melee: 0.4, guard: 0.25, slow: 6 }, TRAP = { max: 3, sec: 60, stun: 4 }, VOLLEY = { n: 7, range: 12 };
export const AID = { heal: 0.35 }, FIELD = { sec: 10, r: 4, heal: 0.04 }, TURRET = { sec: 25, range: 10, cd: 0.5 }, PULSE = { r: 6, stun: 3 };
const pct = (n: number) => `${Math.round(n * 100)}%`;
export const POWERS: Record<PowerId, PowerDef> = {
  dash: { name: '衝鋒', icon: '💨', cd: 8, text: (lv) => `向前衝 ${DASH.range} 公尺，對撞到的敵人造成 ${DMG.dash(lv)} 傷害並暈眩 ${DASH.stun} 秒` },
  roar: { name: '戰吼', icon: '📣', cd: 30, text: () => `${ROAR.sec} 秒內近戰傷害 +${pct(ROAR.melee)}、受到的傷害 −${pct(ROAR.guard)}，並讓 ${ROAR.slow} 公尺內的敵人變慢` },
  trap: { name: '捕獸夾', icon: '🪤', cd: 10, text: (lv) => `在腳下放置陷阱，第一隻踩到的敵人受到 ${DMG.trap(lv)} 傷害並暈眩 ${TRAP.stun} 秒，最多 ${TRAP.max} 個` },
  volley: { name: '箭雨', icon: '🏹', cd: 16, text: (lv) => `朝前方射出 ${VOLLEY.n} 支箭，每支 ${DMG.volley(lv)} 傷害並減速，不消耗箭矢` },
  aid: { name: '急救', icon: '💉', cd: 25, text: () => `立即恢復 ${pct(AID.heal)} 生命上限` },
  field: { name: '治療領域', icon: '💚', cd: 45, text: () => `${FIELD.sec} 秒的治療圈，站在裡面每秒恢復 ${pct(FIELD.heal)} 生命，敵人進入會變慢` },
  turret: { name: '臨時砲塔', icon: '🔫', cd: 35, text: (lv) => `架設砲塔 ${TURRET.sec} 秒，自動射擊附近敵人，每發 ${DMG.turret(lv)} 傷害，不需子彈` },
  pulse: { name: '電磁脈衝', icon: '⚡', cd: 22, text: (lv) => `對 ${PULSE.r} 公尺內的敵人造成 ${DMG.pulse(lv)} 傷害並暈眩 ${PULSE.stun} 秒` },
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
  return null;
}
/** 急救；滿血時不浪費冷卻 */
export function firstAid(s: SaveData): number {
  const max = maxHp(s), n = Math.min(max - s.player.hp, max * AID.heal);
  s.player.hp += n;
  return Math.round(n);
}

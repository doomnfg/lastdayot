import { giveItem, newStack } from './inventory.ts';
import type { Slot } from './inventory.ts';
import type { ItemId } from './items.ts';
import type { SaveData } from './save.ts';
import { rng } from './worldgen.ts';
import type { EnemyType } from './zones.ts';

/**
 * 噩夢試煉（肉鴿關卡）：獨立的角色，從 1 級開始選一種基本攻擊技，攻擊自動施放；
 * 每升一級從三個強化中選一個。這裡只有規則，不含畫面，時間由 stepRogue 推進。
 */
export type RogueDiff = 'normal' | 'hard' | 'hell';
export const R_DIFFS: Record<RogueDiff, { name: string; tip: string; hp: number; dmg: number; count: number }> = {
  normal: { name: '普通', tip: '適合第一次挑戰', hp: 1, dmg: 1, count: 1 },
  hard: { name: '困難', tip: '敵人更多、更耐打', hp: 1.35, dmg: 1.35, count: 1.12 },
  hell: { name: '地獄', tip: '需要成形的組合', hp: 1.8, dmg: 1.7, count: 1.25 },
};
export const R_DIFF_IDS = Object.keys(R_DIFFS) as RogueDiff[];
/** 場地半徑、首領出場的秒數（最後一隻倒下即通關）、同時存在的敵人上限 */
export const R_ARENA = 24, R_BOSS_AT = [100, 200, 300, 420], R_CAP = 50, R_SHOOTERS = 4;
export const R_BOSSES: EnemyType[] = ['boss', 'butcher', 'titan', 'chimera'];

// ---------- 攻擊技 ----------
export type SkillId = 'knife' | 'shot' | 'slash' | 'axe' | 'fire' | 'bolt' | 'frost';
/** dmg 傷害、cd 間隔秒數、n 數量、area 範圍倍率、pierce 可貫穿的敵人數 */
interface Mod { dmg?: number; cd?: number; n?: number; area?: number; pierce?: number }
interface SkillDef { name: string; evo: string; icon: string; color: string; desc: string; base: Required<Mod>; /** 2 到 6 級的強化；傷害、間隔、範圍為增減比例 */ up: Mod[] }
export const R_MAX = 6, R_SLOTS = 4;
export const SKILLS: Record<SkillId, SkillDef> = {
  knife: { name: '飛刀', evo: '千刃風暴', icon: '🗡️', color: '#dfe8f0', desc: '射向最近的敵人，速度快', base: { dmg: 13, cd: 0.5, n: 1, area: 1, pierce: 0 }, up: [{ n: 1 }, { dmg: 0.3, pierce: 1 }, { cd: -0.2 }, { n: 1, dmg: 0.2 }, { n: 2, pierce: 2 }] },
  shot: { name: '霰彈', evo: '龍息連發', icon: '💥', color: '#ffd25a', desc: '近距離扇形散射，貼身威力最大', base: { dmg: 9, cd: 1, n: 5, area: 1, pierce: 0 }, up: [{ dmg: 0.3 }, { n: 2 }, { pierce: 1, cd: -0.15 }, { n: 2, dmg: 0.2 }, { cd: -0.3, dmg: 0.4 }] },
  slash: { name: '橫斬', evo: '修羅斬', icon: '⚔️', color: '#ffffff', desc: '揮砍身前大範圍，一次打中所有敵人', base: { dmg: 22, cd: 0.9, n: 1, area: 1, pierce: 0 }, up: [{ area: 0.2 }, { dmg: 0.35 }, { n: 1 }, { cd: -0.2, area: 0.1 }, { dmg: 0.5, area: 0.25 }] },
  axe: { name: '迴旋斧', evo: '死亡星環', icon: '🪓', color: '#c8ccd0', desc: '繞著自己旋轉，擋住靠近的敵人', base: { dmg: 14, cd: 0.45, n: 2, area: 1, pierce: 0 }, up: [{ n: 1 }, { dmg: 0.35 }, { area: 0.25 }, { n: 1, dmg: 0.2 }, { n: 2, dmg: 0.4 }] },
  fire: { name: '火球', evo: '隕星', icon: '🔥', color: '#ff7a3a', desc: '命中後爆炸，燒到一整群', base: { dmg: 24, cd: 1.35, n: 1, area: 1, pierce: 0 }, up: [{ area: 0.25 }, { dmg: 0.35 }, { n: 1 }, { cd: -0.2 }, { area: 0.35, dmg: 0.5 }] },
  bolt: { name: '落雷', evo: '雷神審判', icon: '⚡', color: '#9fd8ff', desc: '隨機劈中附近的敵人，不會落空', base: { dmg: 26, cd: 1.15, n: 1, area: 1, pierce: 0 }, up: [{ n: 1 }, { dmg: 0.3 }, { cd: -0.2 }, { n: 1, area: 0.3 }, { n: 2, dmg: 0.4 }] },
  frost: { name: '寒霜領域', evo: '絕對零度', icon: '❄️', color: '#8fe0ff', desc: '持續傷害並減速身邊的敵人', base: { dmg: 5, cd: 0.5, n: 1, area: 1, pierce: 0 }, up: [{ area: 0.2 }, { dmg: 0.5 }, { area: 0.2 }, { dmg: 0.5 }, { area: 0.25, dmg: 0.6 }] },
};
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
/** 開場可選的基本攻擊技；寒霜領域只會在升級時出現 */
export const STARTERS = SKILL_IDS.filter((k) => k !== 'frost');

// ---------- 被動強化 ----------
export type PerkId = 'power' | 'haste' | 'wide' | 'swift' | 'vital' | 'armor' | 'regen' | 'magnet' | 'crit' | 'leech' | 'wise' | 'multi';
export const PERKS: Record<PerkId, { name: string; icon: string; max: number; v: number; text: string; rare?: true }> = {
  power: { name: '蠻力', icon: '💪', max: 5, v: 0.12, text: '所有傷害 +12%' }, haste: { name: '急速', icon: '⏱️', max: 5, v: 0.08, text: '攻擊間隔 −8%' },
  wide: { name: '擴散', icon: '🌀', max: 4, v: 0.12, text: '攻擊範圍 +12%' }, swift: { name: '輕足', icon: '👟', max: 4, v: 0.08, text: '移動速度 +8%' },
  vital: { name: '強韌', icon: '❤️', max: 5, v: 25, text: '生命上限 +25，並恢復 25 生命' }, armor: { name: '鐵骨', icon: '🛡️', max: 5, v: 0.08, text: '受到的傷害 −8%' },
  regen: { name: '再生', icon: '🌿', max: 4, v: 0.6, text: '每秒恢復 0.6 生命' }, magnet: { name: '磁力', icon: '🧲', max: 3, v: 0.4, text: '拾取範圍 +40%' },
  crit: { name: '致命', icon: '🎯', max: 4, v: 0.08, text: '8% 機率造成雙倍傷害' }, leech: { name: '嗜血', icon: '🩸', max: 3, v: 0.6, text: '擊倒敵人恢復 0.6 生命', rare: true },
  wise: { name: '頓悟', icon: '📖', max: 3, v: 0.12, text: '獲得的經驗 +12%' }, multi: { name: '分身', icon: '✨', max: 2, v: 1, text: '所有攻擊技的數量 +1（寒霜領域除外）', rare: true },
};
export const PERK_IDS = Object.keys(PERKS) as PerkId[];

// ---------- 敵人 ----------
interface Kind { t: EnemyType; hp: number; dmg: number; speed: number; r: number; xp: number; /** 開始出現的秒數與比重 */ from: number; w: number; shoot?: true }
export const HORDE: Kind[] = [
  { t: 'walker', hp: 20, dmg: 8, speed: 2, r: 0.45, xp: 1, from: 0, w: 10 }, { t: 'crawler', hp: 14, dmg: 6, speed: 3, r: 0.4, xp: 1, from: 30, w: 5 },
  { t: 'runner', hp: 22, dmg: 9, speed: 3.7, r: 0.42, xp: 2, from: 70, w: 5 }, { t: 'bloater', hp: 48, dmg: 11, speed: 1.8, r: 0.6, xp: 3, from: 110, w: 3, shoot: true },
  { t: 'soldier', hp: 60, dmg: 13, speed: 2.5, r: 0.48, xp: 3, from: 200, w: 6 }, { t: 'mutant', hp: 95, dmg: 16, speed: 2.9, r: 0.5, xp: 5, from: 300, w: 6 }, { t: 'brute', hp: 260, dmg: 24, speed: 1.9, r: 0.85, xp: 12, from: 150, w: 0.8 },
];
const BOSS = [{ hp: 650, dmg: 14, xp: 40 }, { hp: 1900, dmg: 18, xp: 60 }, { hp: 4200, dmg: 22, xp: 80 }, { hp: 9000, dmg: 27, xp: 0 }];

export interface RFoe { id: number; t: EnemyType; x: number; z: number; hp: number; max: number; dmg: number; speed: number; r: number; xp: number; boss: boolean; shoot: boolean; /** 下次能造成接觸傷害、開火、被迴旋斧打中的時間 */ hit: number; fire: number; axe: number; slow: number;
  /** 首領正在蓄力的招式 */ act: '' | 'slam' | 'volley' | 'charge'; until: number; dir: number; n: number }
export interface RShot { id: number; k: SkillId | 'foe'; x: number; z: number; vx: number; vz: number; life: number; dmg: number; pierce: number; area: number; hits: number[] }
export interface Gem { id: number; x: number; z: number; xp: number; pull: boolean }
export interface Heal { id: number; x: number; z: number }
export type Choice = { k: 'skill'; id: SkillId; lv: number } | { k: 'perk'; id: PerkId; lv: number } | { k: 'rest' };
/** 給畫面使用的事件 */
export type Fx = { k: 'boom' | 'bolt' | 'slam'; x: number; z: number; r: number } | { k: 'slash'; x: number; z: number; r: number; dir: number } | { k: 'warn'; x: number; z: number; r: number; t: number } | { k: 'fire'; id: SkillId } | { k: 'hurt' | 'level' | 'win' | 'dead' | 'dash' | 'gem' | 'heal' } | { k: 'boss'; t: EnemyType } | { k: 'hit'; id: number; crit: boolean };
export interface RogueState {
  diff: RogueDiff; seed: number; t: number; x: number; z: number; dir: number; hp: number; lv: number; xp: number;
  skills: Partial<Record<SkillId, number>>; perks: Partial<Record<PerkId, number>>; cool: Partial<Record<SkillId, number>>;
  foes: RFoe[]; shots: RShot[]; gems: Gem[]; heals: Heal[]; kills: number; bosses: number; next: number; spawn: number; spin: number;
  /** 等待玩家選擇；有內容時時間停止 */ choice: Choice[] | null; pend: number; rerolls: number;
  safe: number; dash: number; dashCd: number; ddx: number; ddz: number; over: '' | 'won' | 'lost'; roll: () => number;
}
export const DASH_CD = 2.2, DASH_TIME = 0.22;
/** 升到下一級需要的經驗 */
export const needXp = (lv: number) => 3 + Math.floor(lv * 2.6 + lv * lv * 0.22);
export const perk = (s: RogueState, id: PerkId) => (s.perks[id] ?? 0) * PERKS[id].v;
export const rMaxHp = (s: RogueState) => 100 + perk(s, 'vital');
export const rSpeed = (s: RogueState) => 4.6 * (1 + perk(s, 'swift'));
/** 攻擊技目前的數值 */
export function skillStats(s: Pick<RogueState, 'perks'>, id: SkillId, lv: number): Required<Mod> {
  const b = SKILLS[id].base, sum: Required<Mod> = { dmg: 1, cd: 1, n: b.n, area: 1, pierce: b.pierce }, p = (k: PerkId) => (s.perks[k] ?? 0) * PERKS[k].v;
  for (const m of SKILLS[id].up.slice(0, lv - 1)) { sum.dmg += m.dmg ?? 0; sum.cd += m.cd ?? 0; sum.n += m.n ?? 0; sum.area += m.area ?? 0; sum.pierce += m.pierce ?? 0; }
  return { dmg: b.dmg * sum.dmg * (1 + p('power')), cd: Math.max(0.12, b.cd * sum.cd * (1 - p('haste'))), n: sum.n + (id === 'frost' ? 0 : p('multi')), area: sum.area * (1 + p('wide')), pierce: sum.pierce };
}
const pct = (v: number) => `${v > 0 ? '+' : '−'}${Math.round(Math.abs(v) * 100)}%`;
/** 這一級的強化說明 */
export function skillText(id: SkillId, lv: number): string {
  if (lv === 1) return SKILLS[id].desc;
  const m = SKILLS[id].up[lv - 2];
  return [m.n && `數量 +${m.n}`, m.dmg && `傷害 ${pct(m.dmg)}`, m.cd && `攻擊間隔 ${pct(m.cd)}`, m.area && `範圍 ${pct(m.area)}`, m.pierce && `貫穿 +${m.pierce}`].filter(Boolean).join('、');
}
/** 選項在畫面上的名稱、圖示與說明 */
export function choiceInfo(c: Choice): { icon: string; name: string; text: string; tag: string } {
  if (c.k === 'rest') return { icon: '🍖', name: '喘口氣', text: '恢復 40% 生命', tag: '補給' };
  if (c.k === 'perk') return { icon: PERKS[c.id].icon, name: PERKS[c.id].name, text: PERKS[c.id].text, tag: `被動 ${c.lv}/${PERKS[c.id].max}` };
  const d = SKILLS[c.id];
  return { icon: d.icon, name: c.lv === R_MAX ? d.evo : d.name, text: skillText(c.id, c.lv), tag: c.lv === 1 ? '新攻擊技' : c.lv === R_MAX ? '進化' : `攻擊技 ${c.lv}/${R_MAX}` };
}

export function newRogue(diff: RogueDiff, seed: number): RogueState {
  return { diff, seed, t: 0, x: 0, z: 0, dir: 0, hp: 100, lv: 1, xp: 0, skills: {}, perks: {}, cool: {}, foes: [], shots: [], gems: [], heals: [], kills: 0, bosses: 0, next: 1, spawn: 0, spin: 0, choice: STARTERS.map((id) => ({ k: 'skill', id, lv: 1 })), pend: 0, rerolls: 2, safe: 0, dash: 0, dashCd: 0, ddx: 0, ddz: 1, over: '', roll: rng(seed) };
}
/** 三個不重複的強化；全部升滿時只剩補給 */
export function draw(s: RogueState): Choice[] {
  const own = SKILL_IDS.filter((k) => s.skills[k]), pool: [Choice, number][] = [];
  for (const id of SKILL_IDS) {
    const lv = s.skills[id] ?? 0;
    if (lv ? lv < R_MAX : own.length < R_SLOTS) pool.push([{ k: 'skill', id, lv: lv + 1 }, lv ? 5 : 2]);
  }
  for (const id of PERK_IDS) { const lv = s.perks[id] ?? 0; if (lv < PERKS[id].max) pool.push([{ k: 'perk', id, lv: lv + 1 }, PERKS[id].rare ? 0.9 : 1.8]); }
  const out: Choice[] = [];
  while (out.length < 3 && pool.length) {
    let k = s.roll() * pool.reduce((a, [, w]) => a + w, 0), i = pool.findIndex(([, w]) => (k -= w) < 0);
    if (i < 0) i = pool.length - 1;
    out.push(pool.splice(i, 1)[0][0]);
  }
  if (out.length < 3) out.push({ k: 'rest' });
  return out;
}
/** 選擇第 i 個強化 */
export function choose(s: RogueState, i: number): boolean {
  const c = s.choice?.[i];
  if (!c || s.over) return false;
  if (c.k === 'skill') s.skills[c.id] = c.lv;
  else if (c.k === 'perk') { s.perks[c.id] = c.lv; if (c.id === 'vital') s.hp = Math.min(rMaxHp(s), s.hp + PERKS.vital.v); }
  else s.hp = Math.min(rMaxHp(s), s.hp + rMaxHp(s) * 0.4);
  s.pend = Math.max(0, s.pend - 1); s.choice = s.pend ? draw(s) : null; s.safe = Math.max(s.safe, 0.6);
  return true;
}
/** 重抽三個強化；開場的攻擊技不能重抽 */
export function reroll(s: RogueState): boolean {
  if (!s.choice || !s.rerolls || !s.pend) return false;
  s.rerolls--; s.choice = draw(s);
  return true;
}
export interface RInput { x: number; z: number; dash?: boolean }
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 推進一小步（建議不超過 0.05 秒） */
export function stepRogue(s: RogueState, dt: number, inp: RInput): Fx[] {
  const fx: Fx[] = [];
  if (s.over || s.choice) return fx;
  const d = R_DIFFS[s.diff];
  s.t += dt; s.safe = Math.max(0, s.safe - dt); s.dashCd = Math.max(0, s.dashCd - dt);
  // 移動與閃避
  const l = Math.hypot(inp.x, inp.z);
  if (l > 0.01) s.dir = Math.atan2(inp.x, inp.z);
  if (inp.dash && !s.dashCd) { s.dash = DASH_TIME; s.dashCd = DASH_CD; s.ddx = Math.sin(s.dir); s.ddz = Math.cos(s.dir); s.safe = Math.max(s.safe, DASH_TIME + 0.1); fx.push({ k: 'dash' }); }
  if (s.dash > 0) { s.dash -= dt; s.x += s.ddx * 17 * dt; s.z += s.ddz * 17 * dt; } else if (l > 0.01) { const v = rSpeed(s) * Math.min(1, l) / l; s.x += inp.x * v * dt; s.z += inp.z * v * dt; }
  const far = Math.hypot(s.x, s.z); if (far > R_ARENA - 0.6) { s.x *= (R_ARENA - 0.6) / far; s.z *= (R_ARENA - 0.6) / far; }
  s.hp = Math.min(rMaxHp(s), s.hp + perk(s, 'regen') * dt);
  spawn(s, dt, d, fx);
  attack(s, dt, fx);
  fly(s, dt, fx);
  for (const f of s.foes) moveFoe(s, f, dt, fx);
  apart(s);
  reap(s, fx);
  gather(s, dt, fx);
  if (s.hp <= 0) { s.hp = 0; s.over = 'lost'; fx.push({ k: 'dead' }); }
  return fx;
}
const isDone = (s: RogueState) => s.bosses >= R_BOSSES.length;
/** 出生在玩家周圍、場地之內 */
function place(s: RogueState): [number, number] {
  for (let i = 0; i < 8; i++) { const a = s.roll() * Math.PI * 2, r = 13 + s.roll() * 3, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r; if (Math.hypot(x, z) < R_ARENA - 1) return [x, z]; }
  const k = Math.hypot(s.x, s.z) || 1; return [-s.x / k * (R_ARENA - 8), -s.z / k * (R_ARENA - 8)];
}
const foe = (s: RogueState, t: EnemyType, o: Partial<RFoe>): RFoe => { const [x, z] = place(s); return { id: s.next++, t, x, z, hp: 1, max: 1, dmg: 1, speed: 1, r: 0.5, xp: 1, boss: false, shoot: false, hit: 0, fire: 0, axe: 0, slow: 0, act: '', until: 0, dir: 0, n: 0, ...o }; };
function spawn(s: RogueState, dt: number, d: (typeof R_DIFFS)[RogueDiff], fx: Fx[]) {
  // 首領依時間出場；前一隻還活著也會照樣出現
  const came = s.bosses + s.foes.filter((f) => f.boss).length;
  if (came < R_BOSSES.length && s.t >= R_BOSS_AT[came]) {
    const b = BOSS[came], hp = b.hp * d.hp;
    s.foes.push(foe(s, R_BOSSES[came], { hp, max: hp, dmg: b.dmg * d.dmg, speed: 2.5, r: 1.1, xp: b.xp, boss: true, fire: s.t + 3 }));
    fx.push({ k: 'boss', t: R_BOSSES[came] });
  }
  s.spawn -= dt;
  // 最後一隻首領出場後，小怪減少但不會停
  const last = came >= R_BOSSES.length, cap = last ? 24 : R_CAP;
  if (s.spawn > 0 || s.foes.length >= cap) return;
  const m = s.t / 60; s.spawn = 1.1 / (1 + m * 0.12);
  // 遠程敵人同時最多 R_SHOOTERS 隻，近戰技能才不會被圍射
  const n = Math.round((1.5 + m * 0.55) * d.count * (last ? 0.5 : 1)), guns = s.foes.filter((f) => f.shoot).length, list = HORDE.filter((k) => s.t >= k.from && !(k.shoot && guns >= R_SHOOTERS)), sum = list.reduce((a, k) => a + k.w, 0), grow = (0.8 + m * 0.14 + m * m * 0.05) * d.hp;
  for (let i = 0; i < n && s.foes.length < cap; i++) {
    let r = s.roll() * sum; const k = list.find((o) => (r -= o.w) < 0) ?? list[0], hp = k.hp * grow;
    s.foes.push(foe(s, k.t, { hp, max: hp, dmg: k.dmg * 0.75 * d.dmg * (1 + m * 0.06), speed: k.speed * (0.9 + s.roll() * 0.2), r: k.r, xp: k.xp, shoot: !!k.shoot, fire: s.t + 1 + s.roll() * 2 }));
  }
}
function strike(s: RogueState, f: RFoe, dmg: number, fx: Fx[]) {
  if (f.hp <= 0) return;
  const crit = s.roll() < perk(s, 'crit');
  f.hp -= dmg * (crit ? 2 : 1); fx.push({ k: 'hit', id: f.id, crit });
}
const near = (s: RogueState, r: number) => s.foes.filter((f) => f.hp > 0 && dist(f, s) < r).sort((a, b) => dist(a, s) - dist(b, s));
/** 迴旋斧與寒霜的半徑，畫面也用 */
export const axeR = (area: number) => 2.3 * area, frostR = (area: number) => 2.7 * area;
export const axeAt = (s: RogueState, i: number, n: number, area: number): [number, number] => { const a = s.spin + i / n * Math.PI * 2; return [s.x + Math.sin(a) * axeR(area), s.z + Math.cos(a) * axeR(area)]; };
function attack(s: RogueState, dt: number, fx: Fx[]) {
  s.spin += dt * 3.4;
  for (const id of SKILL_IDS) {
    const lv = s.skills[id]; if (!lv) continue;
    const st = skillStats(s, id, lv);
    if (id === 'axe') {
      const at = Array.from({ length: st.n }, (_, i) => axeAt(s, i, st.n, st.area));
      for (const f of s.foes) if (f.axe <= s.t && at.some(([x, z]) => Math.hypot(f.x - x, f.z - z) < f.r + 0.6)) { f.axe = s.t + st.cd; strike(s, f, st.dmg, fx); push(f, s, 0.35); }
      continue;
    }
    if ((s.cool[id] = (s.cool[id] ?? 0) - dt) > 0) continue;
    if (id === 'frost') { s.cool[id] = st.cd; for (const f of near(s, frostR(st.area) + 0.4)) { strike(s, f, st.dmg, fx); f.slow = s.t + 0.7; } continue; }
    const list = near(s, id === 'shot' ? 7 : id === 'slash' ? 3.4 * st.area : 13);
    if (!list.length) { s.cool[id] = 0; continue; }
    s.cool[id] = st.cd; fx.push({ k: 'fire', id });
    const aim = Math.atan2(list[0].x - s.x, list[0].z - s.z);
    if (id === 'slash') {
      const r = 2.9 * st.area;
      for (let i = 0; i < st.n; i++) {
        const dir = aim + i * Math.PI * 2 / st.n; fx.push({ k: 'slash', x: s.x, z: s.z, r, dir });
        for (const f of near(s, r + 0.6)) { const a = Math.atan2(f.x - s.x, f.z - s.z) - dir; if (Math.cos(a) > 0.35) { strike(s, f, st.dmg, fx); push(f, s, 0.5); } }
      }
    } else if (id === 'bolt') {
      for (let i = 0; i < st.n; i++) { const f = list[Math.floor(s.roll() * list.length)], r = 1.3 * st.area, { x, z } = f; fx.push({ k: 'bolt', x, z, r }); for (const o of s.foes) if (dist(o, { x, z }) < r + o.r) strike(s, o, st.dmg, fx); }
    } else for (let i = 0; i < st.n; i++) {
      const wide = id === 'shot' ? 0.13 : 0.16, v = id === 'knife' ? 17 : id === 'shot' ? 15 : 9;
      // 火球分別瞄準不同敵人，其餘以扇形散開
      const t = list[i % list.length], a = id === 'fire' ? Math.atan2(t.x - s.x, t.z - s.z) : aim + (i - (st.n - 1) / 2) * wide;
      s.shots.push({ id: s.next++, k: id, x: s.x, z: s.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, life: id === 'shot' ? 0.5 * st.area : 1.3, dmg: st.dmg, pierce: st.pierce, area: st.area, hits: [] });
    }
  }
}
/** 推離玩家；首領推不動 */
function push(f: RFoe, from: { x: number; z: number }, k: number) { if (f.boss) return; const l = dist(f, from) || 1; f.x += (f.x - from.x) / l * k; f.z += (f.z - from.z) / l * k; }
function hurt(s: RogueState, dmg: number, fx: Fx[]) {
  if (s.safe > 0) return;
  s.hp -= dmg * (1 - perk(s, 'armor')); s.safe = 0.35; fx.push({ k: 'hurt' });
}
function fly(s: RogueState, dt: number, fx: Fx[]) {
  for (const b of s.shots) {
    b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
    if (b.k === 'foe') { if (dist(b, s) < 0.55) { hurt(s, b.dmg, fx); b.life = 0; } continue; }
    const hit = s.foes.find((f) => f.hp > 0 && !b.hits.includes(f.id) && dist(f, b) < f.r + 0.3);
    if (b.k === 'fire') {
      if (hit || b.life <= 0) { const r = 2.1 * b.area; fx.push({ k: 'boom', x: b.x, z: b.z, r }); for (const f of s.foes) if (dist(f, b) < r + f.r) strike(s, f, b.dmg, fx); b.life = 0; }
    } else if (hit) { strike(s, hit, b.dmg, fx); push(hit, s, 0.15); b.hits.push(hit.id); if (b.pierce-- <= 0) b.life = 0; }
  }
  s.shots = s.shots.filter((b) => b.life > 0);
}
const bullet = (s: RogueState, f: RFoe, a: number, v: number, dmg: number): RShot => ({ id: s.next++, k: 'foe', x: f.x, z: f.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v, life: 3, dmg, pierce: 0, area: 1, hits: [] });
/** 首領重擊的範圍 */
export const SLAM_R = 4.2;
function moveFoe(s: RogueState, f: RFoe, dt: number, fx: Fx[]) {
  const dx = s.x - f.x, dz = s.z - f.z, l = Math.hypot(dx, dz) || 1, v = f.speed * (f.slow > s.t ? (f.boss ? 0.85 : 0.65) : 1);
  if (f.boss) {
    if (!f.act && s.t >= f.fire) {
      // 三招輪流：貼近時重擊、中距離彈幕、遠距離衝撞
      f.act = (['slam', 'volley', 'charge'] as const)[f.n++ % 3]; f.until = s.t + (f.act === 'volley' ? 0.7 : 0.95); f.dir = Math.atan2(dx, dz);
      fx.push({ k: 'warn', x: f.x, z: f.z, r: f.act === 'slam' ? SLAM_R : f.act === 'charge' ? 1.6 : 1.3, t: f.until - s.t });
    }
    if (f.act && s.t < f.until) return;
    if (f.act === 'slam') { fx.push({ k: 'slam', x: f.x, z: f.z, r: SLAM_R }); if (l < SLAM_R + 0.3) hurt(s, f.dmg * 1.3, fx); }
    if (f.act === 'volley') { const n = 12; for (let i = 0; i < n; i++) s.shots.push(bullet(s, f, f.dir + i / n * Math.PI * 2, 6, f.dmg * 0.7)); }
    if (f.act === 'charge') {
      if (s.t < f.until + 0.55) { f.x += Math.sin(f.dir) * 14 * dt; f.z += Math.cos(f.dir) * 14 * dt; const k = Math.hypot(f.x, f.z); if (k > R_ARENA - 1) { f.x *= (R_ARENA - 1) / k; f.z *= (R_ARENA - 1) / k; } if (dist(f, s) < f.r + 0.6) hurt(s, f.dmg * 1.3, fx); return; }
    }
    if (f.act) { f.act = ''; f.fire = s.t + (f.hp < f.max / 2 ? 1.9 : 2.8); }
  } else if (f.shoot && l < 9 && s.t >= f.fire) { f.fire = s.t + 3.2; s.shots.push(bullet(s, f, Math.atan2(dx, dz), 5, f.dmg * 0.8)); }
  if (l > f.r + 0.35 && !(f.shoot && l < 4)) { f.x += dx / l * v * dt; f.z += dz / l * v * dt; }
  if (l < f.r + 0.65 && s.t >= f.hit) { f.hit = s.t + 0.9; hurt(s, f.dmg, fx); }
}
/** 敵人之間互相推開，不會全部疊在一起 */
function apart(s: RogueState) {
  for (let i = 0; i < s.foes.length; i++) for (let j = i + 1; j < s.foes.length; j++) {
    const a = s.foes[i], b = s.foes[j], dx = b.x - a.x, dz = b.z - a.z, m = (a.r + b.r) * 0.9, l = Math.hypot(dx, dz);
    if (l >= m || l < 1e-6) continue;
    const k = (m - l) / l / 2, ka = a.boss ? 0 : b.boss ? 2 : 1, kb = b.boss ? 0 : a.boss ? 2 : 1;
    a.x -= dx * k * ka; a.z -= dz * k * ka; b.x += dx * k * kb; b.z += dz * k * kb;
  }
}
function reap(s: RogueState, fx: Fx[]) {
  for (const f of s.foes) {
    if (f.hp > 0) continue;
    s.kills++; s.hp = Math.min(rMaxHp(s), s.hp + perk(s, 'leech'));
    if (f.boss) { s.bosses++; s.heals.push({ id: s.next++, x: f.x, z: f.z }); for (const g of s.gems) g.pull = true; if (isDone(s)) { s.over = 'won'; fx.push({ k: 'win' }); } } else if (s.roll() < 0.008) s.heals.push({ id: s.next++, x: f.x, z: f.z });
    // 掉落過多時併入現有的經驗結晶
    if (f.xp) { if (s.gems.length < 120) s.gems.push({ id: s.next++, x: f.x, z: f.z, xp: f.xp, pull: false }); else s.gems[Math.floor(s.roll() * s.gems.length)].xp += f.xp; }
  }
  s.foes = s.foes.filter((f) => f.hp > 0);
}
function gather(s: RogueState, dt: number, fx: Fx[]) {
  const reach = 2.2 * (1 + perk(s, 'magnet')); let got = 0;
  for (const g of s.gems) {
    const l = dist(g, s); if (l < reach) g.pull = true;
    if (g.pull) { const k = Math.min(1, 13 * dt / (l || 1)); g.x += (s.x - g.x) * k; g.z += (s.z - g.z) * k; if (l < 0.6) { got += g.xp; g.xp = 0; } }
  }
  if (got) { s.gems = s.gems.filter((g) => g.xp > 0); s.xp += got * (1 + perk(s, 'wise')); fx.push({ k: 'gem' }); }
  const n = s.heals.length; s.heals = s.heals.filter((h) => dist(h, s) > 1); if (s.heals.length < n) { s.hp = Math.min(rMaxHp(s), s.hp + rMaxHp(s) * 0.3); fx.push({ k: 'heal' }); }
  if (s.over) return;
  while (s.xp >= needXp(s.lv)) { s.xp -= needXp(s.lv); s.lv++; s.pend++; }
  if (s.pend) { s.choice = draw(s); fx.push({ k: 'level' }); }
}

// ---------- 評分與獎勵 ----------
export type RGrade = 'S' | 'A' | 'B' | 'C' | 'F';
/** 打倒的首領數決定評級：4 隻為 S */
export const gradeRogue = (s: Pick<RogueState, 'bosses'>): RGrade => (['F', 'C', 'B', 'A', 'S'] as const)[Math.min(4, s.bosses)];
export const scoreRogue = (s: Pick<RogueState, 't' | 'kills' | 'bosses' | 'over'>) => Math.floor(s.t) + s.kills + s.bosses * 200 + (s.over === 'won' ? 500 : 0);
export interface RReward { xp: number; items: [ItemId, number][] }
export const R_REWARDS: Record<RogueDiff, Record<Exclude<RGrade, 'F'>, RReward>> = {
  normal: { S: { xp: 260, items: [['token', 28], ['medkit', 2], ['parts', 5], ['blueprint', 1]] }, A: { xp: 190, items: [['token', 18], ['medkit', 1], ['parts', 3]] }, B: { xp: 120, items: [['token', 11], ['bandage', 4], ['parts', 2]] }, C: { xp: 60, items: [['token', 5], ['bandage', 2]] } },
  hard: { S: { xp: 420, items: [['token', 45], ['skill_book', 1], ['blueprint', 2], ['parts', 7]] }, A: { xp: 300, items: [['token', 30], ['medkit', 2], ['blueprint', 1], ['parts', 5]] }, B: { xp: 200, items: [['token', 18], ['medkit', 1], ['parts', 3]] }, C: { xp: 90, items: [['token', 8], ['bandage', 3]] } },
  hell: { S: { xp: 650, items: [['token', 70], ['skill_book', 2], ['blueprint', 3], ['ruby2', 1]] }, A: { xp: 470, items: [['token', 45], ['skill_book', 1], ['blueprint', 2], ['parts', 7]] }, B: { xp: 300, items: [['token', 27], ['medkit', 2], ['parts', 5]] }, C: { xp: 130, items: [['token', 12], ['medkit', 1]] } },
};
export interface RogueRecord { best: Partial<Record<RogueDiff, number>>; day: Partial<Record<RogueDiff, number>> }
const dayOf = (t: number) => Math.floor(t / 1440);
export const rogueClaimed = (s: SaveData, d: RogueDiff) => s.rogue?.day[d] === dayOf(s.time);
/** 記錄最佳分數；有進步時回傳 true */
export function recordRogue(s: SaveData, d: RogueDiff, score: number): boolean {
  const r = (s.rogue ??= { best: {}, day: {} });
  if (score <= (r.best[d] ?? 0)) return false;
  r.best[d] = score; return true;
}
export function claimRogue(s: SaveData, d: RogueDiff, g: RGrade): { reward: RReward; left: Slot[] } | string {
  if (g === 'F') return '打倒第一隻首領才有獎勵';
  if (rogueClaimed(s, d)) return '今天已領過這個難度的獎勵';
  (s.rogue ??= { best: {}, day: {} }).day[d] = dayOf(s.time);
  const reward = R_REWARDS[d][g], left: Slot[] = [];
  for (const [id, n] of reward.items) { const k = giveItem(s, id, n); if (k) left.push(newStack(id, k)); }
  return { reward, left };
}
export const validRogue = (x: unknown) => { const r = x as RogueRecord; return typeof r === 'object' && r !== null && [r.best, r.day].every((o) => typeof o === 'object' && o !== null && !Array.isArray(o) && Object.entries(o).every(([k, n]) => Object.hasOwn(R_DIFFS, k) && Number.isInteger(n) && (n as number) >= 0)); };

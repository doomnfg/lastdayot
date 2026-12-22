// 特殊地圖「防衛戰」：純規則模擬，不依賴畫面，方便測試平衡
import { addItem, newStack } from './inventory.ts';
import type { Slot } from './inventory.ts';
import type { ItemId } from './items.ts';
import { dayOf } from './rules.ts';
import type { SaveData } from './save.ts';

export type Diff = 'easy' | 'normal' | 'hard';
export type TowerType = 'bolt' | 'gun' | 'mortar' | 'glue';
export type FoeType = 'walker' | 'runner' | 'bloater' | 'brute';
export type Grade = 'S' | 'A' | 'B' | 'C' | 'F';
export const COLS = 16, ROWS = 9;
export const BASE_HP = 20;
/** 兩波之間的準備秒數 */
export const REST = 12;

export interface DiffDef { name: string; waves: number; gold: number; hp: number; desc: string; path: [number, number][] }
/** path 以格為單位，敵人從第一點走到最後一點（基地） */
export const DIFFS: Record<Diff, DiffDef> = {
  easy: { name: '簡單', waves: 8, gold: 220, hp: 0.85, desc: '8 波，路線長，敵人較弱', path: [[-1, 1], [13, 1], [13, 4], [2, 4], [2, 7], [14, 7]] },
  normal: { name: '普通', waves: 12, gold: 200, hp: 1.1, desc: '12 波，路線中等', path: [[-1, 1], [4, 1], [4, 7], [9, 7], [9, 2], [14, 2], [14, 6]] },
  hard: { name: '困難', waves: 16, gold: 200, hp: 1.35, desc: '16 波，路線短，敵人強悍', path: [[-1, 4], [5, 4], [5, 1], [10, 1], [10, 6], [14, 6]] },
};
export const DIFF_IDS = Object.keys(DIFFS) as Diff[];
export interface TowerDef { name: string; icon: string; cost: number; dmg: number; cd: number; range: number; splash?: number; slow?: number; desc: string }
export const TOWERS: Record<TowerType, TowerDef> = {
  bolt: { name: '弩箭塔', icon: '🏹', cost: 50, dmg: 13, cd: 0.7, range: 2.8, desc: '便宜可靠的單體攻擊' },
  gun: { name: '機槍塔', icon: '🔫', cost: 95, dmg: 7, cd: 0.17, range: 2.4, desc: '射速快，對付首領與奔跑者' },
  mortar: { name: '迫擊砲塔', icon: '💥', cost: 130, dmg: 34, cd: 2, range: 3.8, splash: 1.1, desc: '射程遠，傷害一片敵人' },
  glue: { name: '黏膠塔', icon: '🟡', cost: 70, dmg: 2, cd: 0.6, range: 2.4, slow: 0.5, desc: '讓敵人減速 50%' },
};
export const TOWER_IDS = Object.keys(TOWERS) as TowerType[];
export const MAX_LV = 3;
export interface FoeDef { name: string; hp: number; speed: number; gold: number; leak: number }
export const FOES: Record<FoeType, FoeDef> = {
  walker: { name: '遊蕩者', hp: 42, speed: 1, gold: 7, leak: 1 },
  runner: { name: '奔跑者', hp: 30, speed: 1.9, gold: 7, leak: 1 },
  bloater: { name: '嘔吐者', hp: 130, speed: 0.75, gold: 14, leak: 2 },
  brute: { name: '巨屍', hp: 620, speed: 0.6, gold: 70, leak: 6 },
};
export interface Foe { id: number; t: FoeType; w: number; d: number; hp: number; max: number; slow: number }
export interface Tower { id: number; t: TowerType; x: number; z: number; lv: number; cd: number; spent: number }
export interface Shot { from: Tower; to: Foe; x: number; z: number }
export interface TdState {
  diff: Diff; gold: number; hp: number; wave: number; rest: number; early: number; next: number; clock: number;
  foes: Foe[]; towers: Tower[]; queue: { t: FoeType; at: number }[]; over: 'won' | 'lost' | null;
}
export const newTd = (diff: Diff): TdState => ({ diff, gold: DIFFS[diff].gold, hp: BASE_HP, wave: 0, rest: 0, early: 0, next: 1, clock: 0, foes: [], towers: [], queue: [], over: null });

// ---------- 路線 ----------
export const pathLength = (diff: Diff) => DIFFS[diff].path.slice(1).reduce((a, p, i) => a + Math.abs(p[0] - DIFFS[diff].path[i][0]) + Math.abs(p[1] - DIFFS[diff].path[i][1]), 0);
/** 走了 d 格之後的位置與方向 */
export function pointAt(diff: Diff, d: number): { x: number; z: number; dx: number; dz: number } {
  const path = DIFFS[diff].path;
  let dx = 0, dz = 0;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], len = Math.abs(bx - ax) + Math.abs(bz - az);
    dx = Math.sign(bx - ax); dz = Math.sign(bz - az);
    if (d <= len) return { x: ax + dx * d, z: az + dz * d, dx, dz };
    d -= len;
  }
  const [x, z] = path.at(-1)!;
  return { x, z, dx, dz };
}
export function pathCells(diff: Diff): Set<string> {
  const out = new Set<string>();
  for (let d = 0, n = pathLength(diff); d <= n; d++) { const p = pointAt(diff, d); out.add(`${p.x},${p.z}`); }
  return out;
}

// ---------- 塔 ----------
export const towerStats = (t: TowerType, lv: number) => { const d = TOWERS[t]; return { ...d, dmg: d.dmg * 1.7 ** (lv - 1), range: d.range + (lv - 1) * 0.3, slow: d.slow && d.slow + (lv - 1) * 0.08 }; };
export const upgradeCost = (w: Tower) => Math.round(TOWERS[w.t].cost * (w.lv === 1 ? 0.9 : 1.5));
export const sellValue = (w: Tower) => Math.floor(w.spent * 0.7);
export function canPlace(s: TdState, x: number, z: number): boolean {
  return Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < COLS && z < ROWS && !pathCells(s.diff).has(`${x},${z}`) && !s.towers.some((w) => w.x === x && w.z === z);
}
export function placeTower(s: TdState, t: TowerType, x: number, z: number): Tower | string {
  if (s.over) return '戰鬥已結束';
  if (!canPlace(s, x, z)) return '這裡不能蓋塔';
  if (s.gold < TOWERS[t].cost) return '資金不足';
  const w: Tower = { id: s.next++, t, x, z, lv: 1, cd: 0, spent: TOWERS[t].cost };
  s.gold -= w.spent; s.towers.push(w);
  return w;
}
export function upgradeTower(s: TdState, w: Tower): string | null {
  if (w.lv >= MAX_LV) return '已是最高等級';
  const c = upgradeCost(w);
  if (s.gold < c) return '資金不足';
  s.gold -= c; w.spent += c; w.lv++;
  return null;
}
export function sellTower(s: TdState, w: Tower) { s.gold += sellValue(w); s.towers.splice(s.towers.indexOf(w), 1); }

// ---------- 波次 ----------
/** 第 n 波（從 1 起）的敵人順序 */
export function waveOf(diff: Diff, n: number): FoeType[] {
  const out: FoeType[] = [];
  for (let i = 0; i < 5 + Math.floor(n * 1.6); i++) out.push(n >= 3 && i % 4 === 3 ? 'bloater' : n >= 2 && i % 3 === 1 ? 'runner' : 'walker');
  if (n % 4 === 0) for (let i = 0; i < Math.ceil(n / 8); i++) out.push('brute');
  if (n === DIFFS[diff].waves) out.push('brute');
  return out;
}
export const foeHp = (diff: Diff, t: FoeType, n: number) => Math.round(FOES[t].hp * DIFFS[diff].hp * (1 + (n - 1) * 0.17 + (n - 1) ** 2 * 0.012));
export const canStart = (s: TdState) => !s.over && !s.queue.length && s.wave < DIFFS[s.diff].waves;
/** 開始下一波；在倒數結束前主動開始算提前，加分並獲得獎金 */
export function startWave(s: TdState, byPlayer = true): boolean {
  if (!canStart(s)) return false;
  if (byPlayer && s.wave > 0) { s.early++; s.gold += 10 + Math.round(s.rest); }
  s.wave++; s.rest = 0;
  const gap = Math.max(0.45, 1 - s.wave * 0.035);
  s.queue = waveOf(s.diff, s.wave).map((t, i) => ({ t, at: s.clock + 0.4 + i * gap }));
  return true;
}
/** 已完全擊退的波數 */
export const cleared = (s: TdState) => Math.max(0, Math.min(s.queue.length ? s.wave - 1 : s.wave, ...s.foes.map((f) => f.w - 1)));

/** 推進時間；回傳這段期間的射擊，供畫面表現 */
export function stepTd(s: TdState, dt: number): Shot[] {
  const shots: Shot[] = [];
  if (s.over) return shots;
  s.clock += dt;
  while (s.queue.length && s.queue[0].at <= s.clock) {
    const { t } = s.queue.shift()!, hp = foeHp(s.diff, t, s.wave);
    s.foes.push({ id: s.next++, t, w: s.wave, d: 0, hp, max: hp, slow: 0 });
  }
  const end = pathLength(s.diff);
  for (const f of s.foes) { f.d += FOES[f.t].speed * dt * (1 - f.slow); f.slow = Math.max(0, f.slow - dt * 0.45); }
  for (const f of s.foes) if (f.d >= end) s.hp = Math.max(0, s.hp - FOES[f.t].leak);
  s.foes = s.foes.filter((f) => f.d < end);
  if (!s.hp) { s.over = 'lost'; return shots; }
  const pos = new Map(s.foes.map((f) => [f, pointAt(s.diff, f.d)]));
  for (const w of s.towers) {
    w.cd -= dt;
    if (w.cd > 0) continue;
    const st = towerStats(w.t, w.lv), near = s.foes.filter((f) => f.hp > 0 && Math.hypot(pos.get(f)!.x - w.x, pos.get(f)!.z - w.z) <= st.range);
    if (!near.length) { w.cd = 0; continue; }
    // 打最接近基地的敵人；黏膠塔優先找還沒減速的
    const to = near.reduce((a, b) => (st.slow && (a.slow > 0.2) !== (b.slow > 0.2) ? (a.slow > 0.2 ? b : a) : b.d > a.d ? b : a)), p = pos.get(to)!;
    w.cd = st.cd;
    shots.push({ from: w, to, x: p.x, z: p.z });
    for (const f of st.splash ? s.foes.filter((o) => Math.hypot(pos.get(o)!.x - p.x, pos.get(o)!.z - p.z) <= st.splash!) : [to]) {
      f.hp -= st.dmg;
      if (st.slow) f.slow = Math.max(f.slow, st.slow * (f.t === 'brute' ? 0.5 : 1));
    }
  }
  for (const f of s.foes) if (f.hp <= 0) s.gold += FOES[f.t].gold;
  s.foes = s.foes.filter((f) => f.hp > 0);
  if (!s.foes.length && !s.queue.length && s.wave) {
    if (s.wave >= DIFFS[s.diff].waves) s.over = 'won';
    else if (!s.rest) { s.rest = REST; s.gold += 20 + s.wave * 4; } // 清空一波的獎金
    else if ((s.rest -= dt) <= 0) startWave(s, false);
  }
  return shots;
}

// ---------- 評分與獎勵 ----------
export interface Score { total: number; waves: number; base: number; speed: number; grade: Grade }
export function scoreTd(s: TdState): Score {
  const n = DIFFS[s.diff].waves, waves = Math.round(cleared(s) / n * 60), base = s.over === 'won' ? Math.round(s.hp / BASE_HP * 30) : 0, speed = Math.round(s.early / (n - 1) * 10);
  const total = waves + base + (s.over === 'won' ? speed : 0);
  return { total, waves, base, speed: s.over === 'won' ? speed : 0, grade: gradeOf(total) };
}
export const gradeOf = (n: number): Grade => (n >= 95 ? 'S' : n >= 84 ? 'A' : n >= 65 ? 'B' : n >= 30 ? 'C' : 'F');
export interface TdReward { xp: number; items: [ItemId, number][] }
export const TD_REWARDS: Record<Diff, Record<Exclude<Grade, 'F'>, TdReward>> = {
  easy: {
    S: { xp: 120, items: [['token', 12], ['bandage', 4], ['iron_bar', 6], ['nails', 20]] }, A: { xp: 90, items: [['token', 8], ['bandage', 3], ['iron_bar', 4]] },
    B: { xp: 60, items: [['token', 5], ['bandage', 2]] }, C: { xp: 30, items: [['token', 2], ['canned', 1]] },
  },
  normal: {
    S: { xp: 260, items: [['token', 25], ['medkit', 2], ['parts', 5], ['ammo_9mm', 40]] }, A: { xp: 190, items: [['token', 17], ['medkit', 1], ['parts', 3], ['ammo_9mm', 25]] },
    B: { xp: 130, items: [['token', 10], ['medkit', 1], ['parts', 2]] }, C: { xp: 60, items: [['token', 5], ['bandage', 2]] },
  },
  hard: {
    S: { xp: 520, items: [['token', 50], ['skill_book', 1], ['adrenaline', 2], ['parts', 8], ['ammo_rifle', 20]] }, A: { xp: 380, items: [['token', 34], ['skill_book', 1], ['parts', 6], ['ammo_rifle', 12]] },
    B: { xp: 260, items: [['token', 20], ['adrenaline', 1], ['parts', 4]] }, C: { xp: 110, items: [['token', 9], ['medkit', 1]] },
  },
};
/** best：各難度最高分；day：各難度上次領獎的日子 */
export interface TdRecord { best: Partial<Record<Diff, number>>; day: Partial<Record<Diff, number>> }
export const TD_TRAVEL = { minutes: 90, food: 6, water: 8 };
export const tdClaimed = (s: SaveData, diff: Diff) => s.td.day[diff] === dayOf(s.time);
export function recordTd(s: SaveData, diff: Diff, total: number): boolean {
  if (total <= (s.td.best[diff] ?? 0)) return false;
  s.td.best[diff] = total;
  return true;
}
/** 領獎：每種難度每天一次。背包放不下的部分以 left 回傳，由呼叫端放在地上 */
export function claimTd(s: SaveData, diff: Diff, grade: Grade): { reward: TdReward; left: Slot[] } | string {
  if (grade === 'F') return '評分未達標，沒有獎勵';
  if (tdClaimed(s, diff)) return '今天已領過這個難度的獎勵';
  const reward = TD_REWARDS[diff][grade], left: Slot[] = [];
  s.td.day[diff] = dayOf(s.time);
  for (const [id, n] of reward.items) { const k = addItem(s.inv, id, n); if (k) left.push(newStack(id, k)); }
  return { reward, left };
}

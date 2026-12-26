import { expect, test } from 'vitest';
import { artOf, BRANCHES, chooseBranch, RISE } from '../shared/branch.ts';
import { bestOf, dpsOf, lastFight, noteFight, NOTES, shares } from '../shared/fights.ts';
import type { FightNote } from '../shared/fights.ts';
import { chooseJob } from '../shared/job.ts';
import type { MysteryId } from '../shared/job.ts';
import { CAR, CAR_IDS, CAR_MAX, carGun, CARS, rideWave, ROUTE_IDS, ROUTES, routesAfter } from '../shared/modes.ts';
import { PHASES, TURN } from '../shared/phase.ts';
import { HEAT, heatLeft, warmUp } from '../shared/power.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';
import { BOSSES, figureRank, polish, toggleFigure } from '../shared/shelf.ts';
import { finishAt, paceOf, SEASON_DAYS, seasonAt } from '../shared/weather.ts';
import { ENEMIES } from '../shared/zones.ts';

test('每個首領都有第二階段，招式名稱不重複', () => {
  expect(Object.keys(PHASES).sort()).toEqual([...BOSSES].sort()); expect(TURN.at).toBe(0.5);
  const names = Object.values(PHASES).map((p) => p.move.name); expect(new Set(names).size).toBe(names.length);
  for (const p of Object.values(PHASES)) { expect(['star', 'march', 'cage']).toContain(p.move.k); expect(p.move.wind).toBeGreaterThanOrEqual(0.7); }
});
const note = (sec: number, o: Partial<FightNote> = {}): FightNote => ({ t: 'titan', win: true, sec, dmg: 1000, hurts: 2, taken: 30, lv: 10, wp: 'iron_sword', src: [['鐵劍', 1000, 9]], day: 3, full: true, ...o });
test('戰鬥統計：占比合併、最快紀錄只看完整的勝利、筆數有上限且通過存檔檢查', () => {
  const l = shares(new Map(Array.from({ length: 9 }, (_, i) => [`招${i}`, { n: 100 - i, hits: 1 }]))); expect(l).toHaveLength(NOTES.src); expect(l.at(-1)![0]).toBe('其他'); expect(l.reduce((a, x) => a + x[1], 0)).toBe(864);
  const s = newSave(); expect(noteFight(s, note(60))).toBe(true); expect(noteFight(s, note(80))).toBe(false); expect(noteFight(s, note(20, { full: false }))).toBe(false); expect(noteFight(s, note(20, { win: false }))).toBe(false); expect(bestOf(s, 'titan')).toBe(60);
  const n = note(40); expect(noteFight(s, n)).toBe(true); expect(lastFight(s, n)!.sec).toBe(80); expect(dpsOf(n)).toBe(25);
  for (let i = 0; i < 20; i++) noteFight(s, note(99)); expect(s.fights).toHaveLength(NOTES.keep); expect(validateSave(s)).toBeNull();
  s.fights![0].src = [['<b>', 1, 1]]; expect(validateSave(s)).not.toBeNull();
});
test('收藏架只能擺打倒過的首領，擊倒愈多質地愈好', () => {
  const s = newSave(), b: Building = { id: 9, t: 'boss_shelf', x: 0, z: 0, dir: 0, tier: 0, hp: 50 }; s.builds.push(b);
  expect(toggleFigure(s, b, 'titan')).toMatch('還沒打倒'); s.codex.kills.titan = 1; expect(toggleFigure(s, b, 'titan')).toBeNull(); expect(b.who).toEqual([['titan', 1]]); expect(validateSave(s)).toBeNull();
  s.codex.kills.titan = 10; expect(figureRank(s, 'titan')).toBe(3); expect(polish(s, b)).toBe(true); expect(polish(s, b)).toBe(false); expect(b.who![0][1]).toBe(3);
  for (const t of BOSSES.slice(0, 4)) s.codex.kills[t] = 1; expect(BOSSES.filter((t) => t !== 'titan').slice(0, 3).map((t) => toggleFigure(s, b, t)).at(-1)).toMatch('最多擺');
  b.who = [['walker', 1]]; expect(validateSave(s)).not.toBeNull();
});
test('溫室：通電蓄熱有上限，冬天的菜圃保溫後長得更快', () => {
  const s = newSave(), b: Building = { id: 9, t: 'greenhouse', x: 0, z: 0, dir: 0, tier: 0, hp: 50 }; s.builds.push(b);
  warmUp(s, b, 10); expect(heatLeft(s, b)).toBe(10 * HEAT.gain); warmUp(s, b, 1e5); expect(heatLeft(s, b)).toBe(HEAT.max); expect(validateSave(s)).toBeNull();
  let t = 0; while (seasonAt(t) !== 3) t += 1440; const cold = finishAt(t, 300, paceOf('garden', 'tomato')), warm = finishAt(t, 300, paceOf('garden', 'tomato', t + 1e6)); expect(warm).toBeLessThan(cold); expect(SEASON_DAYS).toBeGreaterThan(0);
  // 保溫到期後回到原本的速度
  const half = finishAt(t, 300, paceOf('garden', 'tomato', t + 30)); expect(half).toBeGreaterThan(warm); expect(half).toBeLessThanOrEqual(cold);
});
test('末日列車：路線不連續重複、敵人各不相同，車廂升級愈來愈強', () => {
  expect(routesAfter(null)).toEqual(ROUTE_IDS); for (const r of ROUTE_IDS) { expect(routesAfter(r)).toHaveLength(2); expect(routesAfter(r)).not.toContain(r); }
  for (const r of ROUTE_IDS) { const p = [...ROUTES[r].pool[0], ...ROUTES[r].pool[1]]; for (const k of p) expect(ENEMIES[k], k).toBeDefined(); expect(rideWave(1, Math.random, r).every((k) => ROUTES[r].pool[0].includes(k))).toBe(true); expect(rideWave(5, () => 0.99, r)[0]).toBe(ROUTES[r].pool[1].at(-1)); }
  expect(rideWave(3, Math.random, 'tunnel').length).toBeGreaterThan(rideWave(3, Math.random, 'snow').length);
  for (const k of CAR_IDS) expect(new Set([1, 2, 3].map((n) => CARS[k].text(n))).size).toBe(3); expect(carGun(3)).toBeGreaterThan(carGun(1)); expect(CAR.tender.save * CAR_MAX).toBeLessThan(1);
});
test('三種神秘職業等級 30 進階，打倒過的首領種類愈多技能愈強', () => {
  for (const [j, b, own] of [['immortal', 'swordlord', 'swords'], ['warlord', 'overking', 'crush'], ['dragoon', 'dragonking', 'breath']] as const) {
    const s = newSave(); s.realm = { next: 0, jobs: [j as MysteryId], clear: {} } as never; s.player.level = 30; expect(chooseJob(s, j)).toBeNull(); s.player.level = 29; expect(chooseBranch(s, b)).toMatch('等級 30'); s.player.level = 30; expect(chooseBranch(s, b)).toBeNull(); expect(validateSave(s)).toBeNull();
    expect(artOf(s, own)).toBeCloseTo(0.2); expect(artOf(s, BRANCHES[b].power)).toBeCloseTo(0.2); expect(artOf(s, 'dash')).toBe(0); s.codex.kills.titan = 3; s.codex.kills.warden = 1; expect(artOf(s, own)).toBeCloseTo(0.2 + 2 * RISE.heir);
  }
});

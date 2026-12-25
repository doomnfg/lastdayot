import { expect, test } from 'vitest';
import { reap, seedOdds, twinOdds } from '../shared/farm.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { runRobots } from '../shared/robot.ts';
import { collectJob } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';
import { learn } from '../shared/skills.ts';
import { buy, offersOf, repRank, shopGoods } from '../shared/village.ts';

const garden = (out: number): Building => ({ id: 1, t: 'garden', x: 4, z: 4, dir: 0, tier: 0, hp: 80, job: { r: 'garden:wheat', left: 0, start: 0, out } });
const farm = (lv = 0, out = 10) => { const s = newSave(), b = garden(out); s.player.level = 20; s.builds = [b]; s.inv.fill(null); for (let i = 0; i < lv; i++) expect(learn(s, 'farmer')).toBeNull(); return { s, b }; };

test('收成一半機率留種；農業專家提高留種率並多收，但不會百分之百', () => {
  expect([seedOdds(farm().s), twinOdds(farm().s)]).toEqual([0.5, 0]); const { s } = farm(5); expect(seedOdds(s)).toBeCloseTo(0.9); expect(twinOdds(s)).toBeCloseTo(0.5); expect(learn(s, 'farmer')).toBe('已達最高級'); expect(validateSave(s)).toBeNull();
  const a = reap(farm().s, 20000), b = reap(s, 20000); expect(a.twin).toBe(0); expect(a.seeds / 20000).toBeCloseTo(0.5, 1); expect(b.seeds / 20000).toBeCloseTo(0.9, 1); expect(b.twin / 20000).toBeCloseTo(0.5, 1);
});
test('自己收成：種子與多收的作物進背包，放不下就進儲物箱；背包全滿時不收也不抽', () => {
  const { s, b } = farm(); expect(collectJob(s, b, () => 0.4)).toEqual({ id: 'wheat', n: 50, seeds: 10 }); expect([count(s.inv, 'wheat'), count(s.inv, 'seeds')]).toEqual([50, 10]);
  const x = farm(5); expect(collectJob(x.s, x.b, () => 0.4)).toEqual({ id: 'wheat', n: 100, seeds: 10, twin: 50 }); expect(x.s.stats.crafted.wheat).toBe(100);
  const n = farm(); expect(collectJob(n.s, n.b, () => 0.99)).toEqual({ id: 'wheat', n: 50 });
  const f = farm(), chest: Building = { id: 2, t: 'chest', x: 6, z: 6, dir: 0, tier: 0, hp: 80, box: Array(20).fill(null) }; f.s.builds.push(chest); f.s.inv = f.s.inv.map(() => newStack('machete')); let rolls = 0;
  expect(collectJob(f.s, f.b, () => { rolls++; return 0; })).toBe('背包已滿'); expect(rolls).toBe(0); expect(f.b.job!.out).toBe(10);
  f.s.inv[0] = null; expect(collectJob(f.s, f.b, () => 0)).toEqual({ id: 'wheat', n: 50, seeds: 10 }); expect(count(chest.box!, 'seeds')).toBe(10);
  const fire = farm(5); fire.b.t = 'campfire'; fire.b.job = { r: 'campfire:cooked_meat', left: 0, start: 0, out: 3 }; expect(collectJob(fire.s, fire.b, () => 0)).toEqual({ id: 'cooked_meat', n: 3 });
});
test('農作機器人也吃農業專家', () => {
  const { s } = farm(5, 2), bot: Building = { id: 3, t: 'robot', x: 5, z: 5, dir: 0, tier: 0, hp: 80, box: Array(5).fill(null), last: s.time }, chest: Building = { id: 2, t: 'chest', x: 6, z: 6, dir: 0, tier: 0, hp: 80, box: Array(20).fill(null) }; s.builds.push(bot, chest);
  runRobots(s, () => 0.4); expect(count(chest.box!, 'wheat')).toBe(20); expect(count(bot.box!, 'seeds')).toBe(1); expect(s.stats.crafted.wheat).toBe(20);
});
test('雜貨店每天固定賣種子，一天 50 顆', () => {
  for (let d = 0; d < 60; d++) for (const lv of [0, 2]) { const l = offersOf('store', d, lv).filter((o) => o.id === 'seeds'); expect(l).toHaveLength(1); expect(l[0].n * l[0].stock).toBe(50); }
  const s = newSave(); s.player.zone = 'village'; s.time = 600; s.inv.fill(null); addItem(s.inv, 'token', 100); const i = shopGoods(s, 'store').findIndex((o) => o.id === 'seeds'); expect(repRank(s)).toBe(0);
  for (let k = 0; k < 5; k++) expect(buy(s, 'store', i)).toBeNull(); expect(buy(s, 'store', i)).toBe('今天賣完了'); expect(count(s.inv, 'seeds')).toBe(50);
});

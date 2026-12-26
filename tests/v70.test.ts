import { newStack as ns70, stowMatches } from '../shared/inventory.ts';
import { expect, it } from 'vitest';
import { reviewFall } from '../shared/fall.ts';
import { addItem, count } from '../shared/inventory.ts';
import { eatMeal, mealBonus } from '../shared/meal.ts';
import { MUT_IDS, mutateOf, MUTS } from '../shared/mutate.ts';
import { runRobots } from '../shared/robot.ts';
import { advanceJob, collectJob, maxFood, useItem } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';
import { weatherAt } from '../shared/weather.ts';

const garden = (id = 9): Building => ({ id, t: 'garden', x: 0, z: 0, dir: 0, tier: 0, hp: 80 });
it('作物突變只在雨雪天發生，雷擊最少見', () => {
  const n = { dew: 0, frost: 0, bolt: 0, none: 0 }; let dry = 0;
  for (let i = 0; i < 6000; i++) { const a = 1440 + i * 97, m = mutateOf(a, a + 240, i % 7); n[m ?? 'none']++; if (weatherAt(a) === 'clear' && weatherAt(a + 240) === 'clear') { dry++; expect(m).toBeNull(); } }
  expect(dry).toBeGreaterThan(1000); expect(n.dew).toBeGreaterThan(n.bolt * 2); expect(n.frost).toBeGreaterThan(50); expect(n.bolt).toBeGreaterThan(5); expect(n.none).toBeGreaterThan(4500);
});
it('離線補算與逐步推進的突變相同，採收後放進背包', () => {
  const run = (step: number) => { const b = garden(); b.job = { r: 'garden:carrot', left: 10, start: 1440 * 22, out: 0 }; for (let t = 1440 * 22; t < 1440 * 34; t += step) advanceJob(b, t); advanceJob(b, 1440 * 34); return b; };
  expect(run(7).job).toEqual(run(99999).job);
  const s = newSave(), b = run(500); s.time = 1440 * 34; b.job!.mut = { dew: 2, bolt: 1 }; s.builds.push(b); expect(validateSave(s)).toBeNull();
  const got = collectJob(s, b); expect(got).toMatchObject({ mut: { dew: 2, bolt: 1 } }); expect(count(s.inv, 'dew_fruit')).toBe(2); expect(count(s.inv, 'bolt_fruit')).toBe(1); expect(b.job?.mut).toBeUndefined();
  const f = newSave(), g = run(500); f.time = s.time; g.job!.mut = { dew: 1 }; f.inv = f.inv.map(() => ({ id: 'hatchet', n: 1, d: 5 })); expect(collectJob(f, g)).toBe('背包已滿'); expect(g.job!.mut).toEqual({ dew: 1 });
});
it('機器人也會收變種果實', () => {
  const s = newSave(), g = garden(50), bot: Building = { id: 51, t: 'robot', x: 1, z: 0, dir: 0, tier: 0, hp: 160, box: Array(5).fill(null), last: s.time };
  g.job = { r: 'garden:carrot', left: 0, start: s.time, out: 1, mut: { frost: 1 } }; s.builds.push(g, bot); runRobots(s);
  const all = [bot.box!, ...s.builds.filter((b) => b.box && b !== bot).map((b) => b.box!)]; expect(all.reduce((a, x) => a + count(x, 'frost_fruit'), 0)).toBe(1); expect(g.job?.mut).toBeUndefined();
});
it('變種果實當配菜會加強料理，不能重複疊加', () => {
  const s = newSave(); s.inv.fill(null); addItem(s.inv, 'bolt_fruit', 2); addItem(s.inv, 'dew_fruit', 1); eatMeal(s, 'stew'); const v = mealBonus(s, 'melee');
  s.player.food = s.player.water = maxFood(s); s.player.hp = 100;
  expect(useItem(s, 0)).toBeNull(); expect(mealBonus(s, 'melee')).toBeCloseTo(v * 1.6); expect(useItem(s, 0)).toBe('現在不需要'); expect(useItem(s, 1)).toBe('現在不需要'); expect(validateSave(s)).toBeNull();
  for (const k of MUT_IDS) expect(MUTS[k].plus).toBeGreaterThan(0);
});
it('飲食鍛鍊提高食物與水分上限', () => {
  const s = newSave(); expect(maxFood(s)).toBe(100); s.skills.appetite = 10; expect(maxFood(s)).toBe(180);
  s.inv.fill(null); addItem(s.inv, 'farm_feast', 2); s.player.food = 100; s.player.water = 100; s.player.level = 30; expect(useItem(s, 0)).toBeNull(); expect(s.player.food).toBe(180); expect(s.player.water).toBe(150); expect(validateSave(s)).toBeNull();
});
it('死亡回顧列出原因與對應建議', () => {
  const s = newSave(); s.inv.fill(null); addItem(s.inv, 'medkit', 1); s.player.hp = 0; s.player.zone = 'forest';
  const f = reviewFall(s, [{ who: '巨屍', dmg: 60, at: 99, foe: 'brute' }], 100); expect(f.cause).toBe('巨屍'); expect(f.burst).toBe(60); expect(f.tips.length).toBeLessThanOrEqual(3); expect(f.tips.join()).toContain('急救包');
  s.player.food = 0; expect(reviewFall(s, [], 100).cause).toBe('飢餓'); expect(reviewFall(s, [{ who: '巨屍', dmg: 6, at: 1 }], 100).cause).toBe('飢餓');
});

// ---------- 地鐵隧道、偷蛋、護送與兩種模式 ----------
import { test } from 'vitest';
import { addNoise, TUBE, tubeSwarm } from '../shared/tube.ts';
import { alarmRate, EGG, EGG_IDS, EGGS, hatchEgg, hatchLeft, layEgg, NESTS } from '../shared/nest.ts';
import { ambushes, ESCORT, ESCORT_ZONES, escortOffers, finishEscort, takeEscort } from '../shared/escort.ts';
import { claimMode } from '../shared/modeprize.ts';
import { FLAME, flameBurn, flamePower, flameWave, MODE_IDS, modeSave, modeWorld, plantTrees, rideWave } from '../shared/modes.ts';
import { ownsPet } from '../shared/events.ts';
import { generate } from '../shared/worldgen.ts';
import { ZONES as Z70 } from '../shared/zones.ts';
import { addItem as add70, count as count70 } from '../shared/inventory.ts';
import { newSave as new70, validateSave as valid70 } from '../shared/save.ts';
import type { Building as B70 } from '../shared/save.ts';

test('隧道聲響有上限，等級愈高引來的怪愈多', () => {
  expect(addNoise(99, 50)).toBe(TUBE.max); expect(tubeSwarm(40).length).toBeGreaterThan(tubeSwarm(1).length);
});
test('巢穴裡有守護者與空地，潛行比走路不容易吵醒', () => {
  for (const n of NESTS) for (const seed of [1, 7, 99]) {
    const w = generate(n.zone, seed); expect(w.nest).toBeDefined(); expect(w.enemies.filter((e) => e.id === 'nestguard').map((e) => e.t)).toEqual([n.guard]);
    expect(w.nodes.every((o) => Math.hypot(o.x - n.x, o.z - n.z) > 2.5)).toBe(true);
  }
  expect(alarmRate(3, 'sneak')).toBeLessThan(alarmRate(3, 'walk')); expect(alarmRate(3, 'still')).toBeLessThan(0);
});
test('孵蛋：扣材料、等一天、孵出寵物，重複孵出換成金幣', () => {
  for (const id of EGG_IDS) {
    const s = new70(), b: B70 = { id: 900, t: 'incubator', x: 2, z: 2, dir: 0, tier: 0, hp: 100 }; s.builds.push(b);
    expect(layEgg(s, b, id)).toBeTruthy(); add70(s.inv, id, 2); expect(layEgg(s, b, id)).toBe('保溫材料不足');
    add70(s.inv, 'charcoal', 12); add70(s.inv, 'cloth', 8); expect(layEgg(s, b, id)).toBeNull(); expect(valid70(s)).toBeNull();
    expect(hatchEgg(s, b)).toBe('還沒孵化'); s.time += EGG.hours * 60; expect(hatchLeft(s, b)).toBe(0);
    expect(hatchEgg(s, b)).toEqual({ kind: EGGS[id].kind, dup: false }); expect(ownsPet(s, EGGS[id].kind)).toBe(true); expect(valid70(s)).toBeNull();
    layEgg(s, b, id); s.time += EGG.hours * 60; expect(hatchEgg(s, b)).toEqual({ kind: EGGS[id].kind, dup: true }); expect(count70(s.inv, 'token')).toBe(EGG.dup);
  }
});
test('護送：每天兩個委託、一次只能接一個，完成後給報酬', () => {
  const s = new70(); expect(takeEscort(s, 0)).toBeTruthy(); s.player.level = 20;
  const [a] = escortOffers(s); expect(ESCORT_ZONES).toContain(a.z); expect(escortOffers(s)).toEqual(escortOffers(s));
  expect(takeEscort(s, 0)).toBeNull(); expect(takeEscort(s, 1)).toBe('先完成手上的護送'); expect(valid70(s)).toBeNull();
  const t = ambushes(s.escort!, 20); expect(t.length).toBeGreaterThanOrEqual(3); expect(t.every((x) => x.at > 0 && x.at < 1 && x.foes.length > 0)).toBe(true);
  const p = finishEscort(s)!; expect(p.safe).toBe(true); expect(s.escort).toBeUndefined(); expect(s.village.rep).toBe(p.rep); expect(s.codex.tally.escort).toBe(1);
  expect(takeEscort(s, 0)).toBe('這個委託今天已經接過了'); expect(takeEscort(s, 1)).toBeNull(); expect(ESCORT.daily).toBe(2);
});
test('護送地區都存在且沒有上下層', () => { for (const z of ESCORT_ZONES) { expect(Z70[z], z).toBeDefined(); expect(Z70[z].up, z).toBeUndefined(); } });
test('模式獎勵每週每階一次，最佳成績只升不降', () => {
  for (const id of MODE_IDS) {
    const s = new70(); expect(claimMode(s, 5, id, 0)).toEqual([]); expect(claimMode(s, 5, id, 3).length).toBeGreaterThan(0); expect(claimMode(s, 5, id, 3)).toEqual([]);
    expect(claimMode(s, 6, id, 1).length).toBeGreaterThan(0); expect(s.modes!.best[id]).toBe(3); expect(valid70(s)).toBeNull();
    const t = modeSave(id, 5); expect(valid70(t)).toBeTruthy(); expect(modeWorld(id, 5).enemies).toEqual([]);
  }
});
test('守住火種一夜比一夜難，樹木不會長在營火旁', () => {
  for (let n = 1; n < 20; n++) { expect(flamePower(n + 1, false).hp).toBeGreaterThan(flamePower(n, false).hp); expect(flameBurn(n + 1, true)).toBeGreaterThanOrEqual(flameBurn(n, true)); }
  expect(flameWave(9).length).toBeGreaterThan(flameWave(1).length); expect(rideWave(5).length).toBeGreaterThan(rideWave(1).length);
  const w = modeWorld('flame', 3), more = plantTrees(w, 20, 2); expect(w.nodes.filter((o) => o.t === 'tree').length).toBe(FLAME.trees);
  for (const o of [...w.nodes, ...more]) if (o.t === 'tree') expect(Math.hypot(o.x, o.z)).toBeGreaterThan(9);
});

test('篩選的物品整批放入箱子：鎖定與不符合的不動，放不下的留著', () => {
  const inv = [ns70('stone', 30), ns70('bandage', 2), { ...ns70('wood', 5), k: 1 as const }, ns70('stone', 40), ns70('fiber', 9)], box = [null, null] as (ReturnType<typeof ns70> | null)[];
  expect(stowMatches(inv, box, '', '材料')).toEqual({ moved: 70, left: 9 }); expect(inv.map((s) => s?.id ?? null)).toEqual([null, 'bandage', 'wood', null, 'fiber']); expect(box.map((s) => s?.n)).toEqual([50, 20]);
  expect(stowMatches(inv, [null], '繃帶', '')).toEqual({ moved: 2, left: 0 });
});

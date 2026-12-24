import { describe, expect, it } from 'vitest';
import { count, addItem, newStack } from '../shared/inventory.ts';
import { newSave, validateSave } from '../shared/save.ts';
import * as N from '../shared/snow.ts';
import * as W from '../shared/weather.ts';
import { offersOf } from '../shared/village.ts';
import { enterZone, generate, openBox } from '../shared/worldgen.ts';

const DAY = 1440;
describe('雪嶺營地', () => {
  it('添燃料延長暖爐，存量有上限；供暖任務一天領一次', () => {
    const s = newSave(); s.time = 10 * DAY; expect(N.heated(s)).toBe(false); expect(N.addFuel(s, 'stone', 5)).toBeTypeOf('string'); expect(N.addFuel(s, 'wood', 5)).toBeTypeOf('string');
    addItem(s.inv, 'charcoal', 200); expect(N.addFuel(s, 'charcoal', 5)).toBe(5); expect(N.heatLeft(s)).toBe(225); expect(N.claimDuty(s)).toBeTypeOf('string');
    expect(N.addFuel(s, 'charcoal', 999)).toBe(91); expect(N.heatLeft(s)).toBeLessThanOrEqual(N.HEAT_MAX); expect(count(s.inv, 'charcoal')).toBe(104);
    expect(N.claimDuty(s)).toBeNull(); expect(N.claimDuty(s)).toBeTypeOf('string'); expect(count(s.inv, 'token')).toBe(N.DUTY.token); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
    s.time += DAY; expect(N.dutyFed(s)).toBe(0); expect(N.dutyPaid(s)).toBe(false); s.time += 3 * DAY; expect(N.heated(s)).toBe(false);
  });
  it('捐獻升級、依序領獎，背包滿時不會吃掉獎勵', () => {
    const s = newSave(); s.time = 10 * DAY; s.inv.fill(null); addItem(s.inv, 'medkit', 30); expect(N.donate(s, 'stone', 1)).toBeTypeOf('string');
    expect(N.donate(s, 'medkit', 30)).toBe(540); expect(N.campLv(s)).toBe(2); expect(N.coldMul(s)).toBeLessThan(1);
    s.inv = s.inv.map(() => newStack('pistol')); expect(N.claimCamp(s)).toMatch('背包已滿'); expect(s.snow!.got).toBe(0);
    s.inv.fill(null); expect(N.claimCamp(s)).toBeNull(); expect(N.claimCamp(s)).toBeNull(); expect(N.claimCamp(s)).toBeTypeOf('string'); expect(count(s.inv, 'fur_cap')).toBe(1);
    expect(N.claimAid(s)).toBe('暖爐熄了'); s.snow!.until = s.time + 60; expect(N.claimAid(s)).toBeNull(); expect(N.claimAid(s)).toBe('今天已領');
    s.snow!.pts = 99999; expect(N.campLv(s)).toBe(N.CAMP_TOP); expect(N.huntBonus(s, 'frostbit')).toBeGreaterThan(0); expect(N.huntBonus(s, 'walker')).toBe(0);
    s.snow!.got = 9; expect(validateSave(JSON.parse(JSON.stringify(s)))).toBe('雪嶺營地錯誤');
  });
  it('終年是冬天：夏天也會冷，暖爐旁會回暖；圍牆裡沒有怪物', () => {
    const s = newSave(); s.time = 10 * DAY + 720; s.equip.fill(null); const off = { fire: false, roof: false, torch: false }; s.player.zone = 'forest';
    s.player.zone = 'snowcamp'; expect(W.warmRate(s, off)).toBeLessThan(0); expect(W.warmRate(s, { ...off, fire: true })).toBeGreaterThan(0); expect(['snow', 'freeze']).toContain(W.weatherIn('snowcamp', s.time)); expect(W.seasonIn('snowcamp', s.time)).toBe(3);
    ['polar_hood', 'polar_coat', 'polar_boots'].forEach((id, i) => { s.equip[i] = newStack(id); }); s.equip[4] = newStack('polar_gloves'); expect(W.warmth(s.equip)).toBeGreaterThanOrEqual(W.WARM_FULL); expect(N.chillOf('snowbeast', 120)).toBeLessThan(N.chillOf('snowbeast', 0)); expect(N.chillOf('walker', 0)).toBe(0);
    for (let i = 0; i < 25; i++) { const w = generate('snowcamp', i); expect(w.enemies.filter((e) => N.inCamp(e.x, e.z))).toEqual([]); expect(w.enemies.length).toBeGreaterThan(25); }
  });
});
it('回家捲軸：雜貨店每天都賣，迷宮寶箱偶爾開出、其他地方不會', () => {
  for (let d = 0; d < 20; d++) expect(offersOf('store', d).filter((o) => o.id === 'home_scroll')).toHaveLength(1);
  const s = newSave(); let maze = 0, other = 0; const st = enterZone(s, 'gas', 5);
  for (let i = 0; i < 2000; i++) { const b = { id: `b${i}`, t: 'crate' as const, x: 0, z: 0, rot: 0 }; if (openBox(st, b, 1, true).some((x) => x?.id === 'home_scroll')) maze++; st.loot = {}; if (openBox(st, b).some((x) => x?.id === 'home_scroll')) other++; st.loot = {}; }
  expect(maze / 2000).toBeGreaterThan(0.09); expect(maze / 2000).toBeLessThan(0.15); expect(other).toBe(0);
});

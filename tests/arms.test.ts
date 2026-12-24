import { expect, test } from 'vitest';
import { addItem, count } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { inRoom, opened, trapped, unlock } from '../shared/lab.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { enterZone, generate, openSpot, rollLoot } from '../shared/worldgen.ts';

test('B2 的武器架與零件箱都在鎖住的軍械庫裡，敵人與事件都不會被關在裡面', () => {
  for (let i = 1; i < 60; i++) {
    const w = generate('base_b2', i), l = w.locks![0]; expect(w.locks).toHaveLength(1);
    expect(w.boxes.filter((b) => inRoom(l, b.x, b.z)).map((b) => b.t).sort()).toEqual(['gunrack', 'gunrack', 'modcase']);
    expect(w.enemies.some((e) => inRoom(l, e.x, e.z))).toBe(false); expect(w.enemies).toHaveLength(20);
    const p = openSpot('base_b2', w, i * 31, 1.6); if (p) expect(inRoom(l, p.x, p.z)).toBe(false);
  }
});
test('要再刷一張門禁卡；開過就一直開著，重生後重新鎖上', () => {
  const s = newSave(), st = enterZone(s, 'base_b2', 5), w = generate('base_b2', 5);
  expect(unlock(s, st, 'arms')).toMatch('需要門禁卡'); addItem(s.inv, 'lab_card', 1); expect(unlock(s, st, 'arms')).toMatch('需要門禁卡'); expect(trapped(w, st, 24, 8)).toBe(true);
  addItem(s.inv, 'keycard', 2); expect(unlock(s, st, 'arms')).toBeNull(); expect([count(s.inv, 'keycard'), count(s.inv, 'lab_card'), opened(st, 'arms')]).toEqual([1, 1, true]);
  expect(unlock(s, st, 'arms')).toBeNull(); expect(count(s.inv, 'keycard')).toBe(1); expect(trapped(w, st, 24, 8)).toBe(false); expect(validateSave(s)).toBeNull();
  s.time += 1441; expect(opened(enterZone(s, 'base_b2', 6), 'arms')).toBe(false);
});
test('武器架必有一把武器，零件箱只有改造用的東西', () => {
  let legend = 0;
  for (let i = 0; i < 600; i++) {
    const g = rollLoot('gunrack', i).filter(Boolean); expect(g).toHaveLength(1); expect(item(g[0]!.id).cat).toBe('武器'); if (['dragon_shotgun', 'frost_smg', 'judge_rifle'].includes(g[0]!.id)) legend++;
    for (const x of rollLoot('modcase', i)) if (x) expect(['scope', 'silencer', 'ext_mag', 'whetstone', 'parts', 'blueprint', 'titan_bar', 'gene1']).toContain(x.id);
  }
  expect(legend / 600).toBeGreaterThan(0.03); expect(legend / 600).toBeLessThan(0.15);
});

import { expect, it } from 'vitest';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { advanceJob, collectJob, demolish, loadRain, placeBuild, rainItems, unloadRain } from '../shared/rules.ts';
import type { Building } from '../shared/save.ts';
import { newSave, validateSave } from '../shared/save.ts';

const setup = (bottles = 0) => {
  const s = newSave(); s.player.level = 5; s.inv.fill(null); addItem(s.inv, 'plank', 20); addItem(s.inv, 'cloth', 4);
  const b = placeBuild(s, 'rain', 3, 3, 0) as Building; s.inv.fill(null); if (bottles) addItem(s.inv, 'empty_bottle', bottles);
  return { s, b, wait: (n: number) => { s.time += 180 * n; advanceJob(b, s.time); } };
};
it('先放空瓶，離家很久也會裝滿整排，之後桶子再存 5 份', () => {
  const { s, b, wait } = setup(13); expect(loadRain(s, b)).toBe(10); expect(count(s.inv, 'empty_bottle')).toBe(3); expect(loadRain(s, b)).toBe('已經放滿了');
  wait(3); expect([b.full, b.job!.left, b.job!.out]).toEqual([3, 7, 0]); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
  wait(100); expect([b.full, b.job!.left, b.job!.out]).toEqual([10, 0, 5]);
  expect(collectJob(s, b)).toEqual({ id: 'water', n: 13 }); expect([b.full, b.job!.out, count(s.inv, 'water'), count(s.inv, 'empty_bottle')]).toEqual([0, 2, 13, 0]);
});
it('桶裡已有的水會立刻裝進放入的空瓶，且不會補算滿桶期間', () => {
  const { s, b, wait } = setup(8); wait(8); expect(b.job!.out).toBe(5); expect(loadRain(s, b)).toBe(8); expect([b.full, b.job!.left, b.job!.out]).toEqual([5, 3, 0]); wait(1); expect(b.full).toBe(6);
});
it('可用箱子裡的空瓶，也能取回；沒清空不能拆', () => {
  const { s, b, wait } = setup(); expect(loadRain(s, b)).toBe('需要空瓶'); addItem(s.inv, 'wood', 20); const chest = placeBuild(s, 'chest', 6, 6, 0) as Building; s.inv.fill(null); addItem(chest.box!, 'empty_bottle', 4);
  expect(loadRain(s, b)).toBe(4); expect(count(chest.box!, 'empty_bottle')).toBe(0); wait(1); expect(demolish(s, b)).toMatch('瓶子'); expect([count(rainItems(b), 'water'), count(rainItems(b), 'empty_bottle')]).toEqual([1, 3]);
  expect(unloadRain(s, b)).toBe(3); expect(unloadRain(s, b)).toBe('沒有空瓶'); collectJob(s, b); expect(demolish(s, b)).toBeNull();
});
it('背包滿時水留在集雨器，不會遺失', () => {
  const { s, b, wait } = setup(4); loadRain(s, b); wait(4); s.inv.forEach((_, i) => { s.inv[i] = newStack('stone', 50); }); expect(collectJob(s, b)).toBe('背包已滿'); expect(b.full).toBe(4);
  s.inv[0] = newStack('water', 48); expect(collectJob(s, b)).toEqual({ id: 'water', n: 2 }); expect(b.full).toBe(2); expect(validateSave(s)).toBeNull();
});

import { expect, test } from 'vitest';
import { difficultyOf, foePower } from '../shared/difficulty.ts';
import { newStack } from '../shared/inventory.ts';
const HEAD = 0, BAG = 3;
import { die, gainXp, guardAll, GUARD_CAP, tickNeeds } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';

test('舊存檔視為普通；不認得的難度會被拒絕', () => {
  const s = newSave(); expect(s.diff).toBeUndefined(); expect(difficultyOf(s).name).toBe('普通');
  s.diff = 'hard'; expect(validateSave(s)).toBeNull(); (s as { diff: string }).diff = 'god'; expect(validateSave(s)).toBe('難度錯誤');
});
test('敵人強度：普通 10 級前不變、之後成長且有上限；輕鬆不成長；固定場合不隨等級', () => {
  const s = newSave(); expect(foePower(s)).toEqual({ hp: 1, dmg: 1 }); s.player.level = 10; expect(foePower(s).hp).toBe(1);
  s.player.level = 20; expect(foePower(s).hp).toBeCloseTo(1.3); expect(foePower(s).dmg).toBeCloseTo(1.2); expect(foePower(s, true)).toEqual({ hp: 1, dmg: 1 });
  s.player.level = 99; expect(foePower(s).hp).toBeCloseTo(1.6); s.diff = 'easy'; expect(foePower(s)).toEqual({ hp: 0.8, dmg: 0.7 }); s.diff = 'hard'; expect(foePower(s).hp).toBeCloseTo(1.3 * 1.9);
});
test('倒下：輕鬆保留裝備與背包格數，硬核失去部分經驗', () => {
  const s = newSave(); s.diff = 'easy'; s.equip[HEAD] = newStack('helmet'); s.equip[BAG] = newStack('small_bag'); s.inv.push(...Array(10).fill(null)); s.player.xp = 40; die(s);
  expect(s.equip[HEAD]?.id).toBe('helmet'); expect(s.inv).toHaveLength(25); expect(s.bags[0].items).toHaveLength(3); expect(s.player.xp).toBe(40); expect(validateSave(s)).toBeNull();
  const h = newSave(); h.diff = 'hard'; h.equip[HEAD] = newStack('helmet'); h.player.xp = 40; die(h); expect(h.equip[HEAD]).toBeNull(); expect(h.player.xp).toBe(28); expect(validateSave(h)).toBeNull();
});
test('消耗與經驗依難度調整；減傷有上限', () => {
  const eat = (d: 'easy' | 'normal' | 'hard') => { const s = newSave(); s.diff = d; tickNeeds(s, 300); return 85 - s.player.food; };
  expect(eat('easy')).toBeLessThan(eat('normal')); expect(eat('hard')).toBeGreaterThan(eat('normal'));
  const s = newSave(); s.diff = 'hard'; gainXp(s, 10); expect(s.player.xp).toBe(12);
  for (const [i, id] of ['helmet', 'plate_vest', 'steel_boots'].entries()) s.equip[i] = { ...newStack(id), u: 3 }; s.equip[4] = { ...newStack('combat_gloves'), u: 3 };
  s.talent.has = { id: 'bulwark', g: 'SSS' }; s.maze.run = { boons: { stone: 3 }, deep: 3 }; expect(guardAll(s)).toBe(GUARD_CAP);
});

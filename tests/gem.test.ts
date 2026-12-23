import { expect, it } from 'vitest';
import { drill, GEM_IDS, GEM_KINDS, gemChance, gemOn, gemSum, HOLES, isGem, rollGem, socket, unsocket } from '../shared/gem.ts';
import { count, newStack } from '../shared/inventory.ts';
import { LEFT, RIGHT } from '../shared/items.ts';
import { weaponOf } from '../shared/mods.ts';
import { RECIPES } from '../shared/recipes.ts';
import { yields } from '../shared/recycle.ts';
import { guardAll, maxHp } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';

const rich = () => { const s = newSave(); s.inv.fill(null); s.inv[0] = { id: 'token', n: 900 }; s.inv[1] = { id: 'parts', n: 20 }; s.inv[5] = { id: 'parts', n: 20 }; s.inv[2] = { id: 'blueprint', n: 9 }; s.inv[3] = { id: 'ruby3', n: 3 }; s.inv[4] = { id: 'sapphire1', n: 2 }; return s; };
it('打孔、鑲嵌、取下；寶石不會消失，存檔有效', () => {
  const s = rich(), w = newStack('machete')!; s.equip[RIGHT] = w;
  expect(socket(s, w, 'ruby3')).toMatch('沒有空的孔'); for (let i = 0; i < HOLES.length; i++) expect(drill(s, w)).toBeNull(); expect(drill(s, w)).toMatch('打滿');
  expect(count(s.inv, 'token')).toBe(900 - 340); const base = weaponOf(newStack('machete'))!.dmg;
  expect(socket(s, w, 'ruby3')).toBeNull(); expect(socket(s, w, 'ruby3')).toBeNull(); expect(weaponOf(w)!.dmg).toBeCloseTo(base * 1.4); expect(validateSave(s)).toBeNull();
  expect(yields(w)!.filter(([id]) => id === 'ruby3')).toHaveLength(2);
  expect(unsocket(s, w, 0)).toBeNull(); expect(unsocket(s, w, 0)).toBeNull(); expect(w.g).toBeUndefined(); expect(count(s.inv, 'ruby3')).toBe(3);
  expect(socket(s, w, 'token')).toMatch('不能'); expect(drill(s, newStack('wood'))).toMatch('不能');
});
it('防具效果計入生命與減傷；雙手武器時左手不算', () => {
  const s = rich(), h = newStack('helmet'), hp = maxHp(s); s.equip[0] = h; const g = guardAll(s); drill(s, h); drill(s, h); socket(s, h, 'ruby3'); socket(s, h, 'sapphire1');
  expect(maxHp(s)).toBe(hp + 28); expect(guardAll(s)).toBeGreaterThan(g); expect(gemOn(h, 'dmg')).toBe(0);
  s.equip[LEFT] = { ...newStack('wood_shield'), h: 1, g: ['ruby1'] }; expect(gemSum(s.equip, 'hp')).toBe(36); s.equip[RIGHT] = newStack('bow'); expect(gemSum(s.equip, 'hp')).toBe(28);
});
it('拒絕無效的孔與寶石', () => {
  for (const bad of [{ h: 4 }, { h: 0 }, { g: ['ruby1'] }, { h: 1, g: ['ruby1', 'ruby1'] }, { h: 1, g: ['wood'] }, { h: 1, g: [] }]) { const s = newSave(); s.inv[0] = { ...newStack('machete'), ...bad }; expect(validateSave(s), JSON.stringify(bad)).not.toBeNull(); }
  const s = newSave(); s.inv[0] = { ...newStack('wood'), h: 1 }; expect(validateSave(s)).not.toBeNull();
});
it('可合成升級；深度決定等級與機率', () => {
  expect(GEM_IDS.every(isGem)).toBe(true); for (const k of GEM_KINDS) for (const l of [2, 3]) expect(RECIPES.find((r) => r.out === `${k}${l}`)!.cost).toMatchObject({ [`${k}${l - 1}`]: 3 });
  const seen = (d: number) => new Set(Array.from({ length: 400 }, () => rollGem(d).at(-1))); expect(seen(3)).toEqual(new Set(['1'])); expect(seen(15).has('3')).toBe(false); expect(seen(40).has('3')).toBe(true);
  expect(gemChance(0, false, false)).toBe(0); expect(gemChance(30, false, false)).toBeGreaterThan(gemChance(5, false, false)); expect(gemChance(5, true, true)).toBe(1);
});

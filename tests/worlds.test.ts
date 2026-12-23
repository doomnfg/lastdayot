import { afterEach, expect, test } from 'vitest';
import { newStack } from '../shared/inventory.ts';
import { ITEMS } from '../shared/items.ts';
import { MOVES } from '../shared/moves.ts';
import { newPlot, PLOT_IDS, PLOTS } from '../shared/plot.ts';
import { RECIPES } from '../shared/recipes.ts';
import { newSave } from '../shared/save.ts';
import { extra } from '../shared/skills.ts';
import * as W from '../shared/world.ts';
import { ENEMIES } from '../shared/zones.ts';
afterEach(() => W.setWorld('doom'));
test('主線決定世界觀，沒有主線時是末日世界且不改變規則', () => {
  const s = newSave(); s.plot = undefined; expect(W.worldOf(s)).toBe('doom'); expect(W.WORLDS.doom.bonus).toEqual({}); expect(W.WORLDS.doom.foe).toEqual({ hp: 1, dmg: 1 });
  expect(Object.keys(W.PLOT_WORLD).sort()).toEqual([...PLOT_IDS].sort()); expect(new Set(Object.values(W.PLOT_WORLD)).size).toBe(3);
  for (const id of ['cure', 'signal', 'raven'] as const) { s.plot = newPlot(id); expect(W.worldOf(s)).toBe('doom'); }
  s.plot = newPlot('eden'); expect(W.worldOf(s)).toBe('tech'); expect(extra(s, 'ranged')).toBeCloseTo(0.15); s.plot = newPlot('rift'); expect(W.worldOf(s)).toBe('magic'); expect(extra(s, 'heal')).toBeCloseTo(0.25); expect(extra(s, 'ranged')).toBe(0);
});
test('世界隨章節加深，結局後完全改變', () => {
  const s = newSave(), n = PLOTS.eden.chapters.length; s.plot = newPlot('eden'); let last = 0;
  for (let i = 0; i < n; i++) { s.plot.ch = i; const d = W.depthOf(s, n); expect(d).toBeGreaterThan(last); last = d; } expect(last).toBeCloseTo(1); s.plot.ch = 0; s.plot.end = 'silence'; expect(W.depthOf(s, n)).toBe(1);
});
test('敵人名稱依世界改變，新首領有招式', () => {
  expect(W.foeName('walker')).toBe(ENEMIES.walker.name); W.setWorld('tech'); expect(W.foeName('walker')).toBe('失控義體'); expect(W.foeName('raider')).toBe(ENEMIES.raider.name); W.setWorld('magic'); expect(W.foeName('walker')).toBe('亡骸');
  expect(Object.keys(W.WORLDS.tech.names).sort()).toEqual(Object.keys(W.WORLDS.magic.names).sort()); for (const t of ['eden', 'mora'] as const) expect(MOVES[t]!.length).toBeGreaterThanOrEqual(3);
});
test('專屬配方只在該世界開放；帶著專屬武器時仍可製作彈藥', () => {
  const s = newSave(), of = (id: string) => RECIPES.find((r) => r.out === id)!; s.plot = newPlot('cure');
  for (const id of ['plasma_rifle', 'energy_cell', 'star_staff', 'mana_crystal']) expect(W.recipeOpen(s, of(id)), id).toBe(false); expect(W.recipeOpen(s, of('bandage'))).toBe(true);
  s.inv[0] = newStack('plasma_rifle'); expect(W.recipeOpen(s, of('energy_cell'))).toBe(true); expect(W.recipeOpen(s, of('plasma_rifle'))).toBe(false); expect(W.recipeOpen(s, of('mana_crystal'))).toBe(false);
  s.plot = newPlot('rift'); expect(W.recipeOpen(s, of('star_staff'))).toBe(true); for (const w of ['tech', 'magic'] as const) { const d = W.WORLDS[w]; expect((ITEMS as Record<string, { weapon?: { ammo?: string } }>)[d.weapon!].weapon!.ammo).toBe(d.drop); }
});

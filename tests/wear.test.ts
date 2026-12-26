import { isCharm } from '../shared/charms.ts';
import { expect, test } from 'vitest';
import { newStack, validSlot } from '../shared/inventory.ts';
import { AMULET, BELT, CLOAK, EQUIP_ORDER, item, ITEMS, LEGS, RIGHT } from '../shared/items.ts';
import type { ItemId } from '../shared/items.ts';
import { outfitOf } from '../shared/look.ts';
import { validLoadout, wearSet } from '../shared/loadout.ts';
import { validGear } from '../shared/crewgear.ts';
import { recipeById } from '../shared/recipes.ts';
import { hurtPlayer, maxStamina, veilOf } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { NO_BONUS, setBonus, SETS } from '../shared/sets.ts';
import { warmth } from '../shared/weather.ts';

const PLACE = [0, 1, 4, 2, BELT, LEGS];
const dress = (key: string, n: number) => { const e = newSave().equip; SETS[key].parts.slice(0, n).forEach((id, i) => { e[PLACE[i]] = newStack(id); }); return e; };
test('七格的舊存檔照樣能讀：補上空格，快捷欄的武器不會被搬走', () => {
  const s = newSave(); s.equip = s.equip.slice(0, 7); s.equip[RIGHT] = newStack('machete'); s.inv[0] = newStack('rifle');
  expect(validateSave(s)).toBeNull(); const up = upgradeSave(s);
  expect(up.equip).toHaveLength(EQUIP_ORDER.length); expect(up.equip[RIGHT]!.id).toBe('machete'); expect(up.inv[0]!.id).toBe('rifle'); expect(validateSave(up)).toBeNull();
  s.equip.length = 8; expect(validateSave(s)).toBe('equip 錯誤');
});
test('舊的配裝組合與同伴裝備照樣有效，換裝時不會動到新的部位', () => {
  const s = newSave(), old = Array(7).fill(null); old[0] = { id: 'helmet' }; expect(validLoadout(old)).toBe(true);
  s.sets = [old, null, null]; s.equip[BELT] = newStack('rope_belt'); s.inv[0] = newStack('helmet'); expect(validateSave(s)).toBeNull();
  wearSet(s, 0); expect(s.equip[0]!.id).toBe('helmet'); expect(s.equip[BELT]!.id).toBe('rope_belt');
  expect(validGear(Array(7).fill(null), validSlot)).toBe(true); expect(validGear(Array(6).fill(null), validSlot)).toBe(false);
});
test('每套六件對應六個部位，都做得出來；2、4、6 件效果累加', () => {
  for (const [k, d] of Object.entries(SETS)) {
    expect(d.parts.map((id) => item(id).equip), k).toEqual(['head', 'body', 'hands', 'feet', 'belt', 'legs']); expect(d.text).toHaveLength(3);
    for (const id of d.parts.slice(4)) expect(recipeById.has(`workbench:${id}`) || recipeById.has(`hand:${id}`), id).toBe(true);
    const sum = (e: ReturnType<typeof dress>) => Object.values(setBonus(e)).reduce((a, b) => a + b, 0);
    const v = [1, 2, 3, 4, 5, 6].map((n) => sum(dress(k, n))); expect(v[0]).toBe(0); expect(v[1]).toBeGreaterThan(0); expect(v[2]).toBe(v[1]); expect(v[3]).toBeGreaterThan(v[2]); expect(v[4]).toBe(v[3]); expect(v[5]).toBeGreaterThan(v[4]);
  }
  expect(setBonus(dress('medic', 6)).heal).toBeCloseTo(1.5); expect(setBonus(dress('war', 6))).toMatchObject({ melee: expect.closeTo(0.4), guard: expect.closeTo(0.22) });
});
test('說明文字寫的合計與實際數值相同', () => {
  const word: [string, keyof typeof NO_BONUS][] = [['移動速度', 'speed'], ['食物與水分消耗', 'needs'], ['受到的傷害', 'guard'], ['醫療品效果', 'heal']];
  for (const [k, d] of Object.entries(SETS)) { const b = setBonus(dress(k, 6)); for (const [w, f] of word) { const m = d.text[2].match(new RegExp(`${w}(?:再)? [+−](\\d+)%`)); if (m) expect(Math.round(b[f] * 100), `${k} ${w}`).toBe(Number(m[1])); } }
});
test('腰帶加體力、披風加保暖並縮短被發現的距離、護身符有加成且不會損壞', () => {
  const s = newSave(), base = maxStamina(s), warm = warmth(s.equip); s.equip[BELT] = newStack('titan_belt'); s.equip[CLOAK] = newStack('night_cloak'); s.equip[LEGS] = newStack('leather_pants'); s.equip[AMULET] = newStack('fang_charm');
  expect(maxStamina(s)).toBe(base + 25); expect(veilOf(s.equip)).toBe(0.2); expect(warmth(s.equip)).toBeGreaterThan(warm); expect(setBonus(s.equip).melee).toBeCloseTo(0.08); expect(validateSave(s)).toBeNull();
  const d = [BELT, CLOAK, LEGS].map((i) => s.equip[i]!.d!); hurtPlayer(s, 5, 1); expect([BELT, CLOAK, LEGS].map((i) => s.equip[i]!.d!)).toEqual(d.map((x) => x - 1)); expect(s.equip[AMULET]!.d).toBeUndefined();
});
test('新部位都有取得方式；公會披風的外觀會蓋過裝備的披風', () => {
  for (const [id, d] of Object.entries(ITEMS) as [ItemId, ReturnType<typeof item>][]) if (['belt', 'cloak', 'legs', 'amulet'].includes(d.equip ?? '')) expect(isCharm(id) || recipeById.has(`workbench:${id}`) || recipeById.has(`hand:${id}`), id).toBe(true);
  const s = newSave(); s.equip[CLOAK] = newStack('hide_cloak'); s.equip[AMULET] = newStack('fang_charm'); expect(outfitOf(s).wear).toMatchObject({ cloak: 'hide_cloak', amulet: 'fang_charm' });
});

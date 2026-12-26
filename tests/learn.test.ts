import { expect, it } from 'vitest';
import { newStack } from '../shared/inventory.ts';
import { item } from '../shared/items.ts';
import { BOSS_PLANS, bossPlan, dropPlans, needPlan, PLAN_BOSSES, PLAN_IDS, planHint, planKnown, plansOf } from '../shared/learn.ts';
import { GRADE_IDS, REALM_IDS } from '../shared/realm.ts';
import { enterRealm, openRealm, winRealm } from '../shared/realmmap.ts';
import { recipeById } from '../shared/recipes.ts';
import { craft, craftRoom } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { nextLoop } from '../shared/loop.ts';
import { setBonus, SETS } from '../shared/sets.ts';

const inside = (g: (typeof GRADE_IDS)[number] = 'B') => { const s = newSave(); s.player.level = 20; openRealm(s, () => 0.5, g); s.player.zone = s.realm!.now!.z; enterRealm(s); return s; };

it('四個世界各有一套，六個部位齊全且都有工作台配方', () => {
  expect(new Set(PLAN_IDS).size).toBe(PLAN_IDS.length);
  for (const w of REALM_IDS) { expect(plansOf(w).slice(0, 6).map((id) => item(id).equip)).toEqual(['head', 'body', 'hands', 'feet', 'belt', 'legs']); for (const id of plansOf(w)) { expect(recipeById.has(`workbench:${id}`), id).toBe(true); expect(planHint(id)).toContain('異世界'); } expect(setBonus(plansOf(w).slice(0, 6).map((id) => newStack(id)))).toMatchObject(Object.fromEntries(Object.keys(SETS[w].six).map((k) => [k, expect.closeTo([SETS[w].two, SETS[w].four, SETS[w].six].reduce((a, b) => a + ((b as Record<string, number>)[k] ?? 0), 0))]))); }
});
it('沒有設計圖不能製作，也不扣材料；學會後可以', () => {
  const s = newSave(), r = recipeById.get('workbench:war_armor')!; s.player.level = 20;
  s.inv = s.inv.map((_, i) => { const e = Object.entries(r.cost)[i]; return e ? { ...newStack(e[0]), n: e[1] } : null; }); const was = JSON.stringify(s.inv);
  expect(craftRoom(s, [], r)).toBe(0); expect(craft(s, r)).toMatch('不死戰神'); expect(JSON.stringify(s.inv)).toBe(was);
  s.learned = ['war_armor']; expect(craftRoom(s, [], r)).toBe(1); expect(craft(s, r)).toBeNull(); expect(s.inv.some((x) => x?.id === 'war_armor')).toBe(true);
});
it('每次通關必得沒有的部位，集滿後不再掉落，存檔有效', () => {
  for (const g of GRADE_IDS) {
    const s = inside(g), w = s.realm!.now!.w, n = g === 'A' || g === 'S' ? 2 : 1, p = winRealm(s, () => 0.99)!;
    expect(p.plans).toHaveLength(n); expect(p.plans.every((id) => plansOf(w).includes(id) && planKnown(s, id))).toBe(true); expect(validateSave(s)).toBeNull();
    const all = plansOf(w).length; for (let i = 0; i < all; i++) dropPlans(s, w, g, () => 0.3);
    expect(s.learned).toHaveLength(all); expect(new Set(s.learned).size).toBe(all); expect(dropPlans(s, w, g, () => 0)).toEqual([]); expect(validateSave(s)).toBeNull();
  }
});
it('以前做過的頭飾視為已學會，不會再掉；假的設計圖不通過驗證', () => {
  const s = inside(), w = s.realm!.now!.w, head = plansOf(w)[0]; s.stats.crafted[head] = 1;
  expect(planKnown(s, head)).toBe(true); for (let i = 0; i < 5; i++) dropPlans(s, w, 'S', () => 0); expect(s.learned).toHaveLength(plansOf(w).length - 1); expect(s.learned).not.toContain(head); expect(validateSave(s)).toBeNull();
  s.learned = ['wood']; expect(validateSave(s)).toBe('設計圖錯誤'); s.learned = [head, head]; expect(validateSave(s)).toBe('設計圖錯誤');
});
it('野外首領必掉對應的設計圖，挑戰模式不掉；基礎裝備不需要', () => {
  for (const t of PLAN_BOSSES) {
    const s = newSave(), all = BOSS_PLANS[t]!; for (const id of all) { expect(recipeById.has(`workbench:${id}`), id).toBe(true); expect(planHint(id), id).toMatch(/^.+的.+$/); expect(planHint(id).startsWith('的'), id).toBe(false); }
    for (let i = 0; i < all.length; i++) expect(bossPlan(s, t, () => 0.5)).toBeTruthy();
    expect(bossPlan(s, t, () => 0.5)).toBeUndefined(); expect([...s.learned!].sort()).toEqual([...all].sort()); expect(validateSave(s)).toBeNull();
  }
  const s = newSave(); expect(bossPlan(s, 'walker', () => 0)).toBeUndefined(); s.rush = {} as never; expect(bossPlan(s, 'boss', () => 0)).toBeUndefined(); expect(s.learned).toBeUndefined();
  for (const id of ['rifle', 'shotgun', 'iron_sword', 'titan_pickaxe', 'plate_vest']) expect(needPlan(id), id).toBe(false);
});
it('輪迴後保留設計圖，包含以前做過的', () => {
  const s = newSave(); s.learned = ['polar_hood']; s.stats.crafted.titan_vest = 1; const d = nextLoop(s); expect(d.learned).toEqual(expect.arrayContaining(['polar_hood', 'titan_vest'])); expect(validateSave(d)).toBeNull();
});

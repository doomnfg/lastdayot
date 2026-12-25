import { expect, test } from 'vitest';
import * as C from '../shared/codex.ts';
import { addItem, count, newStack } from '../shared/inventory.ts';
import { ITEMS } from '../shared/items.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { ENEMIES } from '../shared/zones.ts';

test('舊存檔補上圖鑑，並登錄箱中物品', () => {
  const s = newSave(); s.stats.crafted.spear = 1; addItem(s.inv, 'rifle', 1); delete (s as Partial<typeof s>).codex;
  expect(validateSave(s)).toBeNull(); upgradeSave(s); expect(s.codex.items).toEqual(expect.arrayContaining(['water', 'rifle', 'spear'])); expect(validateSave(s)).toBeNull();
});
test('登錄新物品、稀有武器與整套裝備', () => {
  const s = newSave(); C.discover(s); const n = s.codex.items.length; C.discover(s); expect(s.codex.items).toHaveLength(n); expect(s.codex.tally.rare).toBeUndefined();
  s.equip[5] = { ...newStack('pistol'), a: ['crit'] }; ['cloth_cap', 'cloth_shirt', 'sandals'].forEach((id, i) => { s.equip[i] = newStack(id); }); s.equip[4] = newStack('cloth_gloves');
  C.discover(s); expect(s.codex.tally).toEqual({ rare: 1, fullset: 1 });
});
test('敵人研究', () => {
  const s = newSave(); expect(Object.keys(C.STUDY).sort()).toEqual(Object.keys(ENEMIES).sort()); expect(Object.keys(C.TIPS).sort()).toEqual(Object.keys(ENEMIES).sort());
  expect(C.codexKill(s, 'brute')).toBe(false); C.codexKill(s, 'brute'); expect(C.studied(s, 'brute')).toBe(false); expect(C.codexKill(s, 'brute')).toBe(true); expect(C.codexKill(s, 'brute')).toBe(false); expect(C.studied(s, 'brute')).toBe(true);
});
test('成就領獎只能一次，背包滿時不扣除；稱號要先領獎', () => {
  const s = newSave(), a = C.ACHS.find((x) => x.id === 'kill2')!; expect(C.claimAch(s, 'kill2')).toBe('尚未達成'); s.stats.kills = 300;
  expect(C.achReady(s).map((x) => x.id)).toEqual(['kill1', 'kill2']); expect(C.wearTitle(s, 'kill2')).toBeTruthy();
  const full = structuredClone(s); full.inv.fill({ id: 'wood', n: 20 }); full.inv[0] = null; expect(C.claimAch(full, 'kill2')).toBe('背包已滿'); expect(full.inv[0]).toBeNull(); expect(full.codex.got).toEqual([]);
  expect(C.claimAch(s, 'kill2')).toBe(a); expect(count(s.inv, 'token')).toBe(a.token); expect(C.claimAch(s, 'kill2')).toBe('尚未達成');
  expect(C.wearTitle(s, 'kill2')).toBeNull(); expect(C.titleOf(s)).toBe('清道夫'); expect(validateSave(s)).toBeNull(); C.wearTitle(s, 'kill2'); expect(C.titleOf(s)).toBeUndefined();
});
test('成就編號不重複，收藏目標不超過物品總數', () => {
  expect(new Set(C.ACHS.map((a) => a.id)).size).toBe(C.ACHS.length); for (const [id] of [...C.ACHS, ...C.ACH_RANKS].flatMap((a) => a.items)) expect(Object.hasOwn(ITEMS, id), id).toBe(true); expect(C.ITEM_TOTAL).toBeGreaterThanOrEqual(85);
});
test('拒絕不正確的圖鑑', () => {
  const bad = (f: (c: C.Codex) => void) => { const s = newSave(); f(s.codex); return validateSave(s); };
  expect(bad((c) => { c.items.push('nope'); })).toBe('codex 錯誤'); expect(bad((c) => { c.got = ['kill1', 'kill1']; })).toBe('codex 錯誤'); expect(bad((c) => { c.title = 'kill2'; })).toBe('codex 錯誤'); expect(bad((c) => { c.kills.walker = -1; })).toBe('codex 錯誤');
});

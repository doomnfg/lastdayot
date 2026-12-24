import { expect, test } from 'vitest';
import { CAMP_BACK, campOf, canCamp, pitchCamp, strikeCamp } from '../shared/camp.ts';
import { addItem, count } from '../shared/inventory.ts';
import { recipeById } from '../shared/recipes.ts';
import { collectJob, startJob } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { enterZone } from '../shared/worldgen.ts';
import { MAP_IDS } from '../shared/zones.ts';

const out = () => { const s = newSave(); s.inv.fill(null); s.player.zone = 'forest'; enterZone(s, 'forest', 1); addItem(s.inv, 'wood', 20); addItem(s.inv, 'stone', 10); return s; };
test('只有戶外的探索地圖能生火', () => {
  const ok = MAP_IDS.filter(canCamp); for (const z of ['forest', 'savanna', 'quarry', 'harbor', 'snowcamp', 'hospital'] as const) expect(ok).toContain(z);
  for (const z of ['home', 'village', 'cave', 'maze', 'realm', 'abyss', 'pit', 'base_b2', 'mine', 'subway'] as const) expect(canCamp(z), z).toBe(false);
});
test('架營火、烤魚、煮水，離開地圖也繼續煮，存檔合法', () => {
  const s = out(), b = pitchCamp(s, 5.5, -7); if (typeof b === 'string') throw new Error(b);
  expect([b.x * 2 + 1, b.z * 2 + 1]).toEqual([5.5, -7]); expect([count(s.inv, 'wood'), count(s.inv, 'stone')]).toEqual([17, 7]); expect(s.stats.built.campfire).toBeUndefined();
  expect(pitchCamp(s, 0, 0)).toMatch('已經有'); addItem(s.inv, 'crucian', 2); addItem(s.inv, 'dirty_water', 1); s.builds = [];
  expect(startJob(s, b, recipeById.get('campfire:crucian')!, 2)).toBeNull(); expect(startJob(s, b, recipeById.get('campfire:water')!)).toMatch('請先完成'); expect(validateSave(s)).toBeNull(); expect(strikeCamp(s)).toMatch('還有食物');
  s.player.zone = 'home'; expect(campOf(s)).toBeUndefined(); s.time += 45; s.player.zone = 'forest'; expect(collectJob(s, campOf(s)!)).toEqual({ id: 'cooked_fish', n: 2 });
  expect(startJob(s, b, recipeById.get('campfire:water')!)).toBeNull(); s.time += 16; expect(collectJob(s, b)).toEqual({ id: 'water', n: 1 });
  const w = count(s.inv, 'wood'); expect(strikeCamp(s)).toBeNull(); expect(campOf(s)).toBeUndefined(); expect(count(s.inv, 'wood')).toBe(w + CAMP_BACK.wood!); expect(validateSave(s)).toBeNull();
});
test('材料不足不能架；地圖重生後營火消失；竄改的資料會被擋下', () => {
  const s = out(); s.inv.fill(null); expect(pitchCamp(s, 0, 0)).toMatch('材料不足'); addItem(s.inv, 'wood', 3); addItem(s.inv, 'stone', 3); const b = pitchCamp(s, 0, 0); expect(typeof b).toBe('object');
  for (const bad of [{ t: 'chest' }, { x: 999 }, { box: [] }, { job: { r: 'kitchen:cooked_meat', left: 1, out: 0, start: 0 } }, { job: { r: 'campfire:water', left: 0, out: 999, start: 0 } }]) { const c = structuredClone(s); Object.assign(c.zones.forest!.camp!, bad); expect(validateSave(c)).toBe('zones 內容錯誤'); }
  s.time += 1441; enterZone(s, 'forest', 2); expect(campOf(s)).toBeUndefined();
});

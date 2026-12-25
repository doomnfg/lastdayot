import { expect, test } from 'vitest';
import { item } from '../shared/items.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { adviseLv, hasTier, toughen } from '../shared/tier.ts';
import { enterZone, generate, rollLoot } from '../shared/worldgen.ts';
import { ENEMIES, isAnimal, isBeast, isMeek, isTimid, MAP_IDS, ZONES } from '../shared/zones.ts';
import type { EnemyType } from '../shared/zones.ts';

test('猛獸草原只有動物，狼成群、河馬守在水塘邊，出發點附近安全', () => {
  expect(MAP_IDS).toContain('savanna'); expect(Object.keys(ZONES.savanna.enemies).every((t) => isAnimal(t as EnemyType))).toBe(true); expect(Object.keys(ZONES.savanna.enemies).sort()).toEqual(['boar', 'hippo', 'leopard', 'rabbit', 'sika', 'wolf']);
  for (let i = 1; i < 60; i++) {
    const w = generate('savanna', i); expect(w.enemies.filter((e) => e.id !== 'nestguard')).toHaveLength(33); expect(w.boxes.filter((b) => b.t !== 'cellar')).toHaveLength(7);
    for (const e of w.enemies) {
      expect(Math.hypot(e.x, e.z - ZONES.savanna.half + 5)).toBeGreaterThan(15); expect(Math.max(Math.abs(e.x), Math.abs(e.z))).toBeLessThan(ZONES.savanna.half - 1);
      if (e.t === 'hippo') expect(Math.hypot(e.x - w.pond!.x, e.z - w.pond!.z)).toBeLessThan(w.pond!.r + 5);
      if (e.t === 'wolf') { const n = +e.id.slice(4), a = w.enemies.find((o) => o.id === `wolf${n - n % 4}`)!; expect(Math.hypot(e.x - a.x, e.z - a.z)).toBeLessThan(5); }
    }
  }
});
test('動物分類：獵物會逃、猛獸會攻擊並受難度影響', () => {
  for (const t of ['rabbit', 'sika', 'deer'] as const) { expect(isTimid(t) && isMeek(t) && !isBeast(t)).toBe(true); expect(ENEMIES[t].dmg).toBe(0); }
  const s = newSave(); s.player.level = adviseLv('savanna'); enterZone(s, 'savanna', 3); expect(hasTier('savanna')).toBe(true);
  for (const t of ['wolf', 'leopard', 'hippo'] as const) { expect(isAnimal(t) && !isMeek(t)).toBe(true); expect(ENEMIES[t].dmg).toBeGreaterThan(0); expect(toughen(s, 'savanna', t).hp).toBe(1.7); }
  expect(toughen(s, 'savanna', 'sika').hp).toBe(1); expect(validateSave(s)).toBeNull();
});
test('整張地圖打下來，皮革素材明顯多於松樹林；晾皮架必有皮革', () => {
  const skins = (z: 'savanna' | 'forest') => Object.entries(ZONES[z].enemies).reduce((a, [t, n]) => a + ENEMIES[t as EnemyType].drops.reduce((b, [id, lo, hi, p]) => b + (id === 'hide' || id === 'leather' ? (lo + hi) / 2 * p * n : 0), 0), 0);
  expect(skins('savanna')).toBeGreaterThan(skins('forest') * 3);
  for (let i = 0; i < 200; i++) { const got = rollLoot('hiderack', i).filter(Boolean); expect(got.some((x) => x!.id === 'leather')).toBe(true); got.forEach((x) => expect(item(x!.id)).toBeTruthy()); }
});

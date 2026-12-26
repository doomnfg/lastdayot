import { expect, test } from 'vitest';
import { gunZone, isGun, rareArms } from '../shared/guns.ts';
import { BOSS_PLANS, PLAN_BOSSES } from '../shared/learn.ts';
import { rollLoot } from '../shared/worldgen.ts';
import { LOOT, ZONE_IDS } from '../shared/zones.ts';
import type { BoxType } from '../shared/zones.ts';

const rate = (t: BoxType, tier: number, guns: boolean, n = 2500) => { let k = 0; for (let i = 0; i < n; i++) k += rollLoot(t, i * 7919 + 3, true, tier, guns).filter((x) => x && isGun(x.id)).length; return k / n; };
test('只有軍事基地與監獄的箱子有槍械；其他地圖任何難度都開不到', () => {
  expect(ZONE_IDS.filter(gunZone)).toEqual(['base', 'base_b1', 'base_b2', 'prison']);
  for (const t of ['military', 'armory', 'evidence'] as const) for (const tier of [0, 1, 2, 3]) expect(rate(t, tier, false, 1500), `${t}${tier}`).toBe(0);
  let cold = 0; for (let i = 0; i < 1500; i++) cold += Number(rollLoot('armory', i, true, 3).some((x) => x && ['iron_spear', 'battle_axe', 'iron_sword', 'bow'].includes(x.id))); expect(cold).toBeGreaterThan(100);
});
test('槍械區的機率減半，難度不再放大槍械占比；特種武器架維持必有一把武器', () => {
  const m = [1, 2, 3].map((t) => rate('military', t, true)); expect(m[0]).toBeGreaterThan(0.1); expect(m[0]).toBeLessThan(0.22); expect(m[2]).toBeLessThan(0.36); // 地獄只因為多 3 份而增加，原本是 1.09
  expect(rate('armory', 1, true)).toBeLessThan(0.42); expect(rate('gunrack', 1, true)).toBeGreaterThan(0.6);
  for (const t of ['airdrop', 'warchest', 'stash'] as const) { expect(rate(t, 1, false), t).toBeGreaterThan(0.05); expect(rate(t, 1, false), t).toBeLessThan(0.35); }
});
test('怪物首領的稀有武器與設計圖都不是槍，會用槍的敵人才會；沒有槍的箱子掉落表不受影響', () => {
  for (const t of [undefined, 'boss', 'titan', 'butcher', 'brute', 'kraken', 'conductor', 'wyrm'] as const) { expect(rareArms(t).some(isGun), t).toBe(false); expect(rareArms(t)).toHaveLength(6); }
  for (const t of ['soldier', 'gunner', 'warden', 'raven'] as const) expect(rareArms(t).filter(isGun)).toHaveLength(4);
  for (const t of PLAN_BOSSES) if (BOSS_PLANS[t]!.some(isGun)) expect(t).toBe('warden');
  for (const t of Object.keys(LOOT) as BoxType[]) if (!LOOT[t].table.some(([id]) => isGun(id))) expect(rollLoot(t, 5, true, 1, true)).toEqual(rollLoot(t, 5, true, 1, false));
});

import { expect, test } from 'vitest';
import { inside, MOVES, usable } from '../shared/moves.ts';
import { ENEMIES, isBoss } from '../shared/zones.ts';
import type { EnemyType } from '../shared/zones.ts';

test('招式只屬於首領，且預警時間足夠反應', () => {
  for (const [t, list] of Object.entries(MOVES)) { expect(isBoss(t as EnemyType)).toBe(true); expect(ENEMIES[t as EnemyType]).toBeTruthy(); for (const m of list!) { expect(m.wind).toBeGreaterThanOrEqual(0.6); expect(m.cd).toBeGreaterThan(m.wind); } }
});
test('斷臂、斷腿與血量會影響可用招式', () => {
  const names = (hp: number, arm = false, leg = false) => usable('raven', 5, hp, arm, leg).map((m) => m.k);
  expect(names(1)).toEqual(['line', 'fan']); expect(names(0.4)).toContain('blink');
  expect(names(1, true)).toEqual(['line']); expect(names(1, true, true)).toEqual([]);
  expect(usable('walker', 2, 1, false, false)).toEqual([]);
});
test('範圍判定：圓形、扇形與直線', () => {
  expect(inside({ k: 'circle', x: 0, z: 0, a: 0, r: 3 }, 0, 2.9)).toBe(true); expect(inside({ k: 'circle', x: 0, z: 0, a: 0, r: 3 }, 3.1, 0)).toBe(false);
  const cone = { k: 'cone' as const, x: 0, z: 0, a: 0, r: 5 }; expect(inside(cone, 0, 4)).toBe(true); expect(inside(cone, 4, 0)).toBe(false); expect(inside(cone, 0, -4)).toBe(false);
  const line = { k: 'line' as const, x: 0, z: 0, a: Math.PI / 2, r: 8 }; expect(inside(line, 6, 0.5)).toBe(true); expect(inside(line, 6, 2)).toBe(false); expect(inside(line, -3, 0)).toBe(false);
});

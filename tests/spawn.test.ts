import { expect, test } from 'vitest';
import { edgeSpot } from '../shared/events.ts';
import { BUILD_LIMIT, CELL } from '../shared/rules.ts';
import { ZONES } from '../shared/zones.ts';

const half = ZONES.home.half, wall = BUILD_LIMIT * CELL;
test('夜間敵人只出現在可建造範圍外，也不超出地圖', () => {
  for (let i = 0; i < 4000; i++) {
    const q = edgeSpot(half, 0, 0), far = Math.max(Math.abs(q.x), Math.abs(q.z));
    expect(far).toBeGreaterThan(wall + 2); expect(far).toBeLessThan(half);
  }
});
test('玩家站在地圖邊緣或角落時，敵人不會生在身旁', () => {
  for (const [x, z] of [[27, 27], [0, 27], [-27, 10]]) for (let i = 0; i < 1000; i++) { const q = edgeSpot(half, x, z); expect(Math.hypot(q.x - x, q.z - z)).toBeGreaterThan(8); }
});

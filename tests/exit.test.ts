import { describe, expect, it } from 'vitest';
import { resolve } from '../client/src/physics.ts';
import { arrival, edgeOpen, exitDoor, generate } from '../shared/worldgen.ts';
import { ZONES, type ZoneId } from '../shared/zones.ts';

/** 從入口走得到的位置，每 0.2 一格 */
function reach(z: ZoneId) {
  const w = generate(z, 5), h = ZONES[z].half, lim = h - 0.6, st = 0.2, n = Math.floor(lim / st), cs = w.walls.map((r) => ({ ...r, tall: true })), a = arrival(z);
  const seen = new Set<number>(), out: { x: number; z: number }[] = [], q = [[Math.round(a.x / st), Math.round(a.z / st)]];
  while (q.length) {
    const [i, j] = q.pop()!, key = (i + 500) * 1000 + j + 500; if (Math.abs(i) > n || Math.abs(j) > n || seen.has(key)) continue; seen.add(key);
    if (resolve(cs, i * st, j * st, 0.35).hit) continue;
    out.push({ x: i * st, z: j * st }); q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  return { w, h, out };
}
const SITES = (Object.keys(ZONES) as ZoneId[]).filter((z) => !ZONES[z].up && !['home', 'maze', 'realm', 'abyss'].includes(z));
describe('離開地圖', () => {
  it.each(SITES)('%s 有牆的地方不會離開，而且一定有出口', (z) => {
    const { w, h, out } = reach(z), door = exitDoor(z), open = out.filter((p) => edgeOpen(w.walls, h, p.x, p.z));
    if (door) {
      expect(open).toHaveLength(0);
      expect(out.some((p) => Math.hypot(p.x - door.x, p.z - (door.z - 0.6)) < 1), '走得到出口門').toBe(true);
      expect([...w.boxes, ...w.decor, ...w.nodes].every((o) => Math.hypot(o.x - door.x, o.z - door.z) > 2.2), '出口沒被擋住').toBe(true);
    } else expect(open.length).toBeGreaterThan(20);
  });
  it('貼牆不算離開；走到沒有牆的邊緣才算', () => {
    const wall = [{ x: 33.2, z: 0, w: 0.4, d: 10 }];
    expect(edgeOpen(wall, 34, 32.64, 0)).toBe(false); expect(edgeOpen(wall, 34, 32.64, 8)).toBe(true);
    expect(edgeOpen(wall, 34, 32.3, 8)).toBe(false); expect(edgeOpen(wall, 34, 32.64, 32.7)).toBe(true);
  });
});

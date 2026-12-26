import { describe, expect, it } from 'vitest';
import { Auto } from '../client/src/auto.ts';
import type { Game } from '../client/src/game.ts';
import { resolve } from '../client/src/physics.ts';
import type { Collider } from '../client/src/physics.ts';
import { newSave } from '../shared/save.ts';

/** 只提供自動採集用得到的部分；資源在 (6,0)，走到一半出現敵人 */
function scene(foe: { x: number; z: number }, cs: Collider[], nav = true) {
  const s = newSave(); s.player.x = 0.5; s.player.z = 0.5; s.player.hp = 100;
  const log = { hits: 0, gathers: 0 }, e = { id: 'e', t: 'walker', mode: 'chase', hp: 45, ...foe };
  const g = { s, p: s.player, def: { half: 20 }, cs, nav: nav ? {} : null, enemies: [] as unknown[], handItem: null, shaft: { clouds: [] }, world: { nodes: [{ id: 'n', t: 'bush', x: 6, z: 0.5, rot: 0, s: 1 }] },
    ui: { toast() {}, float() {}, dirty() {} }, toolFor: () => true, attack: () => { log.hits++; }, act: (run: () => void) => run(), gather: () => { log.gathers++; } };
  const a = new Auto(g as unknown as Game); a.toggle();
  const run = (sec: number) => { let turns = 0, lx = 0, lz = 0; for (let i = 0; i < sec * 30; i++) { const [x, z] = a.step(1 / 30), l = Math.hypot(x, z); if (!l) continue; if (x / l * lx + z / l * lz < -0.5) turns++; lx = x / l; lz = z / l; const q = resolve(cs, g.p.x + lx * 4.6 / 30, g.p.z + lz * 4.6 / 30, 0.36); g.p.x = q.x; g.p.z = q.z; } return turns; };
  return { g, e, a, run, log };
}
describe('自動採集遇到敵人', () => {
  it('採集途中出現繞牆才到得了的敵人：直接改走新路線，不來回', () => {
    const t = scene({ x: 0.5, z: 7.5 }, [{ x: 2, z: 4, w: 8, d: 1, tall: true }]);
    t.run(0.8); expect(t.g.p.x).toBeGreaterThan(2); t.g.enemies.push(t.e);
    expect(t.run(4)).toBeLessThanOrEqual(1); expect(Math.hypot(t.e.x - t.g.p.x, t.e.z - t.g.p.z)).toBeLessThan(1.7); expect(t.log.hits).toBeGreaterThan(0);
  });
  it('完全到不了的敵人：幾秒後放棄，回去採集', () => {
    const box: Collider[] = [[0.5, 5, 6, 1], [0.5, 10, 6, 1], [-2.5, 7.5, 1, 6], [3.5, 7.5, 1, 6]].map(([x, z, w, d]) => ({ x, z, w, d, tall: true }));
    const t = scene({ x: 0.5, z: 7.5 }, box); t.g.enemies.push(t.e); t.run(9); expect(t.log.gathers).toBeGreaterThan(0);
  });
});

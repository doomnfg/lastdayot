import { expect, test } from 'vitest';
import { Nav } from '../client/src/nav.ts';
import type { Collider } from '../client/src/physics.ts';
import { count, newStack } from '../shared/inventory.ts';
import * as M from '../shared/maze.ts';
import { die } from '../shared/rules.ts';
import { newSave, upgradeSave, validateSave } from '../shared/save.ts';
import { BOX_SIZE } from '../shared/worldgen.ts';
import { NODES, ZONES } from '../shared/zones.ts';

test('每一層都走得到樓梯、傳送門、箱子與敵人', () => {
  for (const d of [1, 2, 3, 4, 6, 9, 10, 15, 30, 99, 300]) for (let seed = 1; seed <= 12; seed++) {
    const w = M.mazeWorld(seed, d), cs: Collider[] = [...w.walls.map((r) => ({ ...r, tall: true })), ...w.nodes.filter((n) => NODES[n.t].solid).map((n) => ({ x: n.x, z: n.z, r: NODES[n.t].r * n.s, tall: true })),
      ...w.boxes.map((b) => { const [bw, bd] = BOX_SIZE[b.t], t = Math.abs(Math.sin(b.rot)) > 0.5; return { x: b.x, z: b.z, w: t ? bd : bw, d: t ? bw : bd, tall: false }; }), ...w.decor.map((t) => ({ x: t.x, z: t.z, w: 0.3, d: 0.3, tall: false }))];
    const nav = new Nav(ZONES.maze.half, cs); nav.update(w.start!.x, w.start!.z);
    for (const t of [...w.stairs!, ...w.boxes, ...w.enemies]) expect([0, 1, 2, 3, 4, 5, 6, 7].some((i) => nav.dir(t.x + Math.sin(i * 0.785) * 1.2, t.z + Math.cos(i * 0.785) * 1.2) !== null), `${d} ${seed} ${JSON.stringify(t)}`).toBe(true);
    expect(w.stairs!.filter((x) => x.k === 'portal')).toHaveLength(d % 3 ? 0 : 1);
    expect(w.enemies.filter((e) => e.id.startsWith('guard'))).toHaveLength(d % 3 ? 0 : 1);
    const [up, down] = w.stairs!; expect(Math.hypot(up.x - down.x, up.z - down.z)).toBeGreaterThan(28);
    for (const e of w.enemies) expect(Math.hypot(e.x - w.start!.x, e.z - w.start!.z)).toBeGreaterThan(4);
    expect(new Set([...w.boxes, ...w.nodes].map((x) => x.id)).size).toBe(w.boxes.length + w.nodes.length); expect(M.mazeWorld(seed, d)).toEqual(w);
  }
});
test('同一天內樓層不變，隔天重新排列；走很深時存檔仍合法', () => {
  const s = newSave(); s.player.zone = 'maze'; M.gotoFloor(s, 1); const a = M.mazeFloor(s); a.killed.push('walker0');
  M.gotoFloor(s, 2); expect(M.mazeFloor(s)).not.toBe(a); M.gotoFloor(s, 1); expect(M.mazeFloor(s)).toBe(a);
  for (let d = 2; d <= 120; d++) { M.gotoFloor(s, d); M.mazeFloor(s); } expect(Object.keys(s.maze.floors)).toHaveLength(40); expect(s.maze.floors[120]).toBeTruthy(); expect(validateSave(s)).toBeNull();
  M.gotoFloor(s, 1); M.mazeFloor(s); expect(s.maze.floors[1]).toBeTruthy(); s.time += 1441; expect(M.mazeFloor(s).killed).toEqual([]); expect(Object.keys(s.maze.floors)).toEqual(['1']);
});
test('傳送門每 3 層啟動一次並給一次獎勵', () => {
  const s = newSave(); expect(M.gatesOf(s)).toEqual([]); expect(M.gotoFloor(s, 2)).toBeNull();
  const p = M.gotoFloor(s, 3)!; expect(p.token).toBe(14); expect(M.givePrize(s, p)).toEqual([]); expect(count(s.inv, 'token')).toBe(14); expect(M.gotoFloor(s, 3)).toBeNull();
  expect(M.gotoFloor(s, 6)!.items).toContainEqual(['skill_book', 1]); expect(M.gatesOf(s)).toEqual([6, 3]); expect(s.maze.best).toBe(6);
  s.inv.fill({ id: 'wood', n: 20 }); expect(M.givePrize(s, p)).toEqual([['token', 14], ['medkit', 1], ['parts', 3]]);
});
test('愈深愈強，守衛輪流', () => { expect(M.mazePower(1)).toEqual({ hp: 1, dmg: 1 }); expect(M.mazePower(11).hp).toBeCloseTo(1.7); expect([3, 6, 9, 12, 4].map(M.guardOf)).toEqual(['brute', 'boss', 'titan', 'brute', null]); });
test('遺物記住樓層，只在同一層看得到', () => {
  const s = newSave(); s.player.zone = 'maze'; M.gotoFloor(s, 5); s.inv[0] = newStack('water', 1); die(s);
  const b = s.bags.at(-1)!; expect(b.d).toBe(5); expect(validateSave(s)).toBeNull(); s.player.zone = 'maze'; expect(M.bagHere(s, b)).toBe(true); s.maze.d = 4; expect(M.bagHere(s, b)).toBe(false);
});
test('舊存檔與錯誤資料', () => {
  const s = newSave(); delete (s as Partial<typeof s>).maze; expect(validateSave(s)).toBeNull(); upgradeSave(s); expect(s.maze).toEqual(M.newMaze());
  for (const f of [(m: M.Maze) => { m.d = 0; }, (m: M.Maze) => { m.gate = 2; m.best = 2; }, (m: M.Maze) => { m.gate = 3; }, (m: M.Maze) => { m.floors.x = { seed: 1, resetAt: 1, gone: [], killed: [], loot: {} }; }]) { const t = newSave(); f(t.maze); expect(validateSave(t)).toBe('maze 錯誤'); }
});

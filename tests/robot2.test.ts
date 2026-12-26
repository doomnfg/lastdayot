import { expect, test } from 'vitest';
import { runRobots } from '../shared/robot.ts';
import { giveItem } from '../shared/inventory.ts';
import { newSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';

test('兩台機器人範圍重疊時各種各的作物', () => {
  const s = newSave(); s.builds = []; s.inv = s.inv.map(() => null);
  const put = (t: Building['t'], x: number, z: number, m: Partial<Building> = {}) => { const b = { id: s.nextId++, t, x, z, dir: 0, tier: 0, hp: 10, ...m } as Building; s.builds.push(b); return b; };
  const a = put('robot', 0, 0, { box: Array(5).fill(null), crop: 'garden:carrot' }), b = put('robot', 1, 0, { box: Array(5).fill(null), crop: 'garden:corn' });
  for (let i = 0; i < 4; i++) put('garden', i - 1, 2);
  for (const r of [a, b]) r.box![0] = { id: 'seeds', n: 20 } as never;
  runRobots(s); void giveItem;
  const kinds = s.builds.filter((x) => x.t === 'garden').map((x) => x.job?.r).sort();
  expect(kinds).toEqual(['garden:carrot', 'garden:carrot', 'garden:corn', 'garden:corn']);
});

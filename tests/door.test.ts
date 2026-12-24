import { describe, expect, it } from 'vitest';
import { DOOR_FAR, DOOR_NEAR, doorAt, doorWants } from '../shared/door.ts';
import type { Building } from '../shared/save.ts';

const door = (o: Partial<Building> = {}) => ({ id: 1, t: 'door', x: 0, z: 0, dir: 0, tier: 0, hp: 100, open: false, ...o }) as Building;
const at = (z: number) => ({ x: 1, z });

describe('自動門', () => {
  it('橫門與直門的中心位置正確', () => { expect(doorAt(door())).toEqual({ x: 1, z: 0 }); expect(doorAt(door({ dir: 1 }))).toEqual({ x: 0, z: 1 }); });
  it('走近打開，離開關上，邊緣不會反覆開關', () => {
    expect(doorWants(door(), at(4), null, [], [], false)).toBe(false);
    expect(doorWants(door(), at(DOOR_NEAR - 0.1), null, [], [], false)).toBe(true);
    const mid = (DOOR_NEAR + DOOR_FAR) / 2;
    expect(doorWants(door({ open: true }), at(mid), null, [], [], false)).toBe(true); expect(doorWants(door(), at(mid), null, [], [], false)).toBe(false);
    expect(doorWants(door({ open: true }), at(DOOR_FAR + 0.1), null, [], [], false)).toBe(false);
  });
  it('門口有人擋住時保持打開；寵物也能通過', () => {
    expect(doorWants(door({ open: true }), at(9), null, [], [], true)).toBe(true);
    expect(doorWants(door(), at(9), null, [at(1)], [], false)).toBe(true); expect(doorWants(door(), at(9), null, [at(1)], [at(-1)], false)).toBe(false);
  });
  it('附近有敵人時要往門走才會開', () => {
    const foe = [at(-1.5)], me = at(1.2);
    expect(doorWants(door(), me, null, [], foe, false)).toBe(false);
    expect(doorWants(door(), me, { x: 0, z: 1 }, [], foe, false)).toBe(false);
    expect(doorWants(door(), me, { x: 0, z: -1 }, [], foe, false)).toBe(true);
    expect(doorWants(door(), me, null, [], [at(-6)], false)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { apart, formation, ORDERS, pickSwap, place, spread, SWAP, validOrder } from '../shared/orders.ts';
import type { Role } from '../shared/orders.ts';
import { newSave, validateSave } from '../shared/save.ts';

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
describe('召喚物指令', () => {
  it('站位分散：將軍在前、士兵兩側、遠程在後，彼此與玩家都有距離', () => {
    const roles: Role[] = ['lord', 'lord', 'lord', 'melee', 'melee', 'far', 'far', 'fly'], l = formation(roles, 3), at = l.map((o) => place({ x: 0, z: 0 }, 0.7, o));
    l.forEach((o, i) => { if (roles[i] === 'lord') expect(o.f).toBeGreaterThan(3); if (roles[i] === 'far') expect(o.f).toBeLessThan(-3); }); expect(l[3].r * l[4].r).toBeLessThan(0);
    for (const q of at) { const d = Math.hypot(q.x, q.z); expect(d).toBeGreaterThan(3.9); expect(d).toBeLessThan(6.1); }
    at.slice(0, 7).forEach((a, i) => at.slice(0, 7).forEach((b, j) => { if (i !== j) expect(dist(a, b)).toBeGreaterThan(2); }));
    expect(place({ x: 1, z: 1 }, 0, { f: 2, r: 3 })).toEqual({ x: 4, z: 3 });
  });
  it('分頭攻擊：不會全部選同一隻；超出範圍的不選', () => {
    const u = [{ x: 0, z: 0 }, { x: 0.5, z: 0 }, { x: 0, z: 0.5 }], f = [{ x: 3, z: 0 }, { x: 5, z: 0 }, { x: 0, z: 6 }]; expect(new Set(spread(u, f)).size).toBe(3);
    expect(spread(u, [f[0]])).toEqual([0, 0, 0]); expect(spread(u, [{ x: 50, z: 0 }], 16)).toEqual([-1, -1, -1]); expect(spread(u, [])).toEqual([-1, -1, -1]);
  });
  it('重疊的會被推開，體型大的需要更多空間', () => {
    const l = [{ x: 0, z: 0, size: 1.8 }, { x: 0, z: 0, size: 1 }]; for (let i = 0; i < 30; i++) apart(l).forEach((m, k) => { l[k].x += m.x; l[k].z += m.z; }); expect(dist(l[0], l[1])).toBeCloseTo(0.65 * 2.8, 1); expect(apart([{ x: 0, z: 0, size: 1 }, { x: 5, z: 0, size: 1 }])).toEqual([{ x: 0, z: 0 }, { x: 0, z: 0 }]);
  });
  it('換位目標：鎖定時選離敵人最近的，否則看方向；太近的不算', () => {
    const p = { x: 0, z: 0 }, l = [{ x: 5, z: 0 }, { x: 0, z: 5 }, { x: 1, z: 1 }, { x: -5, z: 0 }]; expect(pickSwap(p, l, Math.PI / 2)).toBe(0); expect(pickSwap(p, l, 0)).toBe(1); expect(pickSwap(p, l, -Math.PI / 2 + 6.2832)).toBe(3);
    expect(pickSwap(p, l, 0, { x: -9, z: 0 })).toBe(3); expect(pickSwap(p, [l[2]], 0)).toBe(-1); expect(pickSwap(p, [], 0)).toBe(-1); expect(SWAP.safe / SWAP.cd).toBeLessThanOrEqual(0.1);
  });
  it('舊存檔沒有指令視為護衛；不合理的值拒絕', () => {
    const s = newSave(); expect(validateSave(s)).toBeNull(); s.order = 2; expect(validateSave(s)).toBeNull(); for (const bad of [0, 4, -1, 1.5, '1']) { s.order = bad as number; expect(validateSave(s)).toBeTruthy(); } expect(validOrder(undefined)).toBe(true); expect(ORDERS).toHaveLength(4);
  });
});

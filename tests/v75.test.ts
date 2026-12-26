import { describe, expect, it } from 'vitest';
import { claimMode } from '../shared/modeprize.ts';
import { CART, cartFoes, cartLock, cartRow, cartSpeed, modeSave, modeWorld } from '../shared/modes.ts';
import { validateSave, newSave } from '../shared/save.ts';

describe('礦車追逐', () => {
  it('每一排都有空路，而且一次換軌就到得了；金礦只放在空路上', () => {
    let from = 0;
    for (let i = 0; i < 3000; i++) { const r = cartRow(i % 14, from); expect(r.block).not.toContain(r.free); expect(r.block.length).toBeLessThan(3); expect(Math.abs(r.free - from)).toBeLessThanOrEqual(1); if (r.ore !== null) expect(r.ore).toBe(r.free); from = r.free; }
  });
  it('愈跑愈快但有上限；追兵一次最多三個', () => {
    expect(cartSpeed(3)).toBeGreaterThan(cartSpeed(0)); expect(cartSpeed(99)).toBe(CART.top);
    for (let i = 1; i < 300; i++) expect(cartFoes(i % 15 + 1).length).toBeLessThanOrEqual(3);
  });
  it('三座車站修好才開放；獎勵每週每階一次，成績通過存檔驗證', () => {
    const s = newSave(); expect(cartLock(s)).toMatch('0/3'); s.rail = { n: 3 }; expect(cartLock(s)).toBeNull();
    expect(claimMode(s, 5, 'cart', 4).length).toBeGreaterThan(2); expect(claimMode(s, 5, 'cart', 4)).toEqual([]); expect(validateSave(JSON.parse(JSON.stringify(s)))).toBeNull();
    const t = modeSave('cart', 5); expect(t.player.zone).toBe('mine_b3'); expect(modeWorld('cart', 5).walls).toEqual([]);
  });
});

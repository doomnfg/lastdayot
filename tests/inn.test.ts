import { expect, test } from 'vitest';
import * as I from '../shared/inn.ts';
import { hordeDue } from '../shared/events.ts';
import { count, newStack } from '../shared/inventory.ts';
import { dayOf, hourOf, maxHp } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { generate } from '../shared/worldgen.ts';
const guest = (hour: number, token = 20) => { const s = newSave(); s.player.zone = 'village'; s.inv.fill(null); if (token) s.inv[0] = newStack('token', token); s.time = 1440 + hour * 60; Object.assign(s.player, { hp: 12, food: 60, water: 60, warm: 20 }); return s; };
test('旅店：晚上付金幣睡到清晨，生命與體溫全滿', () => {
  for (const h of [18, 23, 0, 3]) {
    const s = guest(h), day = dayOf(s.time); expect(I.stayInn(s), `${h}`).toBeNull(); expect(hourOf(s.time)).toBeCloseTo(6); expect(dayOf(s.time)).toBe(h >= 18 ? day + 1 : day);
    expect(s.player.hp).toBe(maxHp(s)); expect(s.player.warm).toBe(100); expect(s.player.food).toBeLessThan(60); expect(count(s.inv, 'token')).toBe(20 - I.INN_PRICE); expect(validateSave(s)).toBeNull();
  }
});
test('白天或金幣不足不能投宿，也不扣東西', () => {
  for (const [s, why] of [[guest(12), '18:00'], [guest(20, I.INN_PRICE - 1), '金幣不足']] as const) { const was = structuredClone(s); expect(I.stayInn(s)).toMatch(why); expect(s).toEqual(was); }
});
test('屍潮當晚住旅店，屍潮順延而不是消失', () => {
  const s = guest(20); s.horde.next = dayOf(s.time); expect(I.innSkips(s)).toBe(true); expect(I.stayInn(s)).toBeNull(); expect(hordeDue(s)).toBe(false); s.time += 15.5 * 60; expect(hordeDue(s)).toBe(true);
});
test('旅店與公共工作台不和其他建築重疊', () => {
  const w = generate('village', 1), n = w.inn!, b = w.decor.filter((d) => d.t === 'bench'); expect(b).toHaveLength(1);
  const gap = (a: { x: number; z: number; w: number; d: number }, c: typeof a, m: number) => Math.abs(a.x - c.x) >= (a.w + c.w) / 2 + m || Math.abs(a.z - c.z) >= (a.d + c.d) / 2 + m;
  for (const h of [...w.houses!, w.casino!]) { expect(gap(n, h, 1)).toBe(true); expect(gap({ ...b[0], w: 2, d: 1.2 }, h, 1.2)).toBe(true); }
  for (const r of w.walls) { expect(gap(n, r, 0)).toBe(true); }
  for (const d of w.decor) if (d.t !== 'bench') { expect(gap({ ...b[0], w: 2, d: 1.2 }, { ...d, w: d.t === 'well' ? 2.6 : 0.8, d: d.t === 'well' ? 2.6 : 0.8 }, 0.8), d.t).toBe(true); expect(gap(n, { ...d, w: 0.8, d: 0.8 }, 0), d.t).toBe(true); }
});

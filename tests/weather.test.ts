import { expect, test } from 'vitest';
import { newStack } from '../shared/inventory.ts';
import * as R from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import type { Building } from '../shared/save.ts';
import * as W from '../shared/weather.ts';

const D = 1440, winter = 21 * D + 600, out = { fire: false, roof: false, torch: false };
test('四季輪替，天氣固定且比例相符', () => {
  expect([0, 7, 14, 21, 28].map((d) => W.seasonAt(d * D))).toEqual([0, 1, 2, 3, 0]); expect(W.seasonLeft(0)).toBe(7); expect(W.seasonLeft(6 * D + 1439)).toBe(1); expect(W.weatherAt(1000)).toBe('clear');
  for (let q = 0; q < 4; q++) {
    const n: Record<string, number> = {}; let total = 0;
    for (let y = 1; y < 200; y++) for (let k = 0; k < 28; k++) { const w = W.weatherAt((y * 28 + q * 7) * D + k * W.BLOCK); n[w] = (n[w] ?? 0) + 1; total++; }
    for (const [w, odds] of Object.entries(W.SEASONS[q].odds)) expect(Math.abs((n[w] ?? 0) / total * 100 - odds)).toBeLessThan(3);
  }
});
test('變速進度前後一致', () => {
  for (const pace of ['rain', 'garden', null] as const) for (let i = 0; i < 300; i++) { const a = 1000 + i * 137.3, end = W.finishAt(a, 240, pace); expect(end).toBeGreaterThan(a); expect(W.workDone(a, end, pace)).toBeCloseTo(240, 4); }
  expect(W.finishAt(7 * D, 130, 'garden')).toBeCloseTo(7 * D + 100); expect(W.finishAt(21 * D, 100, 'garden')).toBe(21 * D + 200);
});
test('雨天集雨 3 倍，冬天作物減半，分段與一次推進結果相同', () => {
  let t = D; while (W.weatherAt(t) !== 'rain') t += W.BLOCK;
  const mk = (r: string, ty: Building['t'], start: number, left: number): Building => ({ id: 1, t: ty, x: 0, z: 0, dir: 0, tier: 0, hp: 1, job: { r, left, start, out: 0 } });
  const a = mk('rain', 'rain', t, 0); R.advanceJob(a, t + 180); expect(a.job!.out).toBe(3);
  const g = mk('garden:carrot', 'garden', 21 * D, 2); R.advanceJob(g, 21 * D + 479); expect(g.job!.out).toBe(0); expect(R.jobProgress(g, 21 * D + 240).f).toBeCloseTo(0.5); expect(R.jobProgress(g, 21 * D).all).toBeCloseTo(960); R.advanceJob(g, 21 * D + 480); expect(g.job!.out).toBe(1);
  const x = mk('rain', 'rain', D, 50), y = mk('rain', 'rain', D, 50); for (let n = D; n <= D * 6; n += 50) R.advanceJob(x, n); R.advanceJob(y, D * 6); expect(x.full).toBe(y.full);
});
test('冬天會失溫，穿暖或靠近火源就不會', () => {
  const s = newSave(); s.time = winter; expect(W.warmRate(s, out)).toBeLessThan(0); expect(W.warmRate(s, { ...out, fire: true })).toBe(3);
  s.equip[0] = newStack('fur_cap'); s.equip[1] = newStack('fur_coat'); s.equip[2] = newStack('boots'); s.equip[4] = newStack('leather_gloves'); expect(W.warmth(s.equip)).toBeGreaterThanOrEqual(W.WARM_FULL); expect(W.warmRate(s, out)).toBeCloseTo(0);
  s.equip.fill(null); s.player.zone = 'cave'; expect(W.warmRate(s, out)).toBeGreaterThan(0); s.player.zone = 'forest';
  W.travelCold(s, 1000); expect(s.player.warm).toBe(20); W.tickWarm(s, 200, out); expect(s.player.warm).toBe(0); expect(s.player.hp).toBeLessThan(100); expect(validateSave(s)).toBeNull();
  s.inv[0] = newStack('stew', 1); s.player.food = s.player.water = 100; s.player.hp = 100; expect(R.useItem(s, 0)).toBeNull(); expect(s.player.warm).toBe(35);
  s.time = 0; expect(W.warmRate(s, out)).toBeGreaterThan(0); s.player.warm = 101; expect(validateSave(s)).toBe('player 錯誤');
});

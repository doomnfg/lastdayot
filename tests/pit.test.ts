import { expect, test } from 'vitest';
import { Nav } from '../client/src/nav.ts';
import { count, newStack } from '../shared/inventory.ts';
import * as P from '../shared/pit.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { DECOR_SIZE, generate, PIT_GATE, PIT_STAIR, STAIR_SIZE } from '../shared/worldgen.ts';
import { MAP_IDS } from '../shared/zones.ts';
const guest = (token = 500, level = 5) => { const s = newSave(); s.player.zone = 'pit'; s.player.level = level; s.inv.fill(null); s.inv[0] = newStack('token', token); return s; };
test('場地：大廳走得到擂台與出口，關上閘門後擂台封閉；不出現在世界地圖', () => {
  const w = generate('pit', 1), cs = [...w.walls.map((r) => ({ ...r, tall: true })), ...w.stairs!.map((q) => ({ x: q.x, z: q.z, ...STAIR_SIZE, tall: true })), ...w.decor.flatMap((d) => { const q = DECOR_SIZE[d.t]; return q ? [{ x: d.x, z: d.z, w: q[0], d: q[1], tall: false }] : []; })];
  const nav = new Nav(20, cs); nav.update(0, 9); expect(nav.dir(0, 0)).not.toBeNull(); expect(nav.dir(PIT_STAIR.x, PIT_STAIR.z + 2.4)).not.toBeNull(); expect(nav.dir(2, 8)).not.toBeNull();
  const shut = new Nav(20, [...cs, { ...PIT_GATE, tall: false }]); shut.update(0, 9); expect(shut.dir(0, 0)).toBeNull(); expect(MAP_IDS).not.toContain('pit');
});
test('賠率讓莊家保有優勢，任何一方長期都不划算', () => {
  for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) { const p = P.winRate(a, b); if (a === b || p <= 0.2 || p >= 0.8) continue; expect(p * P.oddsOf(p)).toBeLessThan(0.95); expect(p * P.oddsOf(p)).toBeGreaterThan(0.85); }
});
test('下注：扣金幣、彩金先記在存檔、每天 12 場', () => {
  const s = guest(); let seen = 0;
  for (let i = 0; i < P.BOUTS; i++) {
    const was = count(s.inv, 'token'), t = P.placeBet(s, 0, 10); if (typeof t === 'string') throw new Error(t);
    expect(count(s.inv, 'token')).toBe(was - 10); expect(t.log.at(-1)!.hp[1 - t.win]).toBe(0); expect(t.back).toBe(t.win === 0 ? Math.floor(10 * t.bout.odds[0]) : 0); expect(validateSave(s)).toBeNull();
    expect(P.takeDue(s)).toBe(t.back); expect(P.takeDue(s)).toBe(0); seen++;
  }
  expect(seen).toBe(12); expect(P.boutOf(s)).toBeNull(); expect(P.placeBet(s, 0, 10)).toMatch('明天'); s.time += 1440; expect(P.boutOf(s)!.n).toBe(0);
  expect(P.placeBet(s, 0, 7)).toMatch('金額'); expect(P.placeBet(guest(3), 1, 5)).toBe('金幣不足');
});
test('單挑：依序挑戰、首勝獎勵只給一次、每天 6 場、押注輸了沒收', () => {
  const s = guest(500, 2); expect(P.startDuel(s, 1, 0)).toMatch('先擊敗');
  const d = P.startDuel(s, 0, 50) as P.Duel; expect(count(s.inv, 'token')).toBe(450); const r = P.endDuel(s, d, true); expect(r).toMatchObject({ first: true, item: ['bandage', 3], token: Math.floor(50 * 1.5) + 6 });
  const again = P.startDuel(s, 0, 50) as P.Duel; expect(again.odds).toBeLessThan(d.odds); expect(P.endDuel(s, again, true).item).toBeUndefined(); expect(P.endDuel(s, P.startDuel(s, 1, 50) as P.Duel, false).token).toBe(0);
  expect(s.pit).toMatchObject({ best: 1, won: 2, lost: 1 }); expect(P.startDuel(s, 0, 100)).toMatch('金額'); for (let i = 0; i < 3; i++) P.startDuel(s, 0, 0); expect(P.startDuel(s, 0, 0)).toMatch('打滿'); expect(validateSave(s)).toBeNull();
  s.pit!.best = 11; expect(validateSave(s)).toMatch('競技場');
});

import { expect, test } from 'vitest';
import * as H from '../shared/happen.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { enterZone, generate, openBox } from '../shared/worldgen.ts';

const seq = (...v: number[]) => () => v.shift() ?? 0;
const ready = () => { const s = newSave(); s.player.level = 6; s.time = 1440 * 2 + 600; return s; };
test('白天每天最多一次；沒趕上就結束，人在現場則不會', () => {
  const s = ready(); s.player.level = 2; expect(H.tickEvent(s, seq(0, 0, 0))).toBeNull(); s.player.level = 6;
  expect(H.tickEvent(s, seq(0, 0, 0))).toBe('start'); expect(s.event).toMatchObject({ k: 'drop', z: 'forest', done: false }); expect(validateSave(s)).toBeNull();
  s.time += 721; s.player.zone = 'forest'; expect(H.tickEvent(s)).toBeNull(); s.player.zone = 'home'; expect(H.tickEvent(s)).toBe('end'); expect(H.eventNow(s)).toBeUndefined(); expect(H.tickEvent(s, seq(0, 0, 0))).toBeNull();
  s.time = 1440 * 3 + 600; expect(H.tickEvent(s, seq(0.99, 0, 0))).toBeNull(); expect(H.tickEvent(s, seq(0, 0, 0))).toBeNull(); s.time += 1440; expect(H.tickEvent(s, seq(0, 0.5, 0.99))).toBe('start'); expect(s.event!.k).toBe('camp');
});
test('每個可能地點都找得到空地；擊倒過的敵人與開過的箱子會記住', () => {
  for (const z of ['forest', 'quarry', 'gas', 'hospital', 'mall', 'base'] as const) for (let i = 1; i <= 30; i++) {
    const s = ready(); s.player.level = 15; s.event = { day: 3, id: i * 17, k: 'camp', z, until: 1e6, killed: [0], done: false };
    const st = enterZone(s, z, i), sc = H.eventScene(s, z, generate(z, i))!; expect(sc, `${z} ${i}`).toBeTruthy(); expect(sc.foes.map((f) => f.id)).not.toContain('event0'); expect(sc.foes.some((f) => f.t === 'raidlord')).toBe(true);
    openBox(st, sc.box!); expect(H.endEvent(s)).toBe(true); expect(H.endEvent(s)).toBe(false); const again = H.eventScene(s, z, generate(z, i))!; expect(again.foes).toEqual([]); expect(again.box!.x).toBe(sc.box!.x); expect(s.codex.tally.event).toBe(1); expect(validateSave(s)).toBeNull();
    st.loot = {}; expect(H.eventScene(s, z, generate(z, i))).toBeNull();
  }
});
test('救援有空床位才會加入；壞資料會被擋下', () => {
  const s = ready(), r = H.rescueReward(s, 3); expect(r.joined).toBe(false); expect(r.items[0]).toEqual(['token', 24]);
  s.builds.push(...[1, 2].map((i) => ({ id: s.nextId++, t: 'bed' as const, x: i, z: 1, dir: 0 as const, tier: 0, hp: 10 })) as never[]); expect(H.rescueReward(s, 3).joined).toBe(true); expect(s.crew[0].who).toBe(3);
  s.builds = []; s.event = { day: 1, id: 1, k: 'camp', z: 'home', until: 1, killed: [], done: false }; expect(validateSave(s)).toBe('事件錯誤');
});

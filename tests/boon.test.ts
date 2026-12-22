import { expect, test } from 'vitest';
import * as B from '../shared/boon.ts';
import { gotoFloor } from '../shared/maze.ts';
import { die, guardAll, maxHp } from '../shared/rules.ts';
import { newSave, validateSave } from '../shared/save.ts';
import { bonus } from '../shared/skills.ts';

const run = () => { const s = newSave(); s.player.zone = 'maze'; gotoFloor(s, 9); B.startRun(s); return s; };
test('每座更深的傳送門給一次三選一，直達不給', () => {
  const s = run();
  expect(B.reachGate(s, 3, true)).toBe(true); expect(new Set(s.maze.run!.offer).size).toBe(3); expect(validateSave(s)).toBeNull();
  expect(B.takeBoon(s, B.BOON_IDS.find((x) => !s.maze.run!.offer!.includes(x))!)).toBe(false);
  expect(B.takeBoon(s, s.maze.run!.offer![0])).toBe(true); expect(s.maze.run!.offer).toBeUndefined();
  expect(B.reachGate(s, 3, true)).toBe(false); expect(B.reachGate(s, 9, false)).toBe(false); expect(B.reachGate(s, 6, true)).toBe(false); expect(B.reachGate(s, 12, true)).toBe(true);
});
test('疊滿的不再出現；全部疊滿後不再提供', () => {
  const s = run(); let d = 0;
  while (B.reachGate(s, d += 3, true)) { for (const id of s.maze.run!.offer!) expect(B.boonRank(s, id)).toBeLessThan(B.BOONS[id].max); B.takeBoon(s, s.maze.run!.offer![0]); }
  expect(B.BOON_IDS.every((id) => B.boonRank(s, id) === B.BOONS[id].max)).toBe(true); expect(validateSave(s)).toBeNull();
  for (const id of B.BOON_IDS) expect(B.boonText(id, 1)).toMatch(/\d/);
});
test('加成生效，倒下後消失', () => {
  const s = run(); Object.assign(s.maze.run!.boons, { fury: 2, stone: 3, vigor: 1 });
  expect(bonus(s, 'melee')).toBeCloseTo(0.4); expect(guardAll(s)).toBeCloseTo(0.3); expect(maxHp(s)).toBe(125);
  die(s); expect(s.maze.run).toBeUndefined(); expect(maxHp(s)).toBe(100); expect(s.player.hp).toBe(70);
});
test('不屈只能復活一次', () => {
  const s = run(); expect(B.useRevive(s, 100)).toBe(false); s.maze.run!.boons.phoenix = 1; s.player.hp = 0;
  expect(B.useRevive(s, 100)).toBe(true); expect(s.player.hp).toBe(50); expect(B.useRevive(s, 100)).toBe(false);
});
test('拒絕錯誤的祝福資料', () => {
  for (const r of [{ boons: { x: 1 }, deep: 0 }, { boons: { fury: 9 }, deep: 0 }, { boons: {}, deep: -1 }, { boons: {}, deep: 0, offer: ['x'] }, { boons: {}, deep: 0, offer: [] }]) { const s = newSave(); s.maze.run = r as unknown as B.Run; expect(validateSave(s)).toBe('maze 錯誤'); }
});
